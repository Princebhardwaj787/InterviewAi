import { Link } from "react-router-dom";
import { Alert } from "../components/Alert.jsx";
import { useGamification } from "../context/GamificationContext.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Button } from "../components/ui/Button.jsx";

const StatBox = ({ label, value, accent = "text-white" }) => (
  <Card>
    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
      {label}
    </p>
    <p className={`mt-1.5 text-2xl font-bold tracking-tight ${accent}`}>
      {value}
    </p>
  </Card>
);

const Badges = () => {
  const { gamification, loading, error, refresh } = useGamification();

  if (loading && !gamification) {
    return (
      <main className="page-container max-w-page-lg" role="status">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-400" />
          Loading your badges...
        </div>
      </main>
    );
  }

  if (error && !gamification) {
    return (
      <main className="page-container max-w-page-md">
        <Alert type="error" message={error} />
        <Button variant="primary" size="md" onClick={refresh}>
          Retry
        </Button>
      </main>
    );
  }

  if (!gamification) return null;

  const { badges = [], levelInfo } = gamification;
  const unlockedCount = badges.filter((badge) => badge.unlocked).length;

  return (
    <main className="page-container">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="page-title">Badge Shelf</h1>
          <p className="page-subtitle">
            {unlockedCount} of {badges.length} badges unlocked.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="md" asChild>
            <Link to="/leaderboard">Leaderboard</Link>
          </Button>
          <Button variant="outline" size="md" asChild>
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-4 lg:gap-6">
        <StatBox label="Level" value={gamification.level} accent="text-indigo-400" />
        <StatBox label="Total XP" value={gamification.xp} />
        <StatBox
          label="Current Streak"
          value={`🔥 ${gamification.currentStreak}`}
          accent="text-orange-400"
        />
        <StatBox
          label="Longest Streak"
          value={gamification.longestStreak}
          accent="text-emerald-400"
        />
      </section>

      {levelInfo && (
        <Card className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium text-slate-300">
              Level {levelInfo.level}
            </span>
            <span>
              {levelInfo.xpToNextLevel} XP to level {levelInfo.level + 1}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
              style={{ width: `${levelInfo.progress}%` }}
            />
          </div>
        </Card>
      )}

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((badge) => (
          <Card
            key={badge.key}
            className={`border p-5 transition ${
              badge.unlocked
                ? "border-indigo-500/40 bg-indigo-500/10"
                : "border-slate-800 bg-slate-900/40"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-xl border text-2xl ${
                  badge.unlocked
                    ? "border-indigo-500/40 bg-indigo-500/10"
                    : "border-slate-800 bg-slate-950 grayscale"
                }`}
                aria-hidden="true"
              >
                {badge.unlocked ? badge.icon : "🔒"}
              </span>
              <Badge
                variant={
                  badge.unlocked ? "success" : "default"
                }
              >
                {badge.unlocked ? "Unlocked" : "Locked"}
              </Badge>
            </div>

            <h2
              className={`mt-4 text-base font-semibold ${
                badge.unlocked ? "text-white" : "text-slate-400"
              }`}
            >
              {badge.name}
            </h2>
            <p className="mt-1 text-sm text-slate-400">{badge.description}</p>

            {badge.unlocked && badge.earnedAt && (
              <p className="mt-3 text-xs text-slate-500">
                Earned {new Date(badge.earnedAt).toLocaleDateString()}
              </p>
            )}
          </Card>
        ))}
      </section>
    </main>
  );
};

export default Badges;

