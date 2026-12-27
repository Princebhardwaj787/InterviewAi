import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Editor from "@monaco-editor/react";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import Alert from "../components/Alert.jsx";
import PeerFeedbackForm from "../components/PeerFeedbackForm.jsx";
import { createPeerSocket } from "../services/peerSocket.js";

const LANGUAGES = [
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "cpp", label: "C++" },
  { id: "java", label: "Java" },
];

const STARTER_CODE = `// Shared scratchpad. Both participants see changes live.
// Last write wins.

function twoSum(nums, target) {
  // Write your solution here
}
`;

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];
const CODE_SYNC_DELAY_MS = 350;

const STATUS_STYLES = {
  open: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  scheduled: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  live: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  completed: "border-slate-600 bg-slate-800 text-slate-300",
};

const formatWhen = (value) => {
  if (!value) return "Now";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Now" : date.toLocaleString();
};

const PeerRoom = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const userId = user?.id;

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [socketError, setSocketError] = useState("");
  const [notice, setNotice] = useState("");
  const [peerName, setPeerName] = useState("");
  const [peerConnected, setPeerConnected] = useState(false);

  const [mediaError, setMediaError] = useState("");
  const [mediaReady, setMediaReady] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [chatError, setChatError] = useState("");

  const [code, setCode] = useState(STARTER_CODE);
  const [language, setLanguage] = useState("javascript");

  const [showFeedback, setShowFeedback] = useState(false);

  const [questions, setQuestions] = useState([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questionsError, setQuestionsError] = useState("");
  const [currentQuestion, setCurrentQuestion] = useState(null);

  const socketRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const codeTimerRef = useRef(null);
  const isHostRef = useRef(false);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const chatEndRef = useRef(null);

  isHostRef.current = Boolean(session?.isHost);

  const loadSession = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/peer/sessions");
      const mySessions = response.data?.data?.mySessions || [];
      const found = mySessions.find((item) => item._id === id) || null;
      if (!found) {
        setError("Session not found or you are not a participant.");
      }
      setSession(found);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load this session."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const addSystemMessage = useCallback((text) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `system-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        system: true,
        text,
        createdAt: new Date().toISOString(),
      },
    ]);
  }, []);

  // ----- Local media -----

  const startLocalMedia = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError(
        "Camera and microphone are not supported in this browser. You can still use chat and the editor."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setMicOn(true);
      setCamOn(true);
      setMediaError("");
      setMediaReady(true);
    } catch (err) {
      setMediaReady(false);
      const name = err?.name || "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setMediaError(
          "Camera or microphone permission was denied. Allow access in your browser, or continue with chat and the editor."
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setMediaError(
          "No camera or microphone was found. You can still use chat and the editor."
        );
      } else {
        setMediaError(
          "Could not start your camera or microphone. Check your devices and try again."
        );
      }
    }
  }, []);

  const stopLocalMedia = useCallback(() => {
    const stream = localStreamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    localStreamRef.current = null;
    setMediaReady(false);
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  }, []);

  const sessionId = session?._id || null;
  const hasLocalMedia = mediaReady;

  useEffect(() => {
    if (!sessionId) return undefined;
    startLocalMedia();
    return () => stopLocalMedia();
  }, [sessionId, startLocalMedia, stopLocalMedia]);

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [sessionId]);

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micOn;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = next;
    });
    setMicOn(next);
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !camOn;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = next;
    });
    setCamOn(next);
  };

  // ----- WebRTC -----

  const closePeerConnection = useCallback(() => {
    const pc = pcRef.current;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      pcRef.current = null;
    }
    pendingCandidatesRef.current = [];
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    setPeerConnected(false);
  }, []);

  const ensurePeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const localStream = localStreamRef.current;

    if (localStream) {
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    } else {
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });
    }

    pc.ontrack = (event) => {
      const stream = event.streams?.[0];
      if (stream && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
      }
      setPeerConnected(true);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit(
          "ice-candidate",
          { candidate: event.candidate },
          () => {}
        );
      }
    };

    pc.onconnectionstatechange = () => {
      if (pcRef.current !== pc) return;
      if (pc.connectionState === "connected") {
        setPeerConnected(true);
      } else if (
        pc.connectionState === "disconnected" ||
        pc.connectionState === "failed" ||
        pc.connectionState === "closed"
      ) {
        setPeerConnected(false);
      }
    };

    pcRef.current = pc;
    return pc;
  }, []);

  const flushPendingCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc) return;
    const queue = pendingCandidatesRef.current;
    pendingCandidatesRef.current = [];
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidates.
      }
    }
  }, []);

  const startCall = useCallback(async () => {
    const socket = socketRef.current;
    if (!socket) return;

    try {
      closePeerConnection();
      const pc = ensurePeerConnection();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit("offer", { sdp: pc.localDescription }, () => {});
    } catch {
      setNotice(
        "Could not start the video call. Reload the page to try again."
      );
    }
  }, [closePeerConnection, ensurePeerConnection]);

  const handleOffer = useCallback(
    async (payload) => {
      if (!payload?.sdp) return;
      try {
        closePeerConnection();
        const pc = ensurePeerConnection();
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingCandidates();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socketRef.current?.emit("answer", { sdp: pc.localDescription }, () => {});
      } catch {
        setNotice(
          "Could not connect the video call. Reload the page to try again."
        );
      }
    },
    [closePeerConnection, ensurePeerConnection, flushPendingCandidates]
  );

  const handleAnswer = useCallback(
    async (payload) => {
      const pc = pcRef.current;
      if (!pc || !payload?.sdp) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingCandidates();
      } catch {
        setNotice("Could not finish the video connection. Try reloading.");
      }
    },
    [flushPendingCandidates]
  );

  const handleIceCandidate = useCallback(async (payload) => {
    const candidate = payload?.candidate;
    if (!candidate) return;

    const pc = pcRef.current;
    if (!pc || !pc.remoteDescription) {
      pendingCandidatesRef.current.push(candidate);
      return;
    }
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore stale candidates.
    }
  }, []);

  // ----- Socket room -----

  const canJoin = Boolean(
    session && session.guest && session.status !== "completed"
  );

  useEffect(() => {
    if (!canJoin || !session?._id) return undefined;

    const sessionForJoin = session._id;
    const socket = createPeerSocket();
    socketRef.current = socket;
    let active = true;

    const joinRoom = () => {
      socket.emit("join-room", { sessionId: sessionForJoin }, (res) => {
        if (!active) return;
        if (!res?.ok) {
          setSocketError(res?.message || "Could not join the room.");
          return;
        }
        setSocketError("");
        if (res.code?.code) setCode(res.code.code);
        if (res.code?.language) setLanguage(res.code.language);

        const others = (res.participants || []).filter(
          (p) => p.socketId !== socket.id
        );
        if (others.length > 0) {
          setPeerName(others[0].name);
          if (isHostRef.current) startCall();
        } else {
          setPeerName("");
        }
      });
    };

    socket.on("connect", () => {
      if (!active) return;
      setSocketError("");
      joinRoom();
    });

    socket.on("connect_error", (err) => {
      if (!active) return;
      setSocketError(
        err?.message || "Could not connect to the room. Retrying..."
      );
    });

    socket.on("disconnect", () => {
      if (!active) return;
      addSystemMessage("Connection lost. Reconnecting...");
    });

    socket.on("peer-joined", ({ user: peer } = {}) => {
      if (!active) return;
      setPeerName(peer?.name || "");
      addSystemMessage(`${peer?.name || "Your partner"} joined the room.`);
      if (isHostRef.current) startCall();
    });

    socket.on("peer-left", () => {
      if (!active) return;
      closePeerConnection();
      addSystemMessage(
        "Your partner left the room. Waiting for them to rejoin..."
      );
    });

    socket.on("offer", (payload) => {
      if (!active || isHostRef.current) return;
      handleOffer(payload);
    });

    socket.on("answer", (payload) => {
      if (!active || !isHostRef.current) return;
      handleAnswer(payload);
    });

    socket.on("ice-candidate", (payload) => {
      if (!active) return;
      handleIceCandidate(payload);
    });

    socket.on("chat-message", (message) => {
      if (!active) return;
      setMessages((prev) => [...prev, message]);
    });

    socket.on("code-change", (payload) => {
      if (!active) return;
      if (typeof payload?.code === "string") setCode(payload.code);
      if (payload?.language) setLanguage(payload.language);
    });

    socket.on("session-status", (payload) => {
      if (!active || !payload?.status) return;
      setSession((prev) =>
        prev ? { ...prev, status: payload.status } : prev
      );
    });

    socket.connect();

    return () => {
      active = false;
      socket.emit("leave-room", {}, () => {});
      socket.removeAllListeners();
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
      closePeerConnection();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canJoin, session?._id]);

  // Reset feedback view when the session id changes.
  useEffect(() => {
    setShowFeedback(false);
    setMessages([]);
    setCurrentQuestion(null);
  }, [id]);

  // ----- Question panel (interviewer only) -----

  useEffect(() => {
    if (!session?.isHost) return undefined;

    let mounted = true;
    setQuestionsLoading(true);
    setQuestionsError("");

    api
      .get("/peer/questions", { params: { role: session.role, limit: 20 } })
      .then((response) => {
        if (mounted) {
          setQuestions(response.data?.data?.questions || []);
        }
      })
      .catch((err) => {
        if (mounted) {
          setQuestionsError(
            err.response?.data?.message || "Could not load questions."
          );
        }
      })
      .finally(() => {
        if (mounted) setQuestionsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [session?.isHost, session?.role]);

  // ----- Chat and editor -----

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (codeTimerRef.current) clearTimeout(codeTimerRef.current);
    };
  }, []);

  const handleSendChat = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const socket = socketRef.current;
    if (!socket?.connected) {
      setChatError("You are not connected to the room. Wait for reconnect.");
      return;
    }

    setChatError("");
    socket.emit("chat-message", { text }, (res) => {
      if (!res?.ok) {
        setChatError(res?.message || "Message was not sent.");
      }
    });
    setDraft("");
  };

  const emitCodeChange = useCallback((nextCode, nextLanguage) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit(
      "code-change",
      { code: nextCode, language: nextLanguage },
      () => {}
    );
  }, []);

  const handleCodeChange = (value) => {
    const next = value ?? "";
    setCode(next);
    if (codeTimerRef.current) clearTimeout(codeTimerRef.current);
    codeTimerRef.current = setTimeout(() => {
      codeTimerRef.current = null;
      emitCodeChange(next, language);
    }, CODE_SYNC_DELAY_MS);
  };

  const handleLanguageChange = (e) => {
    const next = e.target.value;
    if (codeTimerRef.current) {
      clearTimeout(codeTimerRef.current);
      codeTimerRef.current = null;
    }
    setLanguage(next);
    emitCodeChange(code, next);
  };

  const shareQuestion = (question) => {
    setCurrentQuestion(question);
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit(
      "chat-message",
      {
        text: `Question (${question.topic}, ${question.difficulty}): ${question.text}`,
      },
      () => {}
    );
  };

  const handleEndCall = () => {
    setShowFeedback(true);
    const socket = socketRef.current;
    if (socket) {
      socket.emit("leave-room", {}, () => {});
      socket.disconnect();
    }
    closePeerConnection();
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6" role="status">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          Loading peer room...
        </div>
      </main>
    );
  }

  if (error || !session) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <Alert type="error" message={error || "Session not found."} />
        <Link
          to="/peer"
          className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
        >
          Back to Peer Lobby
        </Link>
      </main>
    );
  }

  const partner = session.isHost ? session.guest : session.host;
  const waitingForGuest = !session.guest;
  const completed = session.status === "completed";
  const myFeedback = (session.feedback || []).some(
    (item) => item.from === userId
  );
  const showFeedbackView = showFeedback || completed || myFeedback;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold capitalize tracking-tight text-white">
            Peer Room &mdash; {session.role}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 font-medium capitalize ${
                STATUS_STYLES[session.status] || STATUS_STYLES.open
              }`}
            >
              {session.status}
            </span>
            <span>Room code: {session.roomCode}</span>
            <span>&bull;</span>
            <span>{formatWhen(session.scheduledAt)}</span>
            <span>&bull;</span>
            <span>
              You are the {session.isHost ? "interviewer" : "interviewee"}
            </span>
          </p>
        </div>
        <Link
          to="/peer"
          className="self-start rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
        >
          Back to Lobby
        </Link>
      </div>

      {session.notes && (
        <p className="mb-5 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-sm text-slate-300">
          <span className="font-medium text-slate-400">Notes: </span>
          {session.notes}
        </p>
      )}

      {waitingForGuest && (
        <div className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 sm:flex-row sm:items-center">
          <p className="text-sm text-amber-200">
            This slot is open. Wait for a guest to join from the lobby.
          </p>
          <button
            type="button"
            onClick={loadSession}
            className="self-start rounded-lg border border-amber-500/40 px-3 py-1.5 text-sm font-medium text-amber-200 transition hover:bg-amber-500/20"
          >
            Check again
          </button>
        </div>
      )}

      {socketError && (
        <div className="mb-5">
          <Alert type="error" message={socketError} />
        </div>
      )}

      {notice && (
        <div className="mb-5">
          <Alert type="info" message={notice} />
        </div>
      )}

      {showFeedbackView ? (
        <div className="space-y-5">
          <PeerFeedbackForm
            session={session}
            userId={userId}
            onSessionUpdate={(updated) => {
              if (updated) setSession(updated);
            }}
          />
          <Link
            to="/peer"
            className="inline-flex rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            Back to Peer Lobby
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="aspect-video w-full bg-slate-950 object-cover"
                />
                <span className="absolute bottom-2 left-2 rounded-md bg-slate-950/80 px-2 py-0.5 text-xs font-medium text-slate-200">
                  You
                </span>
                {!camOn && (
                  <span className="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-sm text-slate-400">
                    Camera off
                  </span>
                )}
              </div>
              <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="aspect-video w-full bg-slate-950 object-cover"
                />
                <span className="absolute bottom-2 left-2 rounded-md bg-slate-950/80 px-2 py-0.5 text-xs font-medium text-slate-200">
                  {peerName || partner?.name || "Partner"}
                </span>
                {!peerConnected && (
                  <span className="absolute inset-0 flex items-center justify-center bg-slate-950/70 px-4 text-center text-sm text-slate-400">
                    {waitingForGuest
                      ? "Waiting for a guest..."
                      : "Waiting for your partner to connect..."}
                  </span>
                )}
              </div>
            </section>

            {mediaError && (
              <Alert type="warning" message={mediaError} />
            )}

            <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <button
                type="button"
                onClick={toggleMic}
                disabled={!hasLocalMedia}
                aria-pressed={micOn}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  micOn
                    ? "border-slate-700 text-slate-200 hover:bg-slate-800"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-300"
                }`}
              >
                {micOn ? "Mute mic" : "Unmute mic"}
              </button>
              <button
                type="button"
                onClick={toggleCamera}
                disabled={!hasLocalMedia}
                aria-pressed={camOn}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  camOn
                    ? "border-slate-700 text-slate-200 hover:bg-slate-800"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-300"
                }`}
              >
                {camOn ? "Turn camera off" : "Turn camera on"}
              </button>
              {mediaError && (
                <button
                  type="button"
                  onClick={startLocalMedia}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
                >
                  Retry camera and mic
                </button>
              )}
              <span
                className={`ml-auto text-xs font-medium ${
                  peerConnected ? "text-emerald-400" : "text-slate-400"
                }`}
              >
                {peerConnected ? "Connected" : "Not connected"}
              </span>
              <button
                type="button"
                onClick={handleEndCall}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-500"
              >
                End call &amp; give feedback
              </button>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">
                  Shared Editor
                </h2>
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <span>Language</span>
                  <select
                    value={language}
                    onChange={handleLanguageChange}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 outline-none focus:border-indigo-500"
                  >
                    {LANGUAGES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-800">
                <Editor
                  height="320px"
                  language={language}
                  theme="vs-dark"
                  value={code}
                  onChange={handleCodeChange}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 13,
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              </div>
            </section>
          </div>

          <div className="space-y-5">
            <section className="flex min-h-[320px] flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:max-h-[420px]">
              <h2 className="mb-3 text-base font-semibold text-white">
                Chat
              </h2>
              <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No messages yet. Say hello.
                  </p>
                ) : (
                  messages.map((message) =>
                    message.system ? (
                      <p
                        key={message.id}
                        className="text-center text-xs italic text-slate-500"
                      >
                        {message.text}
                      </p>
                    ) : (
                      <div
                        key={message.id}
                        className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${
                          message.from?.id === userId
                            ? "ml-auto bg-indigo-600/80 text-white"
                            : "bg-slate-800 text-slate-200"
                        }`}
                      >
                        <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-70">
                          {message.from?.id === userId
                            ? "You"
                            : message.from?.name || "Partner"}
                        </p>
                        <p className="whitespace-pre-wrap break-words">
                          {message.text}
                        </p>
                      </div>
                    )
                  )
                )}
                <div ref={chatEndRef} />
              </div>

              {chatError && (
                <p className="mt-2 text-xs text-rose-400">{chatError}</p>
              )}

              <form onSubmit={handleSendChat} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={2000}
                  placeholder="Type a message..."
                  aria-label="Chat message"
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            </section>

            {session.isHost && (
              <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">
                    Question Bank
                  </h2>
                  <span className="text-xs text-slate-500">
                    {session.role} questions
                  </span>
                </div>

                {questionsLoading ? (
                  <p className="text-sm text-slate-400">Loading questions...</p>
                ) : questionsError ? (
                  <Alert type="error" message={questionsError} />
                ) : questions.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No questions found. Run the question seed on the server.
                  </p>
                ) : (
                  <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
                    {questions.map((question) => (
                      <li
                        key={question._id}
                        className="rounded-xl border border-slate-800 bg-slate-950/50 p-3"
                      >
                        <p className="text-xs text-slate-500">
                          {question.topic} &bull; {question.difficulty} &bull;{" "}
                          {question.type}
                        </p>
                        <p className="mt-1 text-sm text-slate-200">
                          {question.text}
                        </p>
                        <button
                          type="button"
                          onClick={() => shareQuestion(question)}
                          className="mt-2 rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/20"
                        >
                          Ask in chat
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {currentQuestion && (
                  <div className="mt-3 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-indigo-300">
                      Current question
                    </p>
                    <p className="mt-1 text-sm text-slate-200">
                      {currentQuestion.text}
                    </p>
                    {(currentQuestion.idealPoints || []).length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-400">
                        {currentQuestion.idealPoints.map((point, idx) => (
                          <li key={idx}>{point}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </main>
  );
};

export default PeerRoom;
