import { useState } from "react";
import api from "../services/api.js";
import Alert from "./Alert.jsx";

const CRITERIA = [
  { key: "communication", label: "Communication" },
  { key: "technical", label: "Technical" },
  { key: "confidence", label: "Confidence" },
];

const RatingRow = ({ label, value, onChange }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-sm font-medium text-slate-300">{label}</span>
    <div className="flex gap-1.5" role="group" aria-label={`${label} rating`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-pressed={value === n}
          aria-label={`${label} ${n} of 5`}
          className={`h-8 w-8 rounded-lg border text-sm font-semibold transition ${
            value === n
              ? "border-indigo-500 bg-indigo-600 text-white"
              : "border-slate-700 bg-slate-950/60 text-slate-400 hover:border-slate-500 hover:text-slate-200"
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  </div>
);

const ReadOnlyFeedback = ({ title, feedback }) => (
  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
      {title}
    </p>
    <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-300">
      {CRITERIA.map((criterion) => (
        <span key={criterion.key}>
          {criterion.label}:{" "}
          <strong className="text-indigo-300">
            {feedback.ratings?.[criterion.key]} / 5
          </strong>
        </span>
      ))}
    </div>
    {feedback.comments && (
      <p className="mt-2 text-sm text-slate-400">
        &ldquo;{feedback.comments}&rdquo;
      </p>
    )}
  </div>
);

const PeerFeedbackForm = ({ session, userId, onSessionUpdate }) => {
  const feedbackList = session.feedback || [];
  const myFeedback = feedbackList.find((item) => item.from === userId);
  const receivedFeedback = feedbackList.find((item) => item.to === userId);
  const partner = session.isHost ? session.guest : session.host;

  const [ratings, setRatings] = useState({
    communication: 0,
    technical: 0,
    confidence: 0,
  });
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const setRating = (key, value) =>
    setRatings((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();

    const incomplete = CRITERIA.some((criterion) => ratings[criterion.key] < 1);
    if (incomplete) {
      setError("Choose a rating from 1 to 5 for each skill.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await api.post(
        `/peer/sessions/${session._id}/feedback`,
        { ratings, comments: comments.trim() }
      );
      onSessionUpdate(response.data?.data?.session ?? null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not submit your feedback."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <h2 className="text-lg font-semibold text-white">
        Feedback for {partner?.name || "your partner"}
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        Rate the other participant. Your feedback helps them improve and
        unlocks the summary for both of you.
      </p>

      {myFeedback ? (
        <div className="mt-4 space-y-3">
          <ReadOnlyFeedback
            title={`Your feedback to ${partner?.name || "your partner"}`}
            feedback={myFeedback}
          />
          {receivedFeedback ? (
            <ReadOnlyFeedback
              title={`Feedback from ${partner?.name || "your partner"}`}
              feedback={receivedFeedback}
            />
          ) : (
            <p className="text-sm text-slate-500">
              Your partner has not submitted feedback yet.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-3">
            {CRITERIA.map((criterion) => (
              <RatingRow
                key={criterion.key}
                label={criterion.label}
                value={ratings[criterion.key]}
                onChange={(value) => setRating(criterion.key, value)}
              />
            ))}
          </div>

          <div>
            <label
              htmlFor="peer-feedback-comments"
              className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-400"
            >
              Comments (optional)
            </label>
            <textarea
              id="peer-feedback-comments"
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="What went well? What could be better?"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          {error && <Alert type="error" message={error} />}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit feedback"}
          </button>
        </form>
      )}
    </section>
  );
};

export { PeerFeedbackForm };
export default PeerFeedbackForm;
