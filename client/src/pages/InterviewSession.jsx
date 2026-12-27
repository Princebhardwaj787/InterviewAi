import React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Editor from "@monaco-editor/react";
import api, { API_TIMEOUT_LONG } from "../services/api.js";
import Alert from "../components/Alert.jsx";
import { SessionSkeleton } from "../components/Skeleton.jsx";
import useSpeechRecognition from "../hooks/useSpeechRecognition.js";
import { useGamification } from "../context/GamificationContext.jsx";
import { Button } from "../components/ui/Button.jsx";
import { InterviewOrb } from "../components/InterviewOrb.jsx";

const THEORY_TIME_SECONDS = 120;
const CODING_TIME_SECONDS = 600;

const LANGUAGES = [
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "cpp", label: "C++" },
  { id: "java", label: "Java" },
];

const getQuestionDuration = (question) =>
  question?.type === "coding" ? CODING_TIME_SECONDS : THEORY_TIME_SECONDS;

const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const InterviewSession = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { celebrate } = useGamification();

  const [interview, setInterview] = useState(null);
  const [answersMap, setAnswersMap] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerText, setAnswerText] = useState("");
  const [language, setLanguage] = useState(undefined);
  const [timeLeft, setTimeLeft] = useState(THEORY_TIME_SECONDS);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [difficultyChange, setDifficultyChange] = useState(null);

  const submittingRef = useRef(false);
  const submitRef = useRef(null);
  const autoSubmittedRef = useRef(false);

  const handleTranscript = useCallback((chunk) => {
    setAnswerText((prev) => {
      const trimmed = prev.trimEnd();
      return trimmed ? `${trimmed} ${chunk}` : chunk;
    });
  }, []);

  const {
    isSupported: speechSupported,
    isListening,
    error: speechError,
    toggleListening,
    stopListening,
    clearError: clearSpeechError,
  } = useSpeechRecognition({ onTranscript: handleTranscript });

  useEffect(() => {
    let isMounted = true;

    const loadInterview = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get(`/interviews/${id}`);
        const { interview: loaded, answers = [] } = response.data.data;

        if (!isMounted) return;

        if (loaded.status === "completed") {
          navigate(`/interviews/${id}/results`, { replace: true });
          return;
        }

        const answersMap = {};
        answers.forEach((answer) => {
          answersMap[answer.question._id] = answer;
        });

        setAnswersMap(answersMap);
        setInterview(loaded);

        const currentQuestion = loaded.questions[currentIndex];
        if (currentQuestion) {
          setTimeLeft(getQuestionDuration(currentQuestion));
          setLanguage(currentQuestion.type === "coding" ? "javascript" : undefined);
          setAnswerText(answersMap[currentQuestion._id]?.answerText || "");
        }
      } catch (err) {
        setError(
          err.response?.data?.message || "Could not load interview. Please try again."
        );
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadInterview();

    return () => {
      isMounted = false;
    };
  }, [id, navigate]);

  const shownDifficulty =
    interview?.questions[currentIndex]?.adaptedDifficulty ||
    interview?.difficulty;
  const isLastQuestion =
    interview && currentIndex >= interview.totalQuestions - 1;
  const currentQuestion = interview?.questions[currentIndex];
  const isCoding = currentQuestion?.type === "coding";

  const progressPercent =
    interview && interview.totalQuestions > 0
      ? ((currentIndex + 1) / interview.totalQuestions) * 100
      : 0;

  const timerIsLow = timeLeft <= 30 && timeLeft > 0;
  const timerClass = timerIsLow
    ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
    : "border-slate-700 bg-slate-900 text-slate-200";

  // Orb status maps to real application state only.
  let orbStatus = "idle";
  if (error) orbStatus = "error";
  else if (submitting) orbStatus = "thinking"; // real request pending
  else if (isListening) orbStatus = "listening"; // mic open

  useEffect(() => {
    if (!interview || !currentQuestion) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0) return 0;
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [interview, currentQuestion, currentIndex]);

  // Auto-submit when the timer reaches zero so the user is never stuck.
  useEffect(() => {
    if (timeLeft > 0 || submittingRef.current) return;
    if (!currentQuestion || !interview) return;

    submitAnswerAndProceed();
  }, [timeLeft, currentQuestion, interview]);

  useEffect(() => {
    if (!interview || !currentQuestion) return;
    const existing = answersMap[currentQuestion._id];
    if (existing?.answerText) {
      setAnswerText(existing.answerText);
      setLanguage(
        existing.language ?? (currentQuestion.type === "coding" ? "javascript" : undefined)
      );
    }
  }, [currentQuestion, answersMap]);

  const showAdaptedBadge = !!difficultyChange;

  const submitAnswerAndProceed = async () => {
    if (!currentQuestion || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const response = await api.post(`/interviews/${id}/answers`, {
        questionId: currentQuestion._id,
        answerText: answerText.trim(),
        language: currentQuestion.type === "coding" ? language : undefined,
        timeTaken: Math.max(0, getQuestionDuration(currentQuestion) - timeLeft),
      }, { timeout: API_TIMEOUT_LONG });

      const data = response.data?.data ?? {};
      if (data.adaptedDifficulty) {
        setDifficultyChange(data.adaptedDifficulty > shownDifficulty ? "up" : "down");
      }

      const nextIndex = currentIndex + 1;
      if (nextIndex >= (interview?.totalQuestions ?? 0)) {
        if (data.reward) {
          celebrate(data.reward);
        }
        // Mark the interview as completed so the overall score is calculated
        // and stored before the user sees the results page.
        try {
          await api.post(`/interviews/${id}/complete`, {}, {
            timeout: API_TIMEOUT_LONG,
          });
        } catch (completeErr) {
          setError(
            completeErr.response?.data?.message ||
              "Answer saved but interview completion failed. You can retry from the dashboard."
          );
        }
        navigate(`/interviews/${id}/results`, { replace: true });
        return;
      }

      if (data.reward) {
        celebrate(data.reward);
      }

      setCurrentIndex(nextIndex);
      const nextQuestion = interview.questions[nextIndex];
      if (nextQuestion) {
        setTimeLeft(getQuestionDuration(nextQuestion));
        setLanguage(nextQuestion.type === "coding" ? "javascript" : undefined);
        setAnswerText("");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not submit your answer. Please try again."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return <SessionSkeleton />;
  }

  if (error || !interview) {
    return (
      <main className="page-container max-w-page-lg">
        <Alert type="error" message={error || "Interview not found."} />
        <Button variant="primary" size="md" asChild>
          <Link to="/dashboard">Back to Dashboard</Link>
        </Button>
      </main>
    );
  }

  return (
    <main className="page-container max-w-page-lg">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {interview.role} &bull; {shownDifficulty}
            {interview.company?.name ? ` • ${interview.company.name}` : ""}
          </p>
          <p className="mt-1 text-sm font-semibold text-white">
            Question {currentIndex + 1} of {interview.totalQuestions}
          </p>
        </div>

        <div
          className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 font-mono text-sm font-semibold transition-colors ${timerClass}`}
          aria-live="polite"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          <span>{formatTime(timeLeft)}</span>
        </div>
      </div>

      <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="mb-6 flex justify-center">
        <InterviewOrb status={orbStatus} size="md" />
      </div>

      <Alert type="error" message={error} onClose={() => setError("")} />

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              isCoding
                ? "border border-violet-500/40 bg-violet-500/15 text-violet-300"
                : "border border-sky-500/40 bg-sky-500/15 text-sky-300"
            }`}
          >
            {currentQuestion.type}
          </span>
          <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-medium text-slate-300">
            {currentQuestion.topic}
          </span>
          <span className="rounded-full border border-slate-800 bg-slate-950/60 px-2.5 py-0.5 text-xs text-slate-400">
            {isCoding ? "10 min limit" : "2 min limit"}
          </span>
          {showAdaptedBadge && (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300">
              Difficulty adapted {difficultyChange === "up" ? "↑" : "↓"}
            </span>
          )}
        </div>

        <h1 className="text-lg font-semibold leading-relaxed text-white sm:text-xl">
          {currentQuestion.text}
        </h1>

        {isCoding ? (
          <div className="mt-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="code-language"
                className="text-sm font-medium text-slate-300"
              >
                Code Editor
              </label>
              <select
                id="code-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={submitting}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-700">
              <Editor
                height="360px"
                language={language}
                theme="vs-dark"
                value={answerText}
                onChange={(value) => setAnswerText(value ?? "")}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  lineNumbers: "on",
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  wordWrap: "on",
                  readOnly: submitting,
                  padding: { top: 12, bottom: 12 },
                }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Your code is automatically submitted when the 10-minute timer hits 00:00.
            </p>
          </div>
        ) : (
          <div className="mt-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="answer" className="block text-sm font-medium text-slate-300">
                Your Answer
              </label>

              {speechSupported ? (
                <div className="flex items-center gap-3">
                  {isListening && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
                      <span className="h-2 w-2 animate-ping rounded-full bg-rose-500" />
                      Listening...
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={toggleListening}
                    disabled={submitting}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isListening
                        ? "border-rose-500/50 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                        : "border-slate-700 bg-slate-950/70 text-slate-200 hover:border-indigo-500/60 hover:text-indigo-300"
                    }`}
                  >
                    <svg
                      className="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      <line x1="12" x2="12" y1="19" y2="22" />
                    </svg>
                    {isListening ? "Stop Recording" : "Speak Answer"}
                  </button>
                </div>
              ) : (
                <span className="text-xs text-amber-400">
                  Voice input isn&apos;t supported in this browser (try Chrome or Edge).
                </span>
              )}
            </div>

            {speechError && (
              <div className="mb-3">
                <Alert
                  type="info"
                  message={speechError}
                  onClose={clearSpeechError}
                />
              </div>
            )}

            <textarea
              id="answer"
              rows={8}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              disabled={submitting}
              placeholder="Type your answer or click Speak Answer to dictate..."
              className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60"
            />
            <p className="mt-2 text-xs text-slate-500">
              Your answer is automatically submitted when the 2-minute timer hits 00:00.
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="min-h-5">
            {submitting && (
              <div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
                <span>
                  {isLastQuestion
                    ? isCoding
                      ? "Reviewing code and generating report..."
                      : "Evaluating answer and generating report..."
                    : isCoding
                      ? "Reviewing your code..."
                      : "Evaluating your answer..."}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={submitAnswerAndProceed}
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? isLastQuestion
                ? "Evaluating & Finishing..."
                : "Evaluating..."
              : isLastQuestion
                ? "Submit Interview"
                : "Next Question"}
          </button>
        </div>
      </div>
    </main>
  );
};

export default InterviewSession;
