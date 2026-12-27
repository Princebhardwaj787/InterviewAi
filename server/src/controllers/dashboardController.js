import Interview from "../models/Interview.js";
import Answer from "../models/Answer.js";

const roundOne = (value) => Math.round((Number(value) || 0) * 10) / 10;

export const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [summaryAgg, trendDocs, topicPerformance, recentDocs] =
      await Promise.all([
        Interview.aggregate([
          {
            $match: {
              user: userId,
              status: "completed",
              overallScore: { $type: "number" },
            },
          },
          {
            $group: {
              _id: null,
              totalInterviews: { $sum: 1 },
              averageScore: { $avg: "$overallScore" },
              bestScore: { $max: "$overallScore" },
            },
          },
        ]),

        Interview.find({
          user: userId,
          status: "completed",
          overallScore: { $type: "number" },
        })
          .sort({ completedAt: -1, createdAt: -1 })
          .limit(10)
          .select("overallScore role difficulty completedAt createdAt"),

        Answer.aggregate([
          {
            $match: {
              "evaluation.score": { $type: "number" },
            },
          },
          {
            $lookup: {
              from: "interviews",
              localField: "interview",
              foreignField: "_id",
              as: "interviewDoc",
            },
          },
          { $unwind: "$interviewDoc" },
          {
            $match: {
              "interviewDoc.user": userId,
            },
          },
          {
            $lookup: {
              from: "questions",
              localField: "question",
              foreignField: "_id",
              as: "questionDoc",
            },
          },
          { $unwind: "$questionDoc" },
          {
            $group: {
              _id: "$questionDoc.topic",
              averageScore: { $avg: "$evaluation.score" },
              answerCount: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              topic: "$_id",
              averageScore: { $round: ["$averageScore", 1] },
              answerCount: 1,
            },
          },
          { $sort: { averageScore: 1, topic: 1 } },
        ]),

        Interview.find({ user: userId })
          .sort({ createdAt: -1 })
          .limit(5)
          .select(
            "role difficulty status overallScore questions createdAt completedAt"
          ),
      ]);

    const summary = summaryAgg[0] || {
      totalInterviews: 0,
      averageScore: 0,
      bestScore: 0,
    };

    const scoreTrend = trendDocs.reverse().map((item) => ({
      interviewId: item._id,
      date: item.completedAt || item.createdAt,
      overallScore: roundOne(item.overallScore),
      role: item.role,
      difficulty: item.difficulty,
    }));

    const recentInterviews = recentDocs.map((item) => ({
      _id: item._id,
      role: item.role,
      difficulty: item.difficulty,
      status: item.status,
      overallScore:
        typeof item.overallScore === "number"
          ? roundOne(item.overallScore)
          : null,
      questionCount: item.questions.length,
      createdAt: item.createdAt,
      completedAt: item.completedAt,
    }));

    return res.status(200).json({
      success: true,
      message: "Dashboard stats retrieved successfully",
      data: {
        totalInterviews: summary.totalInterviews,
        averageScore: roundOne(summary.averageScore),
        bestScore: roundOne(summary.bestScore),
        scoreTrend,
        topicPerformance,
        recentInterviews,
      },
    });
  } catch (error) {
    next(error);
  }
};
