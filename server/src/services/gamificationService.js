import User from "../models/User.js";
import Interview from "../models/Interview.js";
import Question from "../models/Question.js";
import { BADGE_DEFINITIONS } from "../config/badges.js";

const DIFFICULTY_BASE_XP = { easy: 20, medium: 30, hard: 40 };
export const DAILY_CHALLENGE_XP = 50;

export const toDayKey = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const dayKeyToNumber = (key) => {
  const [year, month, day] = key.split("-").map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86400000);
};

export const getWeekKey = (date = new Date()) => {
  const base = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const weekday = base.getUTCDay();
  const shift = weekday === 0 ? -6 : 1 - weekday;
  base.setUTCDate(base.getUTCDate() + shift);
  return toDayKey(base);
};

export const xpToReachLevel = (level) => (100 * (level * (level - 1))) / 2;

export const computeLevel = (xp = 0) => {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  let level = 1;
  while (safeXp >= xpToReachLevel(level + 1)) level += 1;

  const currentLevelXp = xpToReachLevel(level);
  const nextLevelXp = xpToReachLevel(level + 1);
  const span = nextLevelXp - currentLevelXp;
  const progress =
    span > 0
      ? Math.min(100, Math.round(((safeXp - currentLevelXp) / span) * 100))
      : 100;

  return {
    level,
    currentLevelXp,
    nextLevelXp,
    xpToNextLevel: Math.max(0, nextLevelXp - safeXp),
    progress,
  };
};

export const calculateInterviewXp = ({ score, difficulty }) => {
  const base = DIFFICULTY_BASE_XP[difficulty] ?? DIFFICULTY_BASE_XP.medium;
  const safeScore = Math.min(10, Math.max(0, Number(score) || 0));
  return Math.round(base * (0.5 + safeScore / 20));
};

export const updateStreak = (user, now = new Date()) => {
  const todayKey = toDayKey(now);

  if (user.lastActiveDate) {
    const lastKey = toDayKey(user.lastActiveDate);
    if (lastKey === todayKey) {
      return { increased: false, currentStreak: user.currentStreak || 0 };
    }
    const gap = dayKeyToNumber(todayKey) - dayKeyToNumber(lastKey);
    user.currentStreak = gap === 1 ? (user.currentStreak || 0) + 1 : 1;
  } else {
    user.currentStreak = 1;
  }

  user.lastActiveDate = now;
  user.longestStreak = Math.max(user.longestStreak || 0, user.currentStreak);
  return { increased: true, currentStreak: user.currentStreak };
};

const applyXp = (user, amount, now = new Date()) => {
  const weekKey = getWeekKey(now);
  if (user.weekKey !== weekKey) {
    user.weekKey = weekKey;
    user.weeklyXp = 0;
  }

  const gain = Math.max(0, Math.round(Number(amount) || 0));
  const previousLevel = computeLevel(user.xp).level;
  user.xp = (user.xp || 0) + gain;
  user.weeklyXp = (user.weeklyXp || 0) + gain;

  const { level } = computeLevel(user.xp);
  user.level = level;

  return { gain, previousLevel, level, leveledUp: level > previousLevel };
};

const evaluateBadges = (user, context) => {
  const owned = new Set((user.badges || []).map((badge) => badge.key));
  const contextWithStreak = {
    ...context,
    longestStreak: user.longestStreak || 0,
  };
  const newBadges = [];

  for (const definition of BADGE_DEFINITIONS) {
    if (owned.has(definition.key)) continue;
    if (!definition.check(contextWithStreak)) continue;

    user.badges.push({ key: definition.key, earnedAt: new Date() });
    newBadges.push({
      key: definition.key,
      name: definition.name,
      description: definition.description,
      icon: definition.icon,
    });
  }

  return newBadges;
};

const collectBadgeContext = async (userId, latestScore, excludeInterviewId) => {
  const [totalInterviews, rolesTried] = await Promise.all([
    Interview.countDocuments({ user: userId, status: "completed" }),
    Interview.distinct("role", { user: userId, status: "completed" }),
  ]);

  let previousScore = null;
  if (excludeInterviewId) {
    const previous = await Interview.findOne({
      user: userId,
      status: "completed",
      _id: { $ne: excludeInterviewId },
      overallScore: { $type: "number" },
    })
      .sort({ completedAt: -1, createdAt: -1 })
      .select("overallScore");

    if (previous) previousScore = Number(previous.overallScore);
  }

  return { totalInterviews, rolesTried, latestScore, previousScore };
};

const formatReward = (user, xpResult, newBadges) => ({
  xpAwarded: xpResult.gain,
  xp: user.xp,
  level: user.level,
  previousLevel: xpResult.previousLevel,
  leveledUp: xpResult.leveledUp,
  currentStreak: user.currentStreak,
  longestStreak: user.longestStreak,
  newBadges,
});

export const awardInterviewRewards = async ({
  userId,
  interviewId,
  score,
}) => {
  const claimed = await Interview.findOneAndUpdate(
    { _id: interviewId, xpAwarded: { $ne: true } },
    { $set: { xpAwarded: true } },
    { new: true }
  );

  if (!claimed) return null;

  const user = await User.findById(userId);
  if (!user) return null;

  const now = new Date();
  updateStreak(user, now);

  const xpGain = calculateInterviewXp({
    score,
    difficulty: claimed.difficulty,
  });
  const xpResult = applyXp(user, xpGain, now);

  const badgeContext = await collectBadgeContext(
    userId,
    Number(score),
    interviewId
  );
  const newBadges = evaluateBadges(user, badgeContext);

  await user.save();

  return formatReward(user, xpResult, newBadges);
};

export const awardDailyChallengeReward = async ({
  user,
  score,
  now = new Date(),
}) => {
  updateStreak(user, now);
  const xpResult = applyXp(user, DAILY_CHALLENGE_XP, now);

  const badgeContext = await collectBadgeContext(user._id, Number(score));
  const newBadges = evaluateBadges(user, badgeContext);

  await user.save();

  return formatReward(user, xpResult, newBadges);
};

const hashDateKey = (key) => {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

export const pickDailyQuestion = async (dateKey, { includeAnswers = false } = {}) => {
  const ids = await Question.find().sort({ _id: 1 }).select("_id").lean();
  if (ids.length === 0) return null;

  const index = hashDateKey(dateKey) % ids.length;
  const query = Question.findById(ids[index]._id).select(
    includeAnswers
      ? "text role difficulty type topic idealPoints"
      : "text role difficulty type topic"
  );
  return query.lean();
};
