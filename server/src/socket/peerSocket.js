import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import PeerSession from "../models/PeerSession.js";

const MAX_CHAT_LENGTH = 2000;
const MAX_CODE_LENGTH = 100000;
const MAX_SIGNAL_LENGTH = 60000;

// sessionId -> Map(socketId -> { id, name })
const rooms = new Map();
// sessionId -> { code, language }
const codeState = new Map();

const roomName = (sessionId) => `peer:${sessionId}`;

const getRoom = (sessionId) => {
  if (!rooms.has(sessionId)) {
    rooms.set(sessionId, new Map());
  }
  return rooms.get(sessionId);
};

const participantsOf = (sessionId) =>
  Array.from(getRoom(sessionId).values()).map((item) => ({
    id: item.id,
    name: item.name,
    socketId: item.socketId,
  }));

const getAllowedOrigins = () =>
  (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const ackOf = (ack) => (typeof ack === "function" ? ack : () => {});

export const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: getAllowedOrigins(),
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const authToken =
        typeof socket.handshake.auth?.token === "string"
          ? socket.handshake.auth.token
          : "";
      const headerToken = (
        socket.handshake.headers?.authorization || ""
      ).replace(/^Bearer\s+/i, "");
      const token = authToken || headerToken;

      if (!token) {
        return next(new Error("Unauthorized: missing token"));
      }
      if (!process.env.JWT_SECRET) {
        return next(new Error("Server authentication is not configured"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("name");
      if (!user) {
        return next(new Error("Unauthorized: user not found"));
      }

      socket.user = { id: String(user._id), name: user.name };
      next();
    } catch {
      next(new Error("Unauthorized: invalid token"));
    }
  });

  const leaveRoom = async (socket, sessionId, notify = true) => {
    const room = rooms.get(sessionId);
    if (!room) {
      socket.leave(roomName(sessionId));
      if (socket.data.roomId === sessionId) socket.data.roomId = null;
      return;
    }

    const participant = room.get(socket.id);
    room.delete(socket.id);
    socket.leave(roomName(sessionId));
    if (socket.data.roomId === sessionId) socket.data.roomId = null;

    if (notify && participant) {
      socket.to(roomName(sessionId)).emit("peer-left", {
        user: { id: participant.id, name: participant.name },
        socketId: socket.id,
      });
    }

    if (room.size === 0) {
      rooms.delete(sessionId);
      codeState.delete(sessionId);
      try {
        await PeerSession.updateOne(
          { _id: sessionId, status: "live" },
          { $set: { status: "completed" } }
        );
      } catch {
        // Status update is best effort; the room is already closed.
      }
    }
  };

  io.on("connection", (socket) => {
    socket.on("join-room", async (payload, ack) => {
      const respond = ackOf(ack);

      try {
        const sessionId =
          typeof payload?.sessionId === "string" ? payload.sessionId : "";

        if (!mongoose.isValidObjectId(sessionId)) {
          return respond({ ok: false, message: "Invalid session ID" });
        }

        const session = await PeerSession.findById(sessionId).select(
          "host guest status role scheduledAt notes roomCode"
        );
        if (!session) {
          return respond({ ok: false, message: "Session not found" });
        }

        const userId = socket.user.id;
        const isHost = String(session.host) === userId;
        const isGuest =
          Boolean(session.guest) && String(session.guest) === userId;

        if (!isHost && !isGuest) {
          return respond({
            ok: false,
            message: "Only the two session participants can join this room",
          });
        }

        if (!session.guest) {
          return respond({
            ok: false,
            message: "This session has no guest yet",
          });
        }

        if (session.status === "completed") {
          return respond({ ok: false, message: "This session is completed" });
        }

        if (socket.data.roomId && socket.data.roomId !== sessionId) {
          await leaveRoom(socket, socket.data.roomId);
        }

        socket.join(roomName(sessionId));
        socket.data.roomId = sessionId;

        const room = getRoom(sessionId);
        room.set(socket.id, {
          id: userId,
          name: socket.user.name,
          socketId: socket.id,
        });

        let statusBecameLive = false;
        if (room.size >= 2 && session.status !== "live") {
          await PeerSession.updateOne(
            { _id: sessionId, status: { $ne: "completed" } },
            { $set: { status: "live" } }
          );
          statusBecameLive = true;
        }

        socket.to(roomName(sessionId)).emit("peer-joined", {
          user: { id: userId, name: socket.user.name },
          socketId: socket.id,
        });

        if (statusBecameLive) {
          io.to(roomName(sessionId)).emit("session-status", {
            status: "live",
          });
        }

        return respond({
          ok: true,
          session: {
            _id: session._id,
            host: String(session.host),
            guest: String(session.guest),
            role: session.role,
            status: statusBecameLive ? "live" : session.status,
            scheduledAt: session.scheduledAt,
            notes: session.notes,
            roomCode: session.roomCode,
          },
          participants: participantsOf(sessionId),
          code: codeState.get(sessionId) || null,
        });
      } catch {
        return respond({ ok: false, message: "Could not join the room" });
      }
    });

    socket.on("leave-room", async (_payload, ack) => {
      const sessionId = socket.data.roomId;
      if (sessionId) {
        await leaveRoom(socket, sessionId);
      }
      ackOf(ack)({ ok: true });
    });

    socket.on("chat-message", (payload, ack) => {
      const respond = ackOf(ack);
      const sessionId = socket.data.roomId;
      const room = sessionId ? rooms.get(sessionId) : null;

      if (!room || !room.has(socket.id)) {
        return respond({ ok: false, message: "You are not in a room" });
      }

      const text =
        typeof payload?.text === "string" ? payload.text.trim() : "";
      if (!text || text.length > MAX_CHAT_LENGTH) {
        return respond({
          ok: false,
          message: `Message must be between 1 and ${MAX_CHAT_LENGTH} characters`,
        });
      }

      const message = {
        id: `${Date.now()}-${socket.id}`,
        text,
        from: { id: socket.user.id, name: socket.user.name },
        createdAt: new Date().toISOString(),
      };

      io.to(roomName(sessionId)).emit("chat-message", message);
      return respond({ ok: true, message });
    });

    socket.on("code-change", (payload, ack) => {
      const respond = ackOf(ack);
      const sessionId = socket.data.roomId;
      const room = sessionId ? rooms.get(sessionId) : null;

      if (!room || !room.has(socket.id)) {
        return respond({ ok: false, message: "You are not in a room" });
      }

      const code = typeof payload?.code === "string" ? payload.code : null;
      if (code === null || code.length > MAX_CODE_LENGTH) {
        return respond({ ok: false, message: "Invalid code payload" });
      }

      const language =
        typeof payload?.language === "string"
          ? payload.language.slice(0, 20)
          : undefined;

      codeState.set(sessionId, { code, language });

      socket.to(roomName(sessionId)).emit("code-change", {
        code,
        language,
        from: socket.id,
        userId: socket.user.id,
      });
      return respond({ ok: true });
    });

    const relaySignal = (event) => (payload, ack) => {
      const respond = ackOf(ack);
      const sessionId = socket.data.roomId;
      const room = sessionId ? rooms.get(sessionId) : null;

      if (!room || !room.has(socket.id)) {
        return respond({ ok: false, message: "You are not in a room" });
      }
      if (!payload || typeof payload !== "object") {
        return respond({ ok: false, message: "Invalid signal payload" });
      }
      try {
        if (JSON.stringify(payload).length > MAX_SIGNAL_LENGTH) {
          return respond({ ok: false, message: "Signal payload is too large" });
        }
      } catch {
        return respond({ ok: false, message: "Invalid signal payload" });
      }

      socket.to(roomName(sessionId)).emit(event, {
        ...payload,
        from: socket.id,
        userId: socket.user.id,
      });
      return respond({ ok: true });
    };

    socket.on("offer", relaySignal("offer"));
    socket.on("answer", relaySignal("answer"));
    socket.on("ice-candidate", relaySignal("ice-candidate"));

    socket.on("disconnect", async () => {
      const sessionId = socket.data.roomId;
      if (sessionId) {
        await leaveRoom(socket, sessionId);
      }
    });
  });

  return io;
};

export default initSocket;
