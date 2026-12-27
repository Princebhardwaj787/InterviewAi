import { useCallback, useEffect, useState } from "react";
import { Badge } from "../components/ui/Badge.jsx";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import { Alert } from "../components/Alert.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";

const Leaderboard = () => {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("weekly");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLeaderboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/leaderboard");
      setData(response.data?.data ?? null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load the leaderboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  if (loading) {
    return (
      <main className="page-container max-w-page-lg" role="status">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          Loading leaderboard...
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="page-container max-w-page-md">
        <Alert type="error" message={error || "Leaderboard unavailable."} />
        <Button variant="primary" size="md" onClick={fetchLeaderboard}>
          Retry
        </Button>
      </main>
    );
  }

  const view = tab === "weekly" ? data.weekly : data.allTime;
  const entries = view?.entries || [];
  const me = view?.me;
  const inTopList = me && entries.some((entry) => entry.rank === me.rank);

  const rankTone = (rank) => {
    if (rank === 1) return "text-amber-300";
    if (rank === 2) return "text-slate-200";
    if (rank === 3) return "text-orange-300";
    return "text-slate-400";
  };

  const renderRow = (entry) => {
    const isMe = me && entry.userId === me.userId;
    return (
      <tr
        key={`${entry.userId}-${entry.rank}`}
        className={isMe ? "bg-indigo-500/10" : ""}
      >
        <td className={`py-3.5 font-bold ${rankTone(entry.rank)}`}>
          #{entry.rank}
        </td>
        <td className="py-3.5">
          <span className="font-medium text-white">{entry.name}</span>
          {isMe && (
            <Badge variant="primary" className="ml-2 text-[10px]">
              You
            </Badge>
          )}
        </td>
        <td className="py-3.5 text-slate-300">Lv {entry.level}</td>
        <td className="py-3.5 text-orange-300">
          🔥 {entry.currentStreak}
        </td>
        <td className="py-3.5 text-right font-semibold text-indigo-300">
          {entry.xp} XP
        </td>
      </tr>
    );
  };

  return (
    <main className="page-container">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="page-title">Leaderboard</h1>
          <p className="page-subtitle">
            Top learners by XP. Keep practising to climb the ranks.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="md" asChild>
            <Link to="/badges">My Badges</Link>
          </Button>
          <Button variant="outline" size="md" asChild>
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </div>

      <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/70 p-1 mb-5">
        <button
          type="button"
          onClick={() => setTab("weekly")}
          className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
            tab === "weekly"
              ? "bg-indigo-600 text-white"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          This Week
        </button>
        <button
          type="button"
          onClick={() => setTab("allTime")}
          className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
            tab === "allTime"
              ? "bg-indigo-600 text-white"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          All Time
        </button>
      </div>

      {tab === "weekly" && data.weekly?.weekStart && (
        <p className="mb-4 text-xs text-slate-500">
          Week starting {new Date(`${data.weekly.weekStart}T00:00:00Z`).toLocaleDateString()}
        </p>
      )}

      {me && (
        <Card className="mb-5 border-indigo-500/30 bg-indigo-500/5">
          <p className="text-xs font-medium uppercase tracking-wider text-indigo-300 mb-2">
            Your rank
          </p>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-2xl font-bold text-white">#{me.rank}</span>
            <span className="text-sm text-slate-300">{me.xp} XP</span>
            <span className="text-sm text-slate-400">Lv {me.level}</span>
            <span className="text-sm text-orange-300">
              🔥 {me.currentStreak}-day streak
            </span>
          </div>
        </Card>
      )}

      <Card>
        {entries.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No one is on this board yet. Earn XP to be the first.
          </p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="text-slate-300">Rank</th>
                  <th className="text-slate-300">Name</th>
                  <th className="text-slate-300">Level</th>
                  <th className="text-slate-300">Streak</th>
                  <th className="text-right text-slate-300">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {entries.map(renderRow)}
              </tbody>
            </table>
          </div>
        )}

        {me && !inTopList && (
          <div className="mt-4 border-t border-slate-800 pt-4">
            <p className="mb-2 text-xs uppercase tracking-wider text-slate-500">
              Your position
            </p>
            <div className="table-container">
              <table className="table">
                <tbody>{renderRow(me)}</tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </main>
  );
};

export default Leaderboard;

