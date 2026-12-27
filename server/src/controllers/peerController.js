import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import PeerSession, { PEER_ROLES } from "../models/PeerSession.js";
import Question from "../models/Question.js";

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 6;
const OPEN_SLOT_LIMIT = 50;
const MY_SESSIONS_LIMIT = 30;
const QUESTION_SAMPLE_LIMIT = 20;

const generateRoomCode = () => {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_CHARS[randomInt(ROOM_CODE_CHARS.length)];
  }
  return code;
};

const formatUser = (value) => {
  if (!value) return null;
  if (typeof value === "object" && value._id) {
    return {
      _id: String(value._id),
      name: value.name,
      xp: value.xp || 0,
      level: value.level || 1,
    };
  }
  return { _id: String(value) };
};

const formatSession = (session, userId) => {
  const host = formatUser(session.host);
  const guest = formatUser(session.guest);
  const isHost = host?._id === String(userId);
  const isGuest = guest?._id === String(userId);

  return {
    _id: session._id,
    host,
    guest,
    scheduledAt: session.scheduledAt,
    status: session.status,
    roomCode: session.roomCode,
    role: session.role,
    notes: session.notes,
    feedback: (session.feedback || []).map((item) => ({
      from: String(item.from),
      to: String(item.to),
      ratings: {
        communication: item.ratings.communication,
        technical: item.ratings.technical,
        confidence: item.ratings.confidence,
      },
      comments: item.comments || "",
      createdAt: item.createdAt,
    })),
    createdAt: session.createdAt,
    isHost,
    isGuest,
    isParticipant: isHost || isGuest,
  };
};

export const createPeerSession = async (req, res, next) => {
  try {
    const { role, scheduledAt, notes } = req.body ?? {};

    let when = new Date();
    if (scheduledAt) {
      when = new Date(scheduledAt);
      if (Number.isNaN(when.getTime())) {
        return res.status(400).json({
          success: false,
          message: "scheduledAt must be a valid date",
          data: null,
        });
      }
    }

    const status = when.getTime() > Date.now() ? "scheduled" : "open";

    let session = null;
    let lastError = null;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        session = await PeerSession.create({
          host: req.user._id,
          guest: null,
          scheduledAt: when,
          status,
          roomCode: generateRoomCode(),
          role,
          notes: typeof notes === "string" ? notes.trim() : "",
        });
        break;
      } catch (error) {
        if (error?.code === 11000) {
          lastError = error;
          continue;
        }
        throw error;
      }
    }

    if (!session) {
      throw lastError || new Error("Could not create a unique room code");
    }

    await session.populate("host", "name xp level");

    return res.status(201).json({
      success: true,
      message: "Peer session created successfully",
      data: { session: formatSession(session, req.user._id) },
    });
  } catch (error) {
    next(error);
  }
};

export const listPeerSessions = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [openSlots, mySessions] = await Promise.all([
      PeerSession.find({
        guest: null,
        host: { $ne: userId },
        status: { $in: ["open", "scheduled"] },
      })
        .sort({ scheduledAt: 1, createdAt: 1 })
        .limit(OPEN_SLOT_LIMIT)
        .populate("host", "name xp level"),
      PeerSession.find({
        $or: [{ host: userId }, { guest: userId }],
      })
        .sort({ createdAt: -1 })
        .limit(MY_SESSIONS_LIMIT)
        .populate("host", "name xp level")
        .populate("guest", "name xp level"),
    ]);

    return res.status(200).json({
      success: true,
      message: "Peer sessions retrieved successfully",
      data: {
        openSlots: openSlots.map((session) => formatSession(session, userId)),
        mySessions: mySessions.map((session) => formatSession(session, userId)),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const joinPeerSession = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID",
        data: null,
      });
    }

    const session = await PeerSession.findById(id);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Peer session not found",
        data: null,
      });
    }

    const userId = req.user._id;

    if (String(session.host) === String(userId)) {
      return res.status(400).json({
        success: false,
        message: "You cannot join your own session",
        data: null,
      });
    }

    if (session.guest) {
      if (String(session.guest) === String(userId)) {
        await session.populate("host", "name xp level");
        await session.populate("guest", "name xp level");
        return res.status(200).json({
          success: true,
          message: "You already joined this session",
          data: { session: formatSession(session, userId) },
        });
      }
      return res.status(409).json({
        success: false,
        message: "This session already has a guest",
        data: null,
      });
    }

    if (session.status === "completed") {
      return res.status(409).json({
        success: false,
        message: "This session is already completed",
        data: null,
      });
    }

    session.guest = userId;
    session.status =
      session.scheduledAt && session.scheduledAt.getTime() > Date.now()
        ? "scheduled"
        : "live";
    await session.save();

    await session.populate("host", "name xp level");
    await session.populate("guest", "name xp level");

    return res.status(200).json({
      success: true,
      message: "Joined peer session successfully",
      data: { session: formatSession(session, userId) },
    });
  } catch (error) {
    next(error);
  }
};

export const submitPeerFeedback = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID",
        data: null,
      });
    }

    const session = await PeerSession.findById(id);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Peer session not found",
        data: null,
      });
    }

    const userId = String(req.user._id);
    const isHost = String(session.host) === userId;
    const isGuest = session.guest && String(session.guest) === userId;

    if (!isHost && !isGuest) {
      return res.status(403).json({
        success: false,
        message: "Only session participants can submit feedback",
        data: null,
      });
    }

    if (!session.guest) {
      return res.status(400).json({
        success: false,
        message: "This session has no guest yet",
        data: null,
      });
    }

    if (session.status !== "live" && session.status !== "completed") {
      return res.status(400).json({
        success: false,
        message: "Feedback is available after the session starts",
        data: null,
      });
    }

    if (session.feedback.some((item) => String(item.from) === userId)) {
      return res.status(409).json({
        success: false,
        message: "You already submitted feedback for this session",
        data: null,
      });
    }

    const ratings = req.body?.ratings ?? {};
    const comments =
      typeof req.body?.comments === "string" ? req.body.comments.trim() : "";

    const targetId = isHost ? session.guest : session.host;

    session.feedback.push({
      from: req.user._id,
      to: targetId,
      ratings: {
        communication: Number(ratings.communication),
        technical: Number(ratings.technical),
        confidence: Number(ratings.confidence),
      },
      comments,
    });
    session.status = "completed";
    await session.save();

    await session.populate("host", "name xp level");
    await session.populate("guest", "name xp level");

    return res.status(201).json({
      success: true,
      message: "Feedback submitted successfully",
      data: { session: formatSession(session, userId) },
    });
  } catch (error) {
    next(error);
  }
};

export const listPeerQuestions = async (req, res, next) => {
  try {
    const { role, difficulty, topic } = req.query ?? {};
    const filter = {};

    if (role && PEER_ROLES.includes(role)) {
      filter.role = role;
    }
    if (difficulty && ["easy", "medium", "hard"].includes(difficulty)) {
      filter.difficulty = difficulty;
    }
    if (typeof topic === "string" && topic.trim()) {
      filter.topic = new RegExp(topic.trim().slice(0, 40), "i");
    }

    const questions = await Question.aggregate([
      { $match: filter },
      { $sample: { size: QUESTION_SAMPLE_LIMIT } },
      {
        $project: {
          text: 1,
          role: 1,
          difficulty: 1,
          type: 1,
          topic: 1,
          idealPoints: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      message: "Questions retrieved successfully",
      data: { questions },
    });
  } catch (error) {
    next(error);
  }
};
