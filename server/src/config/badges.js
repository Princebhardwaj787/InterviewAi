export const ALL_ROLES = ["frontend", "backend", "fullstack", "dsa", "hr"];

export const BADGE_DEFINITIONS = [
  {
    key: "first_interview",
    name: "First Interview",
    description: "Complete your first interview.",
    icon: "🎯",
    check: (ctx) => ctx.totalInterviews >= 1,
  },
  {
    key: "streak_7",
    name: "7-Day Streak",
    description: "Practice 7 days in a row.",
    icon: "🔥",
    check: (ctx) => ctx.longestStreak >= 7,
  },
  {
    key: "score_9_plus",
    name: "Score 9+",
    description: "Score 9 or more in one interview.",
    icon: "⭐",
    check: (ctx) => typeof ctx.latestScore === "number" && ctx.latestScore >= 9,
  },
  {
    key: "ten_interviews",
    name: "10 Interviews",
    description: "Complete 10 interviews.",
    icon: "🏆",
    check: (ctx) => ctx.totalInterviews >= 10,
  },
  {
    key: "all_roles",
    name: "All Roles Tried",
    description: "Complete an interview for every role.",
    icon: "🧭",
    check: (ctx) => ctx.rolesTried.length >= ALL_ROLES.length,
  },
  {
    key: "comeback",
    name: "Comeback",
    description: "Improve your score by 2 points or more.",
    icon: "📈",
    check: (ctx) =>
      typeof ctx.latestScore === "number" &&
      typeof ctx.previousScore === "number" &&
      ctx.latestScore - ctx.previousScore >= 2,
  },
];
