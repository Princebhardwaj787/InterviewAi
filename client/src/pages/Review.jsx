import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import { Alert } from "../components/Alert.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Badge } from "../components/ui/Badge.jsx";

const GRADE_BUTTONS = [
  {
    grade: "again",
    label: "Again",
    hint: "1 day",
    variant: "error",
  },
  {
    grade: "hard",
    label: "Hard",
    hint: "Shorter step",
    variant: "warning",
  },
  {
    grade: "good",
    label: "Good",
    hint: "Next step",
    variant: "success",
  },
  {
    grade: "easy",
    label: "Easy",
    hint: "Skip ahead",
    variant: "info",
  },
];

const Review = () => {
  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [grading, setGrading] = useState(false);
  const [message, setMessage] = useState("");
  const [initialDueCount, setInitialDueCount] = useState(0);

  const loadDue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/review/due");
      const data = response.data?.data ?? {};
      setItems(data.items || []);
      setTotalCount(data.totalCount || 0);
      setInitialDueCount(data.dueCount || 0);
      setRevealed(false);
      setMessage("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load your review queue."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDue();
  }, [loadDue]);

  const handleGrade = async (grade) => {
    const current = items[0];
    if (!current || grading) return;
    setGrading(true);
    setError("");
    try {
      const response = await api.post(`/review/${current._id}/grade`, {
        grade,
      });
      const interval = response.data?.data?.item?.interval ?? 1;
      setItems((prev) => prev.filter((item) => item._id !== current._id));
      setRevealed(false);
      setMessage(
        `Saved. Next review in ${interval} day${interval === 1 ? "" : "s"}.`
      );
    } catch (err) {
      setError(err.response?.data?.message || "Could not save your grade.");
    } finally {
      setGrading(false);
    }
  };

  if (loading) {
    return (
      <main className="page-container max-w-page-lg" role="status">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          Loading review queue...
        </div>
      </main>
    );
  }

  const current = items[0];
  const doneCount = initialDueCount - items.length;

  return (
    <main className="page-container">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="page-title">Review Queue</h1>
          <p className="page-subtitle">
            Questions you scored below 6 are repeated on a spaced schedule.
          </p>
        </div>
        <Button variant="outline" size="md" asChild>
          <Link to="/dashboard">Back to Dashboard</Link>
        </Button>
      </div>

      {error && (
        <div className="mb-5">
          <Alert type="error" message={error} onClose={() => setError("")} />
        </div>
      )}

      {current ? (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Card {doneCount + 1} of {initialDueCount} &bull;{" "}
              {items.length} due now
            </span>
            <span>Total in queue: {totalCount}</span>
          </div>

          {message && (
            <div className="mb-4">
              <Alert type="success" message={message} />
            </div>
          )}

          <Card>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">
                {current.topic}
              </Badge>
              {typeof current.lastScore === "number" && (
                <Badge variant="warning">
                  Last score: {current.lastScore.toFixed(1)} / 10
                </Badge>
              )}
            </div>

            <h2 className="mt-4 text-lg font-semibold leading-relaxed text-white sm:text-xl">
              {current.questionText}
            </h2>

            {!revealed ? (
              <Button
                variant="primary"
                size="md"
                className="mt-6"
                onClick={() => setRevealed(true)}
              >
                Show Key Points
              </Button>
            ) : (
              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Key points for a strong answer
                </p>
                {current.idealPoints?.length > 0 ? (
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                    {current.idealPoints.map((point, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="text-indigo-400">&bull;</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm italic text-slate-500">
                    No key points saved for this question. Explain your answer
                    in your own words.
                  </p>
                )}

                <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  How well did you recall it?
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {GRADE_BUTTONS.map((option) => (
                    <Button
                      key={option.grade}
                      type="button"
                      variant={option.variant}
                      size="md"
                      disabled={grading}
                      onClick={() => handleGrade(option.grade)}
                      className="flex flex-col items-center gap-1 px-4 py-3"
                    >
                      <span className="block">{option.label}</span>
                      <span className="mt-0.5 block text-[10px] font-normal opacity-80">
                        {option.hint}
                      </span>
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </>
      ) : (
        <Card className="text-center py-12">
          {message && (
            <div className="mb-4 text-left">
              <Alert type="success" message={message} />
            </div>
          )}
          <h2 className="text-xl font-semibold text-white">
            {initialDueCount > 0
              ? "All cards reviewed"
              : "No reviews due right now"}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            {initialDueCount > 0
              ? "Good work. Come back when the next cards are due."
              : totalCount > 0
                ? "Your next cards are scheduled for later. Check again soon."
                : "Score below 6 on an interview question to add it here."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button variant="primary" size="md" onClick={loadDue}>
              Check Again
            </Button>
            <Button variant="outline" size="md" asChild>
              <Link to="/interviews/new">Start Interview</Link>
            </Button>
          </div>
        </Card>
      )}
    </main>
  );
};

export default Review;
