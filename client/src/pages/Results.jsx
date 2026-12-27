import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link, useParams } from "react-router-dom";
import api from "../services/api.js";
import { Alert } from "../components/Alert.jsx";
import { ResultsSkeleton } from "../components/Skeleton.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Stagger } from "../components/ui/Stagger.jsx";
import { AnimatedNumber } from "../components/AnimatedNumber.jsx";
import { ScoreRing } from "../components/ScoreRing.jsx";
import { MOTION_LEVEL } from "../animation/motion-config.js";
import { useReduceMotion } from "../animation/useReduceMotion.js";

const getScoreTone = (score) => {
  if (score >= 7.5) {
    return {
      text: "text-emerald-400",
      bar: "bg-emerald-500",
      ring: "border-emerald-500/40 bg-emerald-500/10",
    };
  }
  if (score >= 5) {
    return {
      text: "text-amber-400",
      bar: "bg-amber-500",
      ring: "border-amber-500/40 bg-amber-500/10",
    };
  }
  return {
    text: "text-rose-400",
    bar: "bg-rose-500",
    ring: "border-rose-500/40 bg-rose-500/10",
  };
};

const ScoreBar = ({ label, value = 0 }) => {
  const safeVal = Math.min(10, Math.max(0, Number(value) || 0));
  const tone = getScoreTone(safeVal);

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300">{label}</span>
        <span className={`font-semibold ${tone.text}`}>
          {safeVal.toFixed(1)} / 10
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
          style={{ width: `${safeVal * 10}%` }}
        />
      </div>
    </div>
  );
};

