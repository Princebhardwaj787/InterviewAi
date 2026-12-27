import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api.js";
import { streamConversationMessage } from "../services/conversationStream.js";
import Alert from "../components/Alert.jsx";
import ChatMessage from "../components/ChatMessage.jsx";
import useSpeechRecognition from "../hooks/useSpeechRecognition.js";
import useSpeechSynthesis from "../hooks/useSpeechSynthesis.js";
import { useGamification } from "../context/GamificationContext.jsx";

const ROLES = [
  { id: "frontend", label: "Frontend" },
  { id: "backend", label: "Backend" },
  { id: "fullstack", label: "Fullstack" },
  { id: "dsa", label: "DSA" },
  { id: "hr", label: "HR" },
];

const DIFFICULTIES = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

const HANDS_FREE_DELAY_MS = 1800;
const WORD_REVEAL_INTERVAL_MS = 28;

const LiveInterview = () => {
  const navigate = useNavigate();
  const { celebrate } = useGamification();

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [role, setRole] = useState("fullstack");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState("");
  const [failedMessage, setFailedMessage] = useState("");
  const [handsFree, setHandsFree] = useState(false);

  const chatContainerRef = useRef(null);
  const sendingRef = useRef(false);
  const sendMessageRef = useRef(null);
  const streamIdRef = useRef(null);
  const wordQueueRef = useRef([]);
  const revealTimerRef = useRef(null);
  const pendingDoneRef = useRef(null);
  const fullReplyRef = useRef("");
  const abortRef = useRef(null);
  const autoListeningRef = useRef(false);
  const speakRef = useRef(null);

  const {
    supported: ttsSupported,
    voices,
    voiceName,
    setVoiceName,
    muted,
    setMuted,
    isSpeaking,
    speak,
    cancel: cancelSpeech,
  } = useSpeechSynthesis();
  speakRef.current = speak;

  const handleTranscript = useCallback((chunk) => {
    setDraft((prev) => {
      const trimmed = prev.trimEnd();
      return trimmed ? `${trimmed} ${chunk}` : chunk;
    });
  }, []);

  const {
    isSupported: speechSupported,
    isListening,
    error: speechError,
    startListening,
    stopListening,
    clearError: clearSpeechError,
  } = useSpeechRecognition({ onTranscript: handleTranscript });

  const allQuestionsAsked = Boolean(conversation?.allQuestionsAsked);
  const isBusy = sending || streaming || thinking;
  const aiBusy = isBusy || isSpeaking;
  const totalQuestions = conversation?.totalQuestions || count;
  const currentQuestionNumber = Math.min(
    (conversation?.questionIndex || 0) + 1,
    totalQuestions
  );

  const stopRevealTimer = useCallback(() => {
    if (revealTimerRef.current) {
      clearInterval(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  const clearStreamState = useCallback(() => {
    stopRevealTimer();
    wordQueueRef.current = [];
    pendingDoneRef.current = null;
    streamIdRef.current = null;
    fullReplyRef.current = "";
  }, [stopRevealTimer]);

  const finalizeStream = useCallback(
    (data) => {
      const streamId = streamIdRef.current;
      const savedMessage = data?.message || null;
      const finalContent =
        savedMessage?.content || fullReplyRef.current || "";

      if (streamId) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg._id === streamId
              ? {
                  ...msg,
                  _id: savedMessage?._id || msg._id,
                  content: finalContent || msg.content,
                  createdAt: savedMessage?.createdAt || msg.createdAt,
                  streaming: false,
                }
              : msg
          )
        );
      }

      if (data?.state) {
        setConversation((prev) => (prev ? { ...prev, ...data.state } : prev));
      }

      clearStreamState();
      setStreaming(false);
      setSending(false);
      setThinking(false);

      if (finalContent) {
        speakRef.current?.(finalContent);
      }
    },
    [clearStreamState]
  );

  const startRevealTimer = useCallback(() => {
    if (revealTimerRef.current) return;

    revealTimerRef.current = setInterval(() => {
      const streamId = streamIdRef.current;
      if (!streamId) {
        stopRevealTimer();
        return;
      }

      const queue = wordQueueRef.current;
      if (queue.length === 0) {
        stopRevealTimer();
        if (pendingDoneRef.current) {
          const doneData = pendingDoneRef.current;
          pendingDoneRef.current = null;
          finalizeStream(doneData);
        }
        return;
      }

      const token = queue.shift();
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === streamId
            ? { ...msg, content: msg.content + token }
            : msg
        )
      );
    }, WORD_REVEAL_INTERVAL_MS);
  }, [finalizeStream, stopRevealTimer]);

  const sendMessage = useCallback(
    async (rawText) => {
      const text = String(rawText ?? "").trim();
      if (
        !conversation ||
        !text ||
        sendingRef.current ||
        conversation.allQuestionsAsked
      ) {
        return;
      }

      sendingRef.current = true;
      setSending(true);
      setStreaming(true);
      setThinking(true);
      setError("");
      setFailedMessage("");
      setDraft("");
      autoListeningRef.current = false;
      stopListening();
      cancelSpeech();

      const candidateTempId = `temp-candidate-${Date.now()}`;
      const streamId = `temp-stream-${Date.now() + 1}`;
      streamIdRef.current = streamId;
      wordQueueRef.current = [];
      pendingDoneRef.current = null;
      fullReplyRef.current = "";

      setMessages((prev) => [
        ...prev,
        {
          _id: candidateTempId,
          role: "candidate",
          content: text,
          createdAt: new Date().toISOString(),
        },
        {
          _id: streamId,
          role: "interviewer",
          content: "",
          createdAt: new Date().toISOString(),
          streaming: true,
        },
      ]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamConversationMessage({
          conversationId: conversation._id,
          message: text,
          signal: controller.signal,
          onDelta: (delta) => {
            setThinking(false);
            fullReplyRef.current += delta;
            const tokens = String(delta).match(/\S+\s*/g) || [];
            if (tokens.length > 0) {
              wordQueueRef.current.push(...tokens);
              startRevealTimer();
            }
          },
          onDone: (data) => {
            setThinking(false);
            if (wordQueueRef.current.length > 0) {
              pendingDoneRef.current = data;
              startRevealTimer();
            } else {
              finalizeStream(data);
            }
          },
        });
      } catch (err) {
        clearStreamState();
        setMessages((prev) =>
          prev.filter(
            (msg) => msg._id !== candidateTempId && msg._id !== streamId
          )
        );
        setDraft(text);
        setFailedMessage(text);
        setError(
          err?.name === "AbortError"
            ? "The reply was interrupted. You can retry."
            : err?.message || "Could not send your message. Please try again."
        );
        setStreaming(false);
        setSending(false);
        setThinking(false);
      } finally {
        sendingRef.current = false;
        abortRef.current = null;
      }
    },
    [
      conversation,
      stopListening,
      cancelSpeech,
      clearStreamState,
      startRevealTimer,
      finalizeStream,
    ]
  );

  useEffect(() => {
    sendMessageRef.current = sendMessage;
  }, [sendMessage]);

  useEffect(() => {
    if (!speechSupported) return;

    if (!conversation || allQuestionsAsked) {
      if (isListening) {
        autoListeningRef.current = false;
        stopListening();
      }
      return;
    }

    if (aiBusy) {
      if (isListening) {
        autoListeningRef.current = false;
        stopListening();
      }
      return;
    }

    if (handsFree && !isListening) {
      autoListeningRef.current = true;
      startListening();
    } else if (!handsFree && isListening && autoListeningRef.current) {
      autoListeningRef.current = false;
      stopListening();
    }
  }, [
    speechSupported,
    conversation,
    allQuestionsAsked,
    aiBusy,
    handsFree,
    isListening,
    startListening,
    stopListening,
  ]);

  // Turn off hands-free if microphone permission is denied, so the user
  // is not stuck with hands-free on but no listening possible.
  useEffect(() => {
    const permissionDenied =
      speechError.includes("denied") || speechError.includes("blocked");
    if (permissionDenied && handsFree) {
      autoListeningRef.current = false;
      setHandsFree(false);
      stopListening();
    }
  }, [speechError, handsFree, stopListening]);

  useEffect(() => {
    if (!handsFree || !conversation || allQuestionsAsked || aiBusy) return;

    const text = draft.trim();
    if (!text) return;

    const timer = setTimeout(() => {
      if (!sendingRef.current) {
        sendMessageRef.current?.(text);
      }
    }, HANDS_FREE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [draft, handsFree, conversation, allQuestionsAsked, aiBusy]);

  useEffect(() => {
    const container = chatContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, thinking]);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
      if (revealTimerRef.current) clearInterval(revealTimerRef.current);
    };
  }, []);

  const startConversation = async (e) => {
    e.preventDefault();
    if (starting) return;

    setStarting(true);
    setError("");

    try {
      const response = await api.post(
        "/conversations/start",
        { role, difficulty, count: Number(count) },
        { timeout: 45000 }
      );
      const started = response.data?.data?.conversation;

      if (!started?._id) {
        throw new Error("Conversation ID missing in server response");
      }

      setConversation(started);
      setMessages(started.messages || []);
      setFailedMessage("");
      setDraft("");

      const opening = started.messages?.[started.messages.length - 1];
      if (opening?.content) {
        speakRef.current?.(opening.content);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not start the live interview. Please try again."
      );
    } finally {
      setStarting(false);
    }
  };

  const handleToggleMic = () => {
    clearSpeechError();
    if (isListening) {
      autoListeningRef.current = false;
      stopListening();
    } else {
      autoListeningRef.current = false;
      startListening();
    }
  };

  const handleEndInterview = async () => {
    if (!conversation || ending) return;

    setEnding(true);
    setError("");
    autoListeningRef.current = false;
    stopListening();
    cancelSpeech();

    try {
      const response = await api.post(
        `/conversations/${conversation._id}/end`,
        {},
        { timeout: 45000 }
      );
      const report = response.data?.data?.report;
      celebrate(response.data?.data?.gamification);
      navigate(`/conversations/${conversation._id}/report`, {
        state: report ? { report } : undefined,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not end the interview. Please try again."
      );
    } finally {
      setEnding(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isBusy || allQuestionsAsked) return;
    sendMessage(draft);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isBusy && !allQuestionsAsked) {
        sendMessage(draft);
      }
    }
  };

  if (!conversation) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Live AI Interview
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Have a real conversation with an AI interviewer. It asks one
            question, listens, and follows up based on your answer.
          </p>
        </div>

        <Alert type="error" message={error} onClose={() => setError("")} />

        <form
          onSubmit={startConversation}
          className="mt-6 space-y-7 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8"
        >
          <section>
            <h2 className="text-sm font-semibold text-slate-200">Role</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ROLES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRole(item.id)}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                    role === item.id
                      ? "border-indigo-500 bg-indigo-600 text-white"
                      : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-200">
              Difficulty
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {DIFFICULTIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDifficulty(item.id)}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                    difficulty === item.id
                      ? "border-indigo-500 bg-indigo-600 text-white"
                      : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between">
              <label
                htmlFor="live-question-count"
                className="text-sm font-semibold text-slate-200"
              >
                Number of Questions
              </label>
              <span className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm font-semibold text-indigo-300">
                {count}
              </span>
            </div>
            <input
              id="live-question-count"
              type="range"
              min={3}
              max={10}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="mt-3 w-full cursor-pointer accent-indigo-500"
            />
            <p className="mt-2 text-xs text-slate-500">
              The interviewer can ask up to 2 follow-up questions for each main
              question.
            </p>
          </section>

          <button
            type="submit"
            disabled={starting}
            className="w-full rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {starting ? "Connecting to interviewer..." : "Start Live Interview"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="page-container max-w-page-lg">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Live Interview &bull; {role} &bull; {difficulty}
          </p>
          <p className="mt-1 text-sm font-semibold text-white">
            Question {currentQuestionNumber} of {totalQuestions}
            {conversation.followUpCount > 0
              ? ` • Follow-up ${conversation.followUpCount} of 2`
              : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={handleEndInterview}
          disabled={ending || sending}
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {ending ? "Generating report..." : "End interview"}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        {ttsSupported ? (
          <>
            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                muted
                  ? "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
                  : "border-indigo-500/50 bg-indigo-500/15 text-indigo-300"
              }`}
            >
              {muted ? "Unmute AI voice" : "Mute AI voice"}
            </button>
            <label className="flex items-center gap-2 text-xs text-slate-400">
              <span>Voice</span>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                disabled={muted || voices.length === 0}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500 disabled:opacity-50"
              >
                {voices.length === 0 ? (
                  <option value="">Default voice</option>
                ) : (
                  voices.map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name} ({voice.lang})
                    </option>
                  ))
                )}
              </select>
            </label>
          </>
        ) : (
          <span className="text-xs text-amber-400">
            AI voice output is not supported in this browser.
          </span>
        )}

        {speechSupported ? (
          <>
            <button
              type="button"
              onClick={() => setHandsFree((prev) => !prev)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                handsFree
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
              }`}
            >
              Hands-free: {handsFree ? "On" : "Off"}
            </button>
            {!handsFree && (
              <button
                type="button"
                onClick={handleToggleMic}
                disabled={aiBusy}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isListening
                    ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
                    : "border-slate-700 bg-slate-950 text-slate-200 hover:border-indigo-500/60 hover:text-indigo-300"
                }`}
              >
                {isListening ? "Stop mic" : "Voice input"}
              </button>
            )}
            {handsFree && (
              <span className="text-xs text-slate-500">
                Speak and pause about 2 seconds to send.
              </span>
            )}
          </>
        ) : (
          <span className="text-xs text-amber-400">
            Voice input is not supported in this browser (try Chrome or Edge).
          </span>
        )}

        {isListening && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
            <span className="h-2 w-2 animate-ping rounded-full bg-rose-500" />
            Listening...
          </span>
        )}
        {isSpeaking && (
          <span className="text-xs font-medium text-indigo-300">
            AI is speaking...
          </span>
        )}
      </div>

      <Alert type="error" message={error} onClose={() => setError("")} />
      {failedMessage && (
        <button
          type="button"
          onClick={() => sendMessage(failedMessage)}
          disabled={isBusy}
          className="mt-3 rounded-lg border border-indigo-500/50 bg-indigo-500/15 px-4 py-2 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Retry last message
        </button>
      )}

      <div
        ref={chatContainerRef}
        className="mt-4 h-[48vh] min-h-[280px] space-y-4 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:p-5"
      >
        {messages.map((message) => (
          <ChatMessage key={message._id} message={message} />
        ))}

        {thinking && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.2s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.1s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400" />
                <span className="ml-1 text-xs text-slate-400">
                  Interviewer is thinking...
                </span>
              </span>
            </div>
          </div>
        )}
      </div>

      {allQuestionsAsked ? (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          All questions are complete. Click End interview to view your report.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {speechError && (
            <Alert
              type="info"
              message={speechError}
              onClose={clearSpeechError}
            />
          )}

          <textarea
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending || ending}
            placeholder={
              handsFree
                ? "Speak your answer..."
                : "Type your answer or use voice input..."
            }
            className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {handsFree
                ? "Hands-free auto-sends after a pause."
                : "Press Enter to send, Shift+Enter for a new line."}
            </p>
            <button
              type="submit"
              disabled={isBusy || !draft.trim()}
              className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending
                ? streaming
                  ? "Streaming..."
                  : "Sending..."
                : "Send Answer"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
};

export default LiveInterview;
