import { useMemo } from "react";
import { useGamification } from "../context/GamificationContext.jsx";

const CONFETTI_COLORS = [
  "#818cf8",
  "#f472b6",
  "#facc15",
  "#34d399",
  "#38bdf8",
  "#fb923c",
];

const Confetti = ({ seed }) => {
  const pieces = useMemo(() => {
    const result = [];
    for (let i = 0; i < 36; i += 1) {
      const rand = (n) => {
        const x = Math.sin(seed + i * 97.13 + n * 41.7) * 10000;
        return x - Math.floor(x);
      };
      result.push({
        id: i,
        left: `${Math.round(rand(1) * 100)}%`,
        delay: `${(rand(2) * 0.6).toFixed(2)}s`,
        duration: `${(1.8 + rand(3) * 1.4).toFixed(2)}s`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 6 + Math.round(rand(4) * 6),
        rotate: `${Math.round(rand(5) * 360)}deg`,
      });
    }
    return result;
  }, [seed]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      {pieces.map((piece) => (
        <span
          key={piece.id}
          className="confetti-piece"
          style={{
            left: piece.left,
            width: `${piece.size}px`,
            height: `${piece.size * 1.6}px`,
            backgroundColor: piece.color,
            animationDelay: piece.delay,
            animationDuration: piece.duration,
            transform: `rotate(${piece.rotate})`,
          }}
        />
      ))}
    </div>
  );
};

const RewardToast = () => {
  const { reward, dismissReward } = useGamification();

  if (!reward) return null;

  const newBadges = reward.newBadges || [];
  const xpAwarded = Number(reward.xpAwarded) || 0;
  const title = reward.leveledUp
    ? `Level up! Level ${reward.level}`
    : newBadges.length > 0
    ? "New badge unlocked!"
    : "XP earned!";

  return (
    <>
      <Confetti seed={reward.toastId} />

      <div
        role="status"
        aria-live="polite"
        className="reward-toast fixed bottom-5 right-5 z-[70] w-[calc(100vw-2.5rem)] max-w-sm rounded-2xl border border-indigo-500/40 bg-slate-900/95 p-5 shadow-2xl shadow-indigo-950/60 backdrop-blur"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <button
            type="button"
            onClick={dismissReward}
            aria-label="Dismiss reward notification"
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          {xpAwarded > 0 && (
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 font-semibold text-indigo-300">
              +{xpAwarded} XP
            </span>
          )}
          {reward.leveledUp && (
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-semibold text-amber-300">
              Level {reward.previousLevel} &rarr; {reward.level}
            </span>
          )}
          {Number(reward.currentStreak) > 0 && (
            <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-0.5 font-semibold text-orange-300">
              🔥 {reward.currentStreak}-day streak
            </span>
          )}
        </div>

        {newBadges.length > 0 && (
          <ul className="mt-3 space-y-2">
            {newBadges.map((badge) => (
              <li
                key={badge.key}
                className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2"
              >
                <span className="text-xl leading-none" aria-hidden="true">
                  {badge.icon}
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {badge.name}
                  </p>
                  <p className="text-xs text-slate-400">{badge.description}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
};

export default RewardToast;
