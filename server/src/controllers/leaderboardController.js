import User from "../models/User.js";
import { getWeekKey } from "../services/gamificationService.js";

const LEADERBOARD_LIMIT = 20;

const formatEntry = (entry, rank, xpValue) => ({
  rank,
  userId: entry._id,
  name: entry.name,
  xp: xpValue,
  totalXp: entry.xp || 0,
  level: entry.level || 1,
  currentStreak: entry.currentStreak || 0,
});

export const getLeaderboard = async (req, res, next) => {
  try {
    const me = req.user;
    const weekKey = getWeekKey(new Date());

    const [allTimeDocs, weeklyDocs] = await Promise.all([
      User.find({ xp: { $gt: 0 } })
        .sort({ xp: -1, _id: 1 })
        .limit(LEADERBOARD_LIMIT)
        .select("name xp level currentStreak")
        .lean(),
      User.find({ weekKey, weeklyXp: { $gt: 0 } })
        .sort({ weeklyXp: -1, xp: -1, _id: 1 })
        .limit(LEADERBOARD_LIMIT)
        .select("name xp level weeklyXp currentStreak")
        .lean(),
    ]);

    const myXp = me.xp || 0;
    const myWeeklyXp = me.weekKey === weekKey ? me.weeklyXp || 0 : 0;

    const [allTimeRank, weeklyRank] = await Promise.all([
      User.countDocuments({
        $or: [
          { xp: { $gt: myXp } },
          { xp: myXp, _id: { $lt: me._id } },
        ],
      }),
      User.countDocuments({
        weekKey,
        $or: [
          { weeklyXp: { $gt: myWeeklyXp } },
          { weeklyXp: myWeeklyXp, xp: { $gt: myXp } },
          { weeklyXp: myWeeklyXp, xp: myXp, _id: { $lt: me._id } },
        ],
      }),
    ]);

    const meBase = {
      _id: me._id,
      name: me.name,
      xp: myXp,
      level: me.level || 1,
      currentStreak: me.currentStreak || 0,
    };

    return res.status(200).json({
      success: true,
      message: "Leaderboard retrieved successfully",
      data: {
        weekly: {
          weekStart: weekKey,
          entries: weeklyDocs.map((doc, index) =>
            formatEntry(doc, index + 1, doc.weeklyXp)
          ),
          me: formatEntry(meBase, weeklyRank + 1, myWeeklyXp),
        },
        allTime: {
          entries: allTimeDocs.map((doc, index) =>
            formatEntry(doc, index + 1, doc.xp)
          ),
          me: formatEntry(meBase, allTimeRank + 1, myXp),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
