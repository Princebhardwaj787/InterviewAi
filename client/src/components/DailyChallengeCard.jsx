import { useCallback, useEffect, useState } from "react";
import api from "../services/api.js";
import Alert from "./Alert.jsx";
import { useGamification } from "../context/GamificationContext.jsx";

const formatDate = (dateKey) => {
  if (!dateKey) return "";
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(
    undefined,
    { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }
  );
};

const ScoreBar = ({ label, value = 0 }) => {
  const safeVal = Math.min(10, Math.max(0, Number(value) || 0));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300">{label}</span>
        <span className="font-semibold text-indigo-300">
          {safeVal.toFixed(1)} / 10
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-indigo-500 transition-all duration-500"
          style={{ width: `${safeVal * 10}%` }}
        />
      </div>
    </div>
  );
};

const DailyChallengeCard = () => {
  const { celebrate } = useGamification();
  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const loadChallenge = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/daily-challenge");
      const data = response.data?.data ?? null;
      setChallenge(data);
      setAnswerText(data?.attempt?.answerText || "");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not load today's daily challenge."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChallenge();
  }, [loadChallenge]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = answerText.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await api.post(
        "/daily-challenge/submit",
        { answerText: trimmed },
        { timeout: 45000 }
      );
      const { attempt, reward } = response.data?.data ?? {};
      setChallenge((prev) => (prev ? { ...prev, attempt } : prev));
      celebrate(reward);
    } catch (err) {
      setSubmitError(
        err.response?.data?.message ||
          "Could not submit your answer. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
        role="status"
        aria-label="Loading daily challenge"
      >
        <div className="h-4 w-40 animate-pulse rounded bg-slate-800" />
        <div className="mt-4 h-5 w-3/4 animate-pulse rounded bg-slate-800" />
        <div className="mt-3 h-20 w-full animate-pulse rounded-xl bg-slate-800/70" />
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-500/10 via-slate-900/70 to-slate-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg" aria-hidden="true">
            🎲
          </span>
          <h2 className="text-base font-semibold text-white">Daily Challenge</h2>
        </div>
        {challenge && (
          <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-xs font-medium text-violet-300">
            {formatDate(challenge.dateKey)} &bull; +{challenge.bonusXp} XP
          </span>
        )}
      </div>

      {error ? (
        <div className="mt-4">
          <Alert type="error" message={error} />
          <button
            type="button"
            onClick={loadChallenge}
            className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
          >
            Retry
          </button>
        </div>
      ) : !challenge?.question ? (
        <p className="mt-4 text-sm text-slate-400">
          No daily challenge is available right now.
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-300">
              {challenge.question.role}
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-300">
              {challenge.question.difficulty}
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-medium text-slate-300">
              {challenge.question.topic}
            </span>
          </div>

          <p className="mt-3 text-base font-medium leading-relaxed text-white">
            {challenge.question.text}
          </p>

          {challenge.attempt ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Your answer
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                  {challenge.attempt.answerText}
                </p>
              </div>

              {challenge.attempt.evaluation && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <ScoreBar
                      label="Score"
                      value={challenge.attempt.evaluation.score}
                    />
                    <ScoreBar
                      label="Clarity"
                      value={challenge.attempt.evaluation.clarity}
                    />
                    <ScoreBar
                      label="Technical Depth"
                      value={challenge.attempt.evaluation.technicalDepth}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                        Strengths
                      </h3>
                      <ul className="mt-2 space-y-1 text-xs text-slate-300">
                        {(Array.isArray(challenge.attempt.evaluation.strengths) ? challenge.attempt.evaluation.strengths : []).map(
                          (point, idx) => (
                            <li key={idx}>{point}</li>
                          )
                        )}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                        Improvements
                      </h3>
                      <ul className="mt-2 space-y-1 text-xs text-slate-300">
                        {(Array.isArray(challenge.attempt.evaluation.improvements) ? challenge.attempt.evaluation.improvements : []).map(
                          (point, idx) => (
                            <li key={idx}>{point}</li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>

                  {challenge.attempt.evaluation.idealAnswer && (
                    <details className="rounded-xl border border-slate-800 bg-slate-950/50">
                      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-indigo-300">
                        Ideal Answer
                      </summary>
                      <p className="border-t border-slate-800 px-4 py-3 text-sm leading-relaxed text-slate-300">
                        {challenge.attempt.evaluation.idealAnswer}
                      </p>
                    </details>
                  )}
                </div>
              )}

              <p className="text-xs text-slate-500">
                You completed today&apos;s challenge. Come back tomorrow for a
                new question.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              <label
                htmlFor="daily-challenge-answer"
                className="block text-xs font-medium uppercase tracking-wider text-slate-400"
              >
                Your answer
              </label>
              <textarea
                id="daily-challenge-answer"
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                rows={4}
                maxLength={5000}
                placeholder="Type your answer here..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
              />
              {submitError && <Alert type="error" message={submitError} />}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  {answerText.trim().length} / 5000 characters
                </span>
                <button
                  type="submit"
                  disabled={submitting || !answerText.trim()}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? "Evaluating..." : `Submit for +${challenge.bonusXp} XP`}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
};

export { DailyChallengeCard };
export default DailyChallengeCard;
