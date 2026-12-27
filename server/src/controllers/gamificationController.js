import Interview from "../models/Interview.js";
import { BADGE_DEFINITIONS } from "../config/badges.js";
import { computeLevel } from "../services/gamificationService.js";

export const getMyGamification = async (req, res, next) => {
  try {
    const user = req.user;
    const levelInfo = computeLevel(user.xp);
    const earnedByKey = new Map(
      (user.badges || []).map((badge) => [badge.key, badge.earnedAt])
    );

    const badges = BADGE_DEFINITIONS.map((definition) => ({
      key: definition.key,
      name: definition.name,
      description: definition.description,
      icon: definition.icon,
      unlocked: earnedByKey.has(definition.key),
      earnedAt: earnedByKey.get(definition.key) || null,
    }));

    const totalInterviews = await Interview.countDocuments({
      user: user._id,
      status: "completed",
    });

    return res.status(200).json({
      success: true,
      message: "Gamification profile retrieved successfully",
      data: {
        xp: user.xp || 0,
        level: levelInfo.level,
        levelInfo,
        currentStreak: user.currentStreak || 0,
        longestStreak: user.longestStreak || 0,
        lastActiveDate: user.lastActiveDate || null,
        badges,
        totalInterviews,
      },
    });
  } catch (error) {
    next(error);
  }
};
