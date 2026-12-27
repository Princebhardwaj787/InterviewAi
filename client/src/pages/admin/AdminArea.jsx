import { useEffect, useState } from "react";
import api from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { Alert } from "../../components/Alert.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Badge } from "../../components/ui/Badge.jsx";

const AdminArea = () => {
  const { user } = useAuth();
  const [adminStats, setAdminStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAdminStats = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/api/admin/stats");
      setAdminStats(response.data?.data ?? null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load admin stats."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminStats();
  }, []);

  if (loading) {
    return (
      <main className="page-container max-w-page-lg" role="status">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          Loading admin stats...
        </div>
      </main>
    );
  }

  if (error || !adminStats) {
    return (
      <main className="page-container max-w-page-md">
        <Alert type="error" message={error || "Admin data unavailable."} />
      </main>
    );
  }

  return (
    <main className="page-container">
      <div className="mb-6">
        <h1 className="page-title">Admin Dashboard</h1>
        <p className="page-subtitle">
          Platform overview and management
        </p>
      </div>

      {adminStats && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Total Users
            </p>
            <p className="text-3xl font-bold text-white">
              {adminStats.users.total}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Active Users
            </p>
            <p className="text-3xl font-bold text-indigo-400">
              {adminStats.users.active}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Total Questions
            </p>
            <p className="text-3xl font-bold text-emerald-400">
              {adminStats.questions.total}
            </p>
          </Card>
          <Card>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Completed Interviews
            </p>
            <p className="text-3xl font-bold text-violet-400">
              {adminStats.interviews.completed}
            </p>
          </Card>
        </section>
      )}

      <section className="mt-8 card">
        <h2 className="text-lg font-semibold text-white mb-4">
          Quick Actions
        </h2>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <Button variant="outline" size="md">
            Manage Users
          </Button>
          <Button variant="outline" size="md">
            Manage Questions
          </Button>
          <Button variant="outline" size="md">
            View Reports
          </Button>
          <Button variant="outline" size="md">
            System Health
          </Button>
        </div>
      </section>
    </main>
  );
};

export default AdminArea;
