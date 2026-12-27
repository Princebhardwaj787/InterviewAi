import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { Alert } from "../components/Alert.jsx";
import { DashboardSkeleton } from "../components/Skeleton.jsx";
import ScoreTrendChart from "../components/ScoreTrendChart.jsx";
import TopicPerformanceChart from "../components/TopicPerformanceChart.jsx";
import DailyChallengeCard from "../components/DailyChallengeCard.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Stagger } from "../components/ui/Stagger.jsx";
import { SectionReveal } from "../animation/SectionReveal.jsx";
import { MOTION_LEVEL } from "../animation/motion-config.js";

const StatCard = ({ label, value, suffix = "", accent = "text-white" }) => (
  <Card className="text-left">
    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
      {label}
    </p>
    <div className="mt-3 flex items-baseline gap-1">
      <span className={`text-3xl font-bold tracking-tight ${accent}`}>
        {value}
      </span>
      {suffix && <span className="text-sm text-slate-500">{suffix}</span>}
    </div>
  </Card>
);

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/dashboard/stats");
      setStats(response.data?.data ?? null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not load dashboard analytics. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !stats) {
    return (
      <main className="page-container">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="page-title">Dashboard</h1>
            <p className="page-subtitle">
              Track your mock interview performance and focus areas.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            asChild
          >
            <Link to="/interviews/new">Start new interview</Link>
          </Button>
        </div>

        <Alert type="error" message={error || "Dashboard data is unavailable."} />
        <Button variant="primary" size="md" onClick={fetchStats}>
          Retry
        </Button>
      </main>
    );
  }

  const hasAnyInterview =
    stats.totalInterviews > 0 || stats.recentInterviews.length > 0;

  return (
    <main className="page-container">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="page-title">
            Welcome back, {user?.name}
          </h1>
          <p className="page-subtitle">
            Track your mock interview performance and focus areas.
          </p>
        </div>
        <Button variant="primary" size="md" asChild>
          <Link to="/interviews/new">Start new interview</Link>
        </Button>
      </div>

      <div className="mb-6">
        <DailyChallengeCard />
      </div>

      {!hasAnyInterview ? (
        <Card>
          <div className="flex flex-col items-center justify-center text-center py-12">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20V10" />
                <path d="M18 20V4" />
                <path d="M6 20v-4" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-white">
              No interviews yet
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-slate-400">
              Take your first AI-evaluated mock interview to unlock score
              trends, topic breakdowns, and personalized feedback.
            </p>
            <Button
              variant="primary"
              size="md"
              className="mt-6"
              asChild
            >
              <Link to="/interviews/new">Start new interview</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
            <Stagger level={MOTION_LEVEL.STANDARD} spacing={0.06}>
              <StatCard
                label="Total Interviews"
                value={stats.totalInterviews}
                accent="text-white"
              />
              <StatCard
                label="Average Score"
                value={Number(stats.averageScore).toFixed(1)}
                suffix="/ 10"
                accent="text-indigo-400"
              />
              <StatCard
                label="Best Score"
                value={Number(stats.bestScore).toFixed(1)}
                suffix="/ 10"
                accent="text-emerald-400"
              />
              <StatCard
                label="Level"
                value={stats.gamification?.level ?? 1}
                accent="text-violet-400"
              />
            </Stagger>
          </section>

          <SectionReveal variant="fade" level={MOTION_LEVEL.STANDARD} once>
            <section className="grid gap-6 lg:grid-cols-2">
              <ScoreTrendChart data={stats.scoreTrend} />
              <TopicPerformanceChart data={stats.topicPerformance} />
            </section>
          </SectionReveal>

          <section className="card">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Recent Interviews
              </h2>
              <span className="text-xs text-slate-500">Last 5 sessions</span>
            </div>

            <div className="table-container">
              <table className="table">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-slate-300">Role</th>
                    <th className="text-slate-300">Difficulty</th>
                    <th className="text-slate-300">Status</th>
                    <th className="text-slate-300">Score</th>
                    <th className="text-slate-300">Date</th>
                    <th className="text-right text-slate-300">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {stats.recentInterviews.map((item) => {
                    const completed = item.status === "completed";
                    return (
                      <tr key={item._id} className="text-slate-200 hover:bg-slate-900/30 transition-colors">
                        <td className="font-medium capitalize">
                          {item.role}
                        </td>
                        <td className="capitalize">{item.difficulty}</td>
                        <td>
                          <Badge
                            variant={
                              completed ? "success" : "warning"
                            }
                          >
                            {completed ? "Completed" : "In Progress"}
                          </Badge>
                        </td>
                        <td className="font-semibold text-slate-100">
                          {typeof item.overallScore === "number"
                            ? `${item.overallScore.toFixed(1)} / 10`
                            : "—"}
                        </td>
                        <td className="text-slate-400">
                          {new Date(
                            item.completedAt || item.createdAt
                          ).toLocaleDateString()}
                        </td>
                        <td className="text-right">
                          <Link
                            to={
                              completed
                                ? `/interviews/${item._id}/results`
                                : `/interviews/${item._id}`
                            }
                            className="font-medium text-indigo-400 transition hover:text-indigo-300"
                          >
                            {completed ? "View Report" : "Resume"}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </main>
  );
};

export default Dashboard;
