import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import { Alert } from "../components/Alert.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Input } from "../components/ui/Input.jsx";

const ProgressRing = ({ progress = 0 }) => {
  const safe = Math.min(100, Math.max(0, Number(progress) || 0));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;

  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg className="h-36 w-36 -rotate-90" viewBox="0 0 120 120">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          className="text-slate-800"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="text-indigo-500 transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-white">{safe}%</span>
        <span className="text-[10px] uppercase tracking-wider text-slate-400">
          Complete
        </span>
      </div>
    </div>
  );
};

const Roadmap = () => {
  const [roadmap, setRoadmap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [targetRole, setTargetRole] = useState("frontend developer");
  const [weeks, setWeeks] = useState(4);
  const [generating, setGenerating] = useState(false);

  const loadRoadmap = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/roadmap");
      const loaded = response.data?.data?.roadmap ?? null;
      setRoadmap(loaded);
      if (loaded?.targetRole) setTargetRole(loaded.targetRole);
      if (loaded?.weeks) setWeeks(loaded.weeks);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load your roadmap.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoadmap();
  }, [loadRoadmap]);

  const handleGenerate = async (event) => {
    event.preventDefault();
    setGenerating(true);
    setError("");
    try {
      const response = await api.post("/roadmap", {
        targetRole: targetRole.trim(),
        weeks: Number(weeks),
      });
      setRoadmap(response.data?.data?.roadmap ?? null);
      setShowForm(false);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not generate your roadmap."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTask = async (task) => {
    setError("");
    try {
      const response = await api.patch(`/roadmap/tasks/${task._id}`, {
        completed: !task.completed,
      });
      setRoadmap(response.data?.data?.roadmap ?? null);
    } catch (err) {
      setError(err.response?.data?.message || "Could not update the task.");
    }
  };

  if (loading) {
    return (
      <main className="page-container max-w-page-lg" role="status">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          Loading roadmap...
        </div>
      </main>
    );
  }

  const visibleForm = showForm || !roadmap;

  return (
    <main className="page-container">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="page-title">Study Roadmap</h1>
          <p className="page-subtitle">
            A weekly plan built from your weak topics.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="md" asChild>
            <Link to="/review">Review Queue</Link>
          </Button>
          <Button variant="outline" size="md" asChild>
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </div>

      {error && (
        <div className="mb-5">
          <Alert type="error" message={error} onClose={() => setError("")} />
        </div>
      )}

      {visibleForm && (
        <Card className="mb-6 p-6">
          <h2 className="text-lg font-semibold text-white">
            {roadmap ? "Generate a new roadmap" : "Create your roadmap"}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Enter your target role and the number of weeks. A new roadmap
            replaces the old one.
          </p>
          <form onSubmit={handleGenerate} className="mt-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
              <div>
                <label
                  htmlFor="roadmap-role"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                >
                  Target role
                </label>
                <Input
                  id="roadmap-role"
                  type="text"
                  value={targetRole}
                  onChange={(event) => setTargetRole(event.target.value)}
                  maxLength={80}
                  minLength={2}
                  required
                  placeholder="e.g. frontend developer"
                />
              </div>
              <div>
                <label
                  htmlFor="roadmap-weeks"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                >
                  Weeks
                </label>
                <select
                  id="roadmap-weeks"
                  value={weeks}
                  onChange={(event) => setWeeks(Number(event.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((count) => (
                    <option key={count} value={count}>
                      {count}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={generating}
              >
                {generating ? "Generating..." : "Generate Roadmap"}
              </Button>
              {roadmap && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={generating}
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </Card>
      )}

      {roadmap && !showForm && (
        <>
          <Card className="mb-6 p-6 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:flex-row sm:items-center">
              <ProgressRing progress={roadmap.progress} />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold capitalize text-white">
                  {roadmap.targetRole}
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {roadmap.weeks} week{roadmap.weeks === 1 ? "" : "s"} &bull;{" "}
                  {roadmap.completedTasks} of {roadmap.totalTasks} tasks done
                </p>
                {roadmap.weakTopics?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Focus:
                    </span>
                    {roadmap.weakTopics.map((topic) => (
                      <span
                        key={topic}
                        className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}
                <Button
                  variant="outline"
                  size="md"
                  className="mt-4"
                  onClick={() => setShowForm(true)}
                >
                  Generate New Roadmap
                </Button>
              </div>
            </div>
          </Card>

          <div className="space-y-5">
            {roadmap.weeklyPlan.map((week) => (
              <Card key={week.week} className="text-left p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" className="text-[10px]">
                    Week {week.week}
                  </Badge>
                  <h3 className="text-base font-semibold text-white">
                    {week.theme}
                  </h3>
                </div>

                {week.topics?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {week.topics.map((topic) => (
                      <span
                        key={topic}
                        className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-medium text-slate-300"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}

                {week.goals?.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Goals
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                      {week.goals.map((goal, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-indigo-400">&bull;</span>
                          <span>{goal}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {week.tasks?.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Tasks
                    </h4>
                    <ul className="mt-2 space-y-2">
                      {week.tasks.map((task) => (
                        <li key={task._id}>
                          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                            <input
                              type="checkbox"
                              checked={task.completed}
                              onChange={() => handleToggleTask(task)}
                              className="mt-0.5 h-4 w-4 accent-indigo-500"
                            />
                            <span
                              className={
                                task.completed
                                  ? "text-slate-500 line-through"
                                  : "text-slate-200"
                              }
                            >
                              {task.text}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {week.resources?.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Resources
                    </h4>
                    <ul className="mt-2 space-y-1.5">
                      {week.resources.map((resource, idx) => (
                        <li key={idx} className="text-sm">
                          <a
                            href={resource.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-indigo-300 underline decoration-indigo-500/40 underline-offset-2 transition hover:text-indigo-200"
                          >
                            {resource.title}
                          </a>
                          <span className="ml-2 text-xs text-slate-500">
                            {resource.type}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </main>
  );
};

export default Roadmap;
