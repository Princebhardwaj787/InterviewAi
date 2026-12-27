import { useEffect, useState } from "react";
import api from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { Alert } from "../../components/Alert.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Badge } from "../../components/ui/Badge.jsx";

const TpoDashboard = () => {
  const { user } = useAuth();
  const [orgStats, setOrgStats] = useState(null);
  const [orgStudents, setOrgStudents] = useState(null);
  const [orgTopics, setOrgTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrgData = async () => {
    setLoading(true);
    setError("");
    try {
      const [statsRes, studentsRes, topicsRes] = await Promise.all([
        api.get("/api/org/stats"),
        api.get("/api/org/students?page=1&limit=10&sort=score&order=-1"),
        api.get("/api/org/topics"),
      ]);
      setOrgStats(statsRes.data?.data ?? null);
      setOrgStudents(studentsRes.data?.data ?? null);
      setOrgTopics(topicsRes.data?.data?.topics ?? []);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load TPO data.");
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const response = await api.get("/api/org/export.csv", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "org-students.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.response?.data?.message || "Could not export CSV.");
    }
  };

  useEffect(() => {
    loadOrgData();
  }, []);

  if (loading) {
    return (
      <main className="page-container max-w-page-lg" role="status">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          Loading TPO dashboard...
        </div>
      </main>
    );
  }

  if (error || !orgStats || !orgStudents || !orgTopics) {
    return (
      <main className="page-container max-w-page-md">
        <Alert type="error" message={error || "TPO data unavailable."} />
      </main>
    );
  }

  return (
    <main className="page-container">
      <div className="mb-6">
        <h1 className="page-title">TPO Dashboard</h1>
        <p className="page-subtitle">
          College placement cell overview
        </p>
      </div>

      <section className="grid gap-4 mb-8 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Students Count
          </p>
          <p className="text-3xl font-bold text-white">
            {orgStats.studentsCount}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Active This Week
          </p>
          <p className="text-3xl font-bold text-indigo-400">
            {orgStats.activeThisWeek}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Total Interviews
          </p>
          <p className="text-3xl font-bold text-emerald-400">
            {orgStats.totalInterviews}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Average Score
          </p>
          <p className="text-3xl font-bold text-violet-400">
            {Number(orgStats.averageScore).toFixed(1)}/10
          </p>
        </Card>
      </section>

      <section className="mt-8 card">
        <h2 className="text-lg font-semibold text-white mb-4">
          Student Leaderboard
        </h2>
        {orgStudents.students.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No students found. Have students join your organization first.
          </p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="text-slate-300">Rank</th>
                  <th className="text-slate-300">Name</th>
                  <th className="text-slate-300">XP</th>
                  <th className="text-slate-300">Score</th>
                  <th className="text-slate-300">Interviews</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {orgStudents.students.map((student, idx) => (
                  <tr key={student._id} className="text-slate-200 hover:bg-slate-900/30 transition-colors">
                    <td className="font-medium capitalize text-white">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5">{student.name}</td>
                    <td className="py-3.5 font-semibold text-slate-100">
                      {student.xp} XP
                    </td>
                    <td className="py-3.5 font-semibold text-slate-100">
                      {Number(student.averageScore).toFixed(1)}/10
                    </td>
                    <td className="py-3.5 font-semibold text-slate-100">
                      {student.totalInterviews}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {orgStudents.pagination && (
          <div className="mt-4 flex gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={orgStudents.page === 1}
            >
              Previous
            </Button>
            <span className="text-sm text-slate-400">
              Page {orgStudents.page} of {orgStudents.pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={orgStudents.page >= orgStudents.pagination.totalPages}
            >
              Next
            </Button>
          </div>
        )}

        <div className="mt-6 card">
          <h2 className="text-lg font-semibold text-white mb-3">
            Weak Topics Heatmap
          </h2>
          <div className="grid grid-cols-6 gap-2">
            {orgTopics.map((topic, idx) => (
              <div
                key={topic.topic}
                className={`h-10 rounded-lg border border-slate-700 bg-slate-900/50 flex items-center justify-center text-xs font-medium px-3 ${
                  topic.averageScore >= 7
                    ? "text-emerald-400 bg-emerald-500/20"
                    : topic.averageScore >= 5
                      ? "text-indigo-300 bg-indigo-500/20"
                      : "text-rose-400 bg-rose-500/20"
                }`}
                style={{ width: `${topic.averageScore * 10}%` }}
              >
                {topic.topic}
                <span className="ml-2 text-slate-400">
                  {topic.averageScore.toFixed(1)}/10
                </span>
              </div>
            ))}
          </div>
        </div>

        <Button
          variant="primary"
          size="md"
          className="mt-6"
          onClick={handleExportCsv}
        >
          Export CSV
        </Button>
      </section>
    </main>
  );
};

export default TpoDashboard;
