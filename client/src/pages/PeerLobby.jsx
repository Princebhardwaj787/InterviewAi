import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api.js";
import { Alert } from "../components/Alert.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Input } from "../components/ui/Input.jsx";

const ROLES = [
  { id: "frontend", label: "Frontend" },
  { id: "backend", label: "Backend" },
  { id: "fullstack", label: "Fullstack" },
  { id: "dsa", label: "DSA" },
  { id: "hr", label: "HR" },
];

const STATUS_STYLES = {
  open: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  scheduled: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  live: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  completed: "border-slate-600 bg-slate-800 text-slate-300",
};

const formatWhen = (value) => {
  if (!value) return "Now";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Now";
  return date.toLocaleString();
};

const StatusBadge = ({ status }) => (
  <span
    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
      STATUS_STYLES[status] || STATUS_STYLES.open
    }`}
  >
    {status}
  </span>
);

const PeerLobby = () => {
  const navigate = useNavigate();
  const [data, setData] = useState({ openSlots: [], mySessions: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    role: "frontend",
    scheduledAt: "",
    notes: "",
  });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [joiningId, setJoiningId] = useState("");
  const [actionError, setActionError] = useState("");

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/peer/sessions");
      const payload = response.data?.data ?? {};
      setData({
        openSlots: payload.openSlots || [],
        mySessions: payload.mySessions || [],
      });
    } catch (err) {
      setError(err.response?.data?.message || "Could not load sessions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setCreating(true);

    try {
      const payload = {
        role: form.role,
        scheduledAt: form.scheduledAt || undefined,
        notes: form.notes.trim() || undefined,
      };
      const response = await api.post("/peer/sessions", payload);
      const session = response.data?.data?.session;
      if (!session) throw new Error("No session returned");

      if (session.isHost) {
        navigate(`/peer/room/${session._id}`, { replace: true });
      } else {
        setJoiningId(session._id);
      }
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Could not create session. Please try again."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (sessionId) => {
    setJoiningId(sessionId);
    setActionError("");
    try {
      const response = await api.post(`/peer/sessions/${sessionId}/join`);
      const session = response.data?.data?.session;
      if (session && session.isHost) {
        navigate(`/peer/room/${sessionId}`, { replace: true });
      } else {
        setJoiningId(sessionId);
      }
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Could not join this room."
      );
    } finally {
      setJoiningId("");
    }
  };

  if (loading) {
    return (
      <main className="page-container max-w-page-lg" role="status">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          Loading peer lobby...
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="page-container max-w-page-md">
        <Alert type="error" message={error || "Peer lobby unavailable."} />
        <Button variant="primary" size="md" onClick={loadSessions}>
          Retry
        </Button>
      </main>
    );
  }

  return (
    <main className="page-container">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="page-title">Peer Mock Lobby</h1>
          <p className="page-subtitle">
            Create or join a live peer-to-peer interview session.
          </p>
        </div>
        <Button variant="primary" size="md" asChild>
          <Link to="/dashboard">Back to Dashboard</Link>
        </Button>
      </div>

      {error && (
        <Alert type="error" message={error} />
      )}

      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-white">Create a Session</h2>
            <p className="mt-1 text-sm text-slate-400">
              Set up a mock interview with another user.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="lobby-role" className="label">
                Role
              </label>
              <select
                id="lobby-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500"
              >
                {ROLES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lobby-scheduled" className="label">
                Scheduled For (optional)
              </label>
              <input
                id="lobby-scheduled"
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="lobby-notes" className="label">
                Notes (optional)
              </label>
              <textarea
                id="lobby-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Add context for your peer..."
                className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            {formError && <Alert type="error" message={formError} />}

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={creating}
              className="w-full"
            >
              {creating ? "Creating..." : "Create Session"}
            </Button>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">
              Open Sessions
            </h2>
            <Badge variant="default">
              {data.openSlots.length} available
            </Badge>
          </div>

          {data.openSlots.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              No open sessions right now. Create one above or check back later.
            </p>
          ) : (
            <div className="space-y-3">
              {data.openSlots.map((slot) => (
                <div
                  key={slot._id}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <Badge variant="default" className="text-[10px] capitalize">
                      {slot.role}
                    </Badge>
                    <StatusBadge status={slot.status} />
                  </div>
                  <p className="text-sm font-medium text-slate-200 mb-1">
                    {slot.roomCode || "Room " + slot._id.slice(-6)}
                  </p>
                  <p className="text-xs text-slate-500 mb-3">
                    Scheduled: {formatWhen(slot.scheduledAt)}
                  </p>

                  {joiningId === slot._id ? (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled
                      className="w-full"
                    >
                      Joining…
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleJoin(slot._id)}
                      className="w-full"
                    >
                      Join Room
                    </Button>
                  )}
                  {actionError && (
                    <div className="mt-2">
                      <Alert type="error" message={actionError} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>

      {data.mySessions.length > 0 && (
        <Card className="mt-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-white">
              Your Sessions
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Sessions you&rsquo;ve created or joined.
            </p>
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="text-slate-300">Room</th>
                  <th className="text-slate-300">Role</th>
                  <th className="text-slate-300">Status</th>
                  <th className="text-slate-300">Scheduled</th>
                  <th className="text-right text-slate-300">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.mySessions.map((session) => (
                  <tr key={session._id} className="text-slate-200 hover:bg-slate-900/30 transition-colors">
                    <td className="font-medium">{session.roomCode}</td>
                    <td className="capitalize">{session.role}</td>
                    <td><StatusBadge status={session.status} /></td>
                    <td className="text-slate-400">{formatWhen(session.scheduledAt)}</td>
                    <td className="text-right">
                      {session.status === "open" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/peer/room/${session._id}`, { replace: true })}
                        >
                          Open
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </main>
  );
};

export default PeerLobby;
