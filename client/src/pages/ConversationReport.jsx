import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import api from "../services/api.js";
import { Alert } from "../components/Alert.jsx";
import { useGamification } from "../context/GamificationContext.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Stagger } from "../components/ui/Stagger.jsx";
import { AnimatedNumber } from "../components/AnimatedNumber.jsx";
import { ScoreRing } from "../components/ScoreRing.jsx";
import { MOTION_LEVEL } from "../animation/motion-config.js";
import { useReduceMotion } from "../animation/useReduceMotion.js";
import { motion } from "framer-motion";

const getScoreTone = (score) => {
  if (score >= 7.5) {
    return { text: "text-emerald-400", bar: "bg-emerald-500" };
  }
  if (score >= 5) {
    return { text: "text-amber-400", bar: "bg-amber-500" };
  }
  return { text: "text-rose-400", bar: "bg-rose-500" };
};

const getRecommendationTone = (recommendation = "") => {
  if (recommendation.includes("Strong Hire")) {
    return "border-emerald-500/40 bg-emerald-500/10 text-emerald-300";
  }
  if (recommendation === "Hire") {
    return "border-sky-500/40 bg-sky-500/10 text-sky-300";
  }
  if (recommendation.includes("Lean")) {
    return "border-amber-500/40 bg-amber-500/10 text-amber-300";
  }
  return "border-rose-500/40 bg-rose-500/10 text-rose-300";
};

const ScoreCard = ({ label, score }) => {
  const safeScore = Math.min(10, Math.max(0, Number(score) || 0));
  const tone = getScoreTone(safeScore);

  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-1">
        <span className={`text-3xl font-bold ${tone.text}`}>
          {safeScore.toFixed(1)}
        </span>
        <span className="text-sm text-slate-500">/ 10</span>
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full ${tone.bar}`}
          style={{ width: `${safeScore * 10}%` }}
        />
      </div>
    </Card>
  );
};

const ConversationReport = () => {
  const { id } = useParams();
  const location = useLocation();
  const { celebrate } = useGamification();
  const initialReport = location.state?.report || null;

  const [report, setReport] = useState(initialReport);
  const [loading, setLoading] = useState(!initialReport);
  const [error, setError] = useState("");
  const rm = useReduceMotion().reduced;

  // Session memory: remember if user skipped the reveal for this report
  const skipKey = `interviewai_results_skipped_convo_${id}`;
  const [hasAnimated, setHasAnimated] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(skipKey) === "1";
    } catch {
      return false;
    }
  });
  const [skipAnimation, setSkipAnimation] = useState(false);

  const scoreRevealDone = hasAnimated || skipAnimation || rm;

  const handleSkip = () => {
    setSkipAnimation(true);
    setHasAnimated(true);
    try {
      localStorage.setItem(skipKey, "1");
    } catch {
      // ignore
    }
  };

  const overallScore = Number(report?.overallScore ?? 0);
  const communicationScore = Number(report?.communicationScore ?? 0);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.post(
        `/conversations/${id}/end`,
        {},
        { timeout: 45000 }
      );
      setReport(response.data?.data?.report ?? null);
      celebrate(response.data?.data?.gamification);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load the interview report."
      );
    } finally {
      setLoading(false);
    }
  }, [id, celebrate]);

  useEffect(() => {
    if (!initialReport) {
      fetchReport();
    }
  }, [fetchReport, initialReport]);

  if (loading) {
    return (
      <main className="page-container max-w-page-md" role="status" aria-label="Generating interview report">
        <Card className="p-8 sm:p-12 text-center">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          <p className="mt-3 text-sm font-medium text-indigo-300">
            Generating your interview report...
          </p>
        </Card>
      </main>
    );
  }

  if (error || !report) {
    return (
      <main className="page-container max-w-page-md">
        <Alert type="error" message={error || "Report not found."} />
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="primary" size="md" onClick={fetchReport}>
            Retry
          </Button>
          <Button variant="outline" size="md" asChild>
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="page-container">
      <section className="mb-6 card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              Live Interview Report
            </span>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Your Interview Summary
              </h1>
              <Badge variant="default">
                {report.hiringRecommendation || "No Hire"}
              </Badge>
            </div>
            {report.summary && (
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                {report.summary}
              </p>
            )}
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={scoreRevealDone ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
            transition={{ duration: rm ? 0.01 : 0.5 }}
            className="flex flex-col items-center justify-center gap-2"
          >
            <div className="flex gap-4 sm:gap-6">
              <div className="flex flex-col items-center">
                <ScoreRing score={overallScore} size={64} stroke={6} color="#818cf8" />
                <span className="mt-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                  Overall Score
                </span>
              </div>
              <div className="flex flex-col items-center">
                <ScoreRing score={communicationScore} size={64} stroke={6} color="#a78bfa" />
                <span className="mt-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                  Communication Score
                </span>
              </div>
            </div>
          </motion.div>

          {!scoreRevealDone && !rm && (
            <button
              type="button"
              onClick={handleSkip}
              className="mt-4 text-xs text-slate-400 hover:text-slate-200 underline decoration-slate-700/30 hover:decoration-slate-400 transition sm:mt-0 sm:ml-4"
            >
              Skip Animation
            </button>
          )}
        </div>
      </section>

      <Stagger level={MOTION_LEVEL.STANDARD} spacing={0.08} once={!scoreRevealDone}>
        <section className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Strengths
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              {(Array.isArray(report.strengths) ? report.strengths : []).length > 0 ? (
                (Array.isArray(report.strengths) ? report.strengths : []).map((point, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="text-emerald-400">+</span>
                    <span>{point}</span>
                  </li>
                ))
              ) : (
                <li className="italic text-slate-500">No strengths listed.</li>
              )}
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              Improvements
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              {(Array.isArray(report.improvements) ? report.improvements : []).length > 0 ? (
                (Array.isArray(report.improvements) ? report.improvements : []).map((point, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="text-amber-400">&bull;</span>
                    <span>{point}</span>
                  </li>
                ))
              ) : (
                <li className="italic text-slate-500">No improvements listed.</li>
              )}
            </ul>
          </div>
        </section>
      </Stagger>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button variant="primary" size="md" asChild>
          <Link to="/live-interview">Start New Live Interview</Link>
        </Button>
        <Button variant="outline" size="md" asChild>
          <Link to="/dashboard">Back to Dashboard</Link>
        </Button>
      </div>
    </main>
  );
};

export default ConversationReport;