const QuestionResultCard = ({ item, index }) => {
  const [showIdeal, setShowIdeal] = useState(false);
  const { question, answer } = item;
  const evaluation = answer?.evaluation;

  return (
    <Card hover className="text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
            Q{index + 1}
          </span>
          <Badge
            variant={
              question.type === "coding" ? "primary" : "info"
            }
          >
            {question.type}
          </Badge>
          <Badge variant="default">
            {question.topic}
          </Badge>
        </div>

        {typeof answer?.timeTaken === "number" && (
          <span className="text-xs text-slate-500">
            Time: {Math.round(answer.timeTaken)}s
          </span>
        )}
      </div>

      <h2 className="mt-4 text-base font-semibold leading-relaxed text-white sm:text-lg">
        {question.text}
      </h2>

      <div className="mt-4">
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
          {question.type === "coding" ? "Your Code" : "Your Answer"}
        </p>
        {question.type === "coding" && answer?.answerText ? (
          <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200 sm:text-sm">
            <code>{answer.answerText}</code>
          </pre>
        ) : (
          <div
            className={`rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm leading-relaxed ${
              answer?.answerText
                ? "whitespace-pre-wrap text-slate-200"
                : "italic text-slate-500"
            }`}
          >
            {answer?.answerText || "No answer submitted."}
          </div>
        )}
      </div>

      {evaluation ? (
        <div className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <ScoreBar label="Score" value={evaluation.score} />
            <ScoreBar label="Clarity" value={evaluation.clarity} />
            <ScoreBar
              label="Technical Depth"
              value={evaluation.technicalDepth}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Strengths
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                {(Array.isArray(evaluation.strengths)
                  ? evaluation.strengths
                  : []
                ).map((point, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="text-emerald-400">+</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Improvements
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                {(Array.isArray(evaluation.improvements)
                  ? evaluation.improvements
                  : []
                ).map((point, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="text-amber-400">&bull;</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/50">
            <button
              type="button"
              onClick={() => setShowIdeal((prev) => !prev)}
              aria-expanded={showIdeal}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-indigo-300 transition hover:bg-slate-900"
            >
              <span>
                {question.type === "coding" ? "Model Solution" : "Ideal Answer"}
              </span>
              <svg
                className={`h-4 w-4 transition-transform ${showIdeal ? "rotate-180" : ""}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {showIdeal &&
              (question.type === "coding" ? (
                <pre className="overflow-x-auto border-t border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-200 sm:text-sm">
                  <code>{evaluation.idealAnswer}</code>
                </pre>
              ) : (
                <div className="border-t border-slate-800 px-4 py-3 text-sm leading-relaxed text-slate-300">
                  {evaluation.idealAnswer}
                </div>
              ))}
          </div>
        </div>
      ) : (
        <p className="mt-5 text-sm italic text-slate-500">
          No evaluation available for this question.
        </p>
      )}
    </Card>
  );
};

const Results = () => {
  const { id } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadReport = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get(`/interviews/${id}/report`);
        if (isMounted) {
          setReport(response.data?.data ?? null);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
              "Could not load the interview report."
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadReport();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setPdfError("");
    try {
      const response = await api.get(`/interviews/${id}/report.pdf`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `interview-report-${id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (_err) {
      setPdfError("Could not download the PDF report. Please try again.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Session memory: remember if user skipped the reveal for this interview
  // so revisiting the report doesn't replay a long reveal.
  const skipKey = `interviewai_results_skipped_${id}`;
  const [hasAnimated, setHasAnimated] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(skipKey) === "1";
    } catch {
      return false;
    }
  });
  const [skipAnimation, setSkipAnimation] = useState(false);
  const rm = useReduceMotion().reduced;

  if (loading) {
    return <ResultsSkeleton />;
  }

  if (error || !report) {
    return (
      <main className="page-container max-w-page-md">
        <Alert type="error" message={error || "Report not found."} />
        <Button variant="primary" size="md" asChild>
          <Link to="/dashboard">Back to Dashboard</Link>
        </Button>
      </main>
    );
  }

  const { interview, items = [] } = report;
  const overallScore = Number(interview.overallScore ?? 0);
  const scoreTone = getScoreTone(overallScore);

  const handleSkip = () => {
    setSkipAnimation(true);
    setHasAnimated(true);
    try {
      localStorage.setItem(skipKey, "1");
    } catch {
      // ignore
    }
  };

  const scoreRevealDone = hasAnimated || skipAnimation || rm;

  return (
    <main className="page-container">
      <section className="mb-8 card p-6 sm:p-8 text-left">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <Badge variant="primary" className="text-xs">
              Interview Report
            </Badge>
            <h1 className="mt-3 text-2xl font-bold capitalize tracking-tight text-white sm:text-3xl">
              {interview.role} &mdash; {interview.difficulty}
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              {interview.totalQuestions} questions &bull;{" "}
              {interview.completedAt
                ? `Completed ${new Date(interview.completedAt).toLocaleString()}`
                : interview.status}
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={scoreRevealDone ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
            transition={{ duration: rm ? 0.01 : 0.5 }}
            className={`flex shrink-0 flex-col items-center justify-center rounded-2xl border px-6 py-4 ${scoreTone.ring}`}
          >
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Overall Score
            </span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className={`text-4xl font-bold ${scoreTone.text}`}>
                <AnimatedNumber target={overallScore} duration={0.8} />
              </span>
              <span className="text-sm font-medium text-slate-400">/ 10</span>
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

        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="primary" size="md" asChild>
            <Link to="/interviews/new">Start New Interview</Link>
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
          >
            {downloadingPdf ? "Preparing PDF..." : "Download PDF"}
          </Button>
          <Button variant="outline" size="md" asChild>
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
        {pdfError && (
          <div className="mt-4">
            <Alert type="error" message={pdfError} onClose={() => setPdfError("")} />
          </div>
        )}
      </section>

      <div className="space-y-5">
        <Stagger level={MOTION_LEVEL.STANDARD} spacing={0.07} once={!scoreRevealDone}>
          {items.map((item, idx) => (
            <QuestionResultCard key={item.question._id} item={item} index={idx} />
          ))}
        </Stagger>
      </div>
    </main>
  );
};

export default Results;
