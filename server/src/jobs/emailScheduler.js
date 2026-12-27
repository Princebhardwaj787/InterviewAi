import cron from "node-cron";
import User from "../models/User.js";
import Interview from "../models/Interview.js";
import ReviewItem from "../models/ReviewItem.js";
import {
  sendWeeklySummaryEmail,
  sendReviewReminderEmail,
} from "../services/emailService.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export const sendReviewReminders = async () => {
  const now = new Date();
  const users = await User.find({
    "emailPreferences.reviewReminder": { $ne: false },
  }).select("name email");

  let contacted = 0;
  for (const user of users) {
    const dueCount = await ReviewItem.countDocuments({
      user: user._id,
      dueDate: { $lte: now },
    });
    if (dueCount <= 0) continue;

    const result = await sendReviewReminderEmail(user, dueCount);
    if (result.sent || result.logged) contacted += 1;
  }

  return contacted;
};

export const sendWeeklySummaries = async () => {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 6 * DAY_MS);
  const users = await User.find({
    "emailPreferences.weeklySummary": { $ne: false },
  }).select("name email weeklyXp currentStreak");

  let contacted = 0;
  for (const user of users) {
    const completed = await Interview.find({
      user: user._id,
      status: "completed",
      completedAt: { $gte: weekAgo, $lte: now },
    }).select("overallScore");

    const scored = completed.filter(
      (item) => typeof item.overallScore === "number"
    );
    const averageScore =
      scored.length > 0
        ? Math.round(
            (scored.reduce((sum, item) => sum + item.overallScore, 0) /
              scored.length) *
              10
          ) / 10
        : 0;

    const dueReviews = await ReviewItem.countDocuments({
      user: user._id,
      dueDate: { $lte: now },
    });

    const result = await sendWeeklySummaryEmail(user, {
      interviews: completed.length,
      averageScore,
      weeklyXp: user.weeklyXp || 0,
      currentStreak: user.currentStreak || 0,
      dueReviews,
    });
    if (result.sent || result.logged) contacted += 1;
  }

  return contacted;
};

export const startEmailScheduler = () => {
  if (process.env.EMAIL_CRON_ENABLED === "false") {
    console.log("Email scheduler disabled (EMAIL_CRON_ENABLED=false)");
    return [];
  }

  const jobs = [
    cron.schedule("0 9 * * *", () => {
      sendReviewReminders().catch((error) =>
        console.error(`Review reminder job failed: ${error.message}`)
      );
    }),
    cron.schedule("0 8 * * 1", () => {
      sendWeeklySummaries().catch((error) =>
        console.error(`Weekly summary job failed: ${error.message}`)
      );
    }),
  ];

  console.log(
    "Email scheduler started: review reminders daily at 09:00, weekly summary on Monday at 08:00"
  );
  return jobs;
};
