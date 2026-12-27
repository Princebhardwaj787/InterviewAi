import User from "../models/User.js";
import Organization from "../models/Organization.js";
import Interview from "../models/Interview.js";
import Answer from "../models/Answer.js";
import ReviewItem from "../models/ReviewItem.js";
import { formatUser } from "./authController.js";
import { escapeCsv } from "../utils/csv.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const roundOne = (value) => Math.round((Number(value) || 0) * 10) / 10;
const cleanString = (value) => (typeof value === "string" ? value.trim() : "");

export const joinOrganization = async (req, res, next) => {
  try {
    if (req.user.role === "admin") {
      return res.status(400).json({
        success: false,
        message: "Admins do not join organizations",
        data: null,
      });
    }

    const code = cleanString(req.body?.code).toUpperCase();
    const org = await Organization.findOne({ code });
    if (!org) {
      return res.status(404).json({
        success: false,
        message: "No organization found with this code",
        data: null,
      });
    }

    const user = await User.findById(req.user._id);
    user.organization = org._id;
    await user.save();
    await user.populate({ path: "organization", select: "name code" });

    return res.status(200).json({
      success: true,
      message: `You joined ${org.name}`,
      data: {
        user: formatUser(user),
        organization: { id: org._id, name: org.name, code: org.code },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyOrganization = async (req, res, next) => {
  try {
    if (!req.user.organization) {
      return res.status(200).json({
        success: true,
        message: "Organization retrieved successfully",
        data: { organization: null },
      });
    }

    const org = await Organization.findById(req.user.organization);
    if (!org) {
      return res.status(200).json({
        success: true,
        message: "Organization retrieved successfully",
        data: { organization: null },
      });
    }

    const [studentsCount, tposCount] = await Promise.all([
      User.countDocuments({ organization: org._id, role: "student" }),
      User.countDocuments({ organization: org._id, role: "tpo" }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Organization retrieved successfully",
      data: {
        organization: {
          id: org._id,
          name: org.name,
          code: org.code,
          studentsCount,
          tposCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getStudentRows = async (organizationId) => {
  const students = await User.find({
    organization: organizationId,
    role: "student",
  })
    .select(
      "name email xp level currentStreak longestStreak lastActiveDate createdAt"
    )
    .lean();

  if (students.length === 0) return [];

  const ids = students.map((student) => student._id);
  const [activityAgg, scoreAgg] = await Promise.all([
    Interview.aggregate([
      { $match: { user: { $in: ids } } },
      {
        $group: {
          _id: "$user",
          totalInterviews: { $sum: 1 },
          completedInterviews: {
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
          },
          lastInterviewAt: { $max: "$createdAt" },
        },
      },
    ]),
    Interview.aggregate([
      {
        $match: {
          user: { $in: ids },
          status: "completed",
          overallScore: { $type: "number" },
        },
      },
      {
        $group: {
          _id: "$user",
          averageScore: { $avg: "$overallScore" },
          bestScore: { $max: "$overallScore" },
          lastCompletedAt: { $max: "$completedAt" },
        },
      },
    ]),
  ]);

  const activityByUser = new Map(
    activityAgg.map((row) => [String(row._id), row])
  );
  const scoreByUser = new Map(scoreAgg.map((row) => [String(row._id), row]));

  return students.map((student) => {
    const key = String(student._id);
    const activity = activityByUser.get(key);
    const score = scoreByUser.get(key);
    const dates = [
      student.lastActiveDate,
      activity?.lastInterviewAt,
      score?.lastCompletedAt,
    ]
      .filter(Boolean)
      .map((value) => new Date(value).getTime());
    const lastActivity =
      dates.length > 0 ? new Date(Math.max(...dates)) : null;

    return {
      id: student._id,
      name: student.name,
      email: student.email,
      xp: student.xp || 0,
      level: student.level || 1,
      currentStreak: student.currentStreak || 0,
      joinedAt: student.createdAt,
      totalInterviews: activity?.totalInterviews || 0,
      completedInterviews: activity?.completedInterviews || 0,
      averageScore: score ? roundOne(score.averageScore) : null,
      bestScore: score ? roundOne(score.bestScore) : null,
      lastActivity,
    };
  });
};

export const getOrgStats = async (req, res, next) => {
  try {
    const organizationId = req.user.organization;
    const students = await User.find({
      organization: organizationId,
      role: "student",
    })
      .select("_id")
      .lean();

    if (students.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Organization stats retrieved successfully",
        data: {
          stats: {
            studentsCount: 0,
            activeThisWeek: 0,
            totalInterviews: 0,
            completedInterviews: 0,
            averageScore: 0,
            bestScore: 0,
          },
        },
      });
    }

    const ids = students.map((student) => student._id);
    const weekAgo = new Date(Date.now() - 7 * DAY_MS);

    const [
      totalInterviews,
      summaryAgg,
      activeInterviewUsers,
      activeByDate,
    ] = await Promise.all([
      Interview.countDocuments({ user: { $in: ids } }),
      Interview.aggregate([
        {
          $match: {
            user: { $in: ids },
            status: "completed",
            overallScore: { $type: "number" },
          },
        },
        {
          $group: {
            _id: null,
            completed: { $sum: 1 },
            averageScore: { $avg: "$overallScore" },
            bestScore: { $max: "$overallScore" },
          },
        },
      ]),
      Interview.distinct("user", {
        user: { $in: ids },
        createdAt: { $gte: weekAgo },
      }),
      User.find({
        organization: organizationId,
        role: "student",
        lastActiveDate: { $gte: weekAgo },
      })
        .select("_id")
        .lean(),
    ]);

    const activeSet = new Set([
      ...activeInterviewUsers.map((id) => String(id)),
      ...activeByDate.map((student) => String(student._id)),
    ]);
    const summary = summaryAgg[0] || {
      completed: 0,
      averageScore: 0,
      bestScore: 0,
    };

    return res.status(200).json({
      success: true,
      message: "Organization stats retrieved successfully",
      data: {
        stats: {
          studentsCount: ids.length,
          activeThisWeek: activeSet.size,
          totalInterviews,
          completedInterviews: summary.completed,
          averageScore: roundOne(summary.averageScore),
          bestScore: roundOne(summary.bestScore),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const SORT_KEYS = ["score", "activity", "interviews", "name", "xp"];

export const listOrgStudents = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const sortKey = SORT_KEYS.includes(req.query.sort)
      ? req.query.sort
      : "score";
    const order =
      req.query.order === "asc" || req.query.order === "desc"
        ? req.query.order
        : sortKey === "name"
          ? "asc"
          : "desc";
    const search = cleanString(req.query.search).toLowerCase();

    let rows = await getStudentRows(req.user.organization);

    if (search) {
      rows = rows.filter(
        (row) =>
          row.name.toLowerCase().includes(search) ||
          row.email.toLowerCase().includes(search)
      );
    }

    const dir = order === "asc" ? 1 : -1;
    const valueFor = (row) => {
      if (sortKey === "score") return row.averageScore;
      if (sortKey === "activity") {
        return row.lastActivity ? new Date(row.lastActivity).getTime() : null;
      }
      if (sortKey === "interviews") return row.completedInterviews;
      if (sortKey === "xp") return row.xp;
      return row.name;
    };

    rows.sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name) * dir;
      const valueA = valueFor(a);
      const valueB = valueFor(b);
      if (valueA === null && valueB === null) {
        return a.name.localeCompare(b.name);
      }
      if (valueA === null) return 1;
      if (valueB === null) return -1;
      return (valueA - valueB) * dir;
    });

    const total = rows.length;
    const start = (page - 1) * limit;
    const students = rows.slice(start, start + limit);

    return res.status(200).json({
      success: true,
      message: "Students retrieved successfully",
      data: {
        students,
        sort: sortKey,
        order,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getOrgStudentDetail = async (req, res, next) => {
  try {
    const student = await User.findOne({
      _id: req.params.id,
      organization: req.user.organization,
      role: "student",
    })
      .select(
        "name email xp level currentStreak longestStreak lastActiveDate createdAt"
      )
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found in your organization",
        data: null,
      });
    }

    const now = new Date();

    const [
      summaryAgg,
      topicPerformance,
      recentDocs,
      dueReviews,
      totalReviews,
    ] = await Promise.all([
      Interview.aggregate([
        { $match: { user: student._id } },
        {
          $group: {
            _id: null,
            totalInterviews: { $sum: 1 },
            completedInterviews: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
            },
            averageScore: {
              $avg: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$status", "completed"] },
                      { $isNumber: "$overallScore" },
                    ],
                  },
                  "$overallScore",
                  null,
                ],
              },
            },
            bestScore: {
              $max: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$status", "completed"] },
                      { $isNumber: "$overallScore" },
                    ],
                  },
                  "$overallScore",
                  null,
                ],
              },
            },
            lastActivity: { $max: "$createdAt" },
          },
        },
      ]),
      Answer.aggregate([
        { $match: { "evaluation.score": { $type: "number" } } },
        {
          $lookup: {
            from: "interviews",
            localField: "interview",
            foreignField: "_id",
            as: "interviewDoc",
          },
        },
        { $unwind: "$interviewDoc" },
        { $match: { "interviewDoc.user": student._id } },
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
      Interview.find({ user: student._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .select(
          "role difficulty status overallScore questions createdAt completedAt"
        )
        .lean(),
      ReviewItem.countDocuments({
        user: student._id,
        dueDate: { $lte: now },
      }),
      ReviewItem.countDocuments({ user: student._id }),
    ]);

    const summary = summaryAgg[0] || {
      totalInterviews: 0,
      completedInterviews: 0,
      averageScore: null,
      bestScore: null,
      lastActivity: null,
    };

    const dates = [student.lastActiveDate, summary.lastActivity]
      .filter(Boolean)
      .map((value) => new Date(value).getTime());
    const lastActivity =
      dates.length > 0 ? new Date(Math.max(...dates)) : null;

    const recentInterviews = recentDocs.map((item) => ({
      _id: item._id,
      role: item.role,
      difficulty: item.difficulty,
      status: item.status,
      overallScore:
        typeof item.overallScore === "number"
          ? roundOne(item.overallScore)
          : null,
      questionCount: item.questions ? item.questions.length : 0,
      createdAt: item.createdAt,
      completedAt: item.completedAt,
    }));

    return res.status(200).json({
      success: true,
      message: "Student progress retrieved successfully",
      data: {
        student: {
          id: student._id,
          name: student.name,
          email: student.email,
          xp: student.xp || 0,
          level: student.level || 1,
          currentStreak: student.currentStreak || 0,
          longestStreak: student.longestStreak || 0,
          lastActiveDate: student.lastActiveDate || null,
          joinedAt: student.createdAt,
        },
        summary: {
          totalInterviews: summary.totalInterviews || 0,
          completedInterviews: summary.completedInterviews || 0,
          averageScore:
            summary.averageScore !== null && summary.averageScore !== undefined
              ? roundOne(summary.averageScore)
              : null,
          bestScore:
            summary.bestScore !== null && summary.bestScore !== undefined
              ? roundOne(summary.bestScore)
              : null,
          lastActivity,
        },
        recentInterviews,
        topicPerformance,
        weakTopics: topicPerformance.slice(0, 5).map((row) => row.topic),
        reviews: { due: dueReviews, total: totalReviews },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const exportOrgCsv = async (req, res, next) => {
  try {
    const rows = await getStudentRows(req.user.organization);
    rows.sort(
      (a, b) =>
        (b.averageScore ?? -1) - (a.averageScore ?? -1) ||
        a.name.localeCompare(b.name)
    );

    const header = [
      "Student Name",
      "Email",
      "XP",
      "Level",
      "Completed Interviews",
      "Total Interviews",
      "Average Score",
      "Best Score",
      "Last Activity",
    ];

    const lines = [header.map(escapeCsv).join(",")];
    for (const row of rows) {
      lines.push(
        [
          row.name,
          row.email,
          row.xp,
          row.level,
          row.completedInterviews,
          row.totalInterviews,
          row.averageScore ?? "",
          row.bestScore ?? "",
          row.lastActivity ? new Date(row.lastActivity).toISOString() : "",
        ]
          .map(escapeCsv)
          .join(",")
      );
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="student-performance.csv"'
    );
    return res.status(200).send(`\uFEFF${lines.join("\n")}\n`);
  } catch (error) {
    next(error);
  }
};

export const getOrgTopics = async (req, res, next) => {
  try {
    const students = await User.find({
      organization: req.user.organization,
      role: "student",
    })
      .select("_id")
      .lean();

    if (students.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Topic performance retrieved successfully",
        data: { topics: [] },
      });
    }

    const ids = students.map((student) => student._id);

    const topics = await Answer.aggregate([
      { $match: { "evaluation.score": { $type: "number" } } },
      {
        $lookup: {
          from: "interviews",
          localField: "interview",
          foreignField: "_id",
          as: "interviewDoc",
        },
      },
      { $unwind: "$interviewDoc" },
      { $match: { "interviewDoc.user": { $in: ids } } },
      {
        $lookup: {
          from: "questions",
          localField: "question",
          foreignField: "_id",
          as: "questionDoc",
        },
      },
      { $unwind: "$questionDoc" },
      { $match: { "questionDoc.topic": { $type: "string", $ne: "" } } },
      {
        $group: {
          _id: "$questionDoc.topic",
          averageScore: { $avg: "$evaluation.score" },
          answerCount: { $sum: 1 },
          students: { $addToSet: "$interviewDoc.user" },
        },
      },
      {
        $project: {
          _id: 0,
          topic: "$_id",
          averageScore: { $round: ["$averageScore", 1] },
          answerCount: 1,
          studentsAttempted: { $size: "$students" },
        },
      },
      { $sort: { averageScore: 1, answerCount: -1 } },
      { $limit: 30 },
    ]);

    return res.status(200).json({
      success: true,
      message: "Topic performance retrieved successfully",
      data: { topics },
    });
  } catch (error) {
    next(error);
  }
};
