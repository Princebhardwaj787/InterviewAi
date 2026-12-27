import User from "../models/User.js";
import Question from "../models/Question.js";
import Interview from "../models/Interview.js";
import Organization from "../models/Organization.js";
import AuditLog from "../models/AuditLog.js";
import { logAudit } from "../services/auditService.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cleanString = (value) => (typeof value === "string" ? value.trim() : "");
const roundOne = (value) => Math.round((Number(value) || 0) * 10) / 10;

export const listOrganizations = async (req, res, next) => {
  try {
    const orgs = await Organization.find()
      .sort({ createdAt: -1 })
      .populate({ path: "createdBy", select: "name email" })
      .lean();

    const counts = await User.aggregate([
      { $match: { organization: { $ne: null } } },
      {
        $group: {
          _id: { org: "$organization", role: "$role" },
          count: { $sum: 1 },
        },
      },
    ]);

    const byOrg = new Map();
    for (const row of counts) {
      const key = String(row._id.org);
      if (!byOrg.has(key)) byOrg.set(key, { students: 0, tpos: 0 });
      if (row._id.role === "student") byOrg.get(key).students = row.count;
      if (row._id.role === "tpo") byOrg.get(key).tpos = row.count;
    }

    const organizations = orgs.map((org) => {
      const entry = byOrg.get(String(org._id)) || { students: 0, tpos: 0 };
      return {
        id: org._id,
        name: org.name,
        code: org.code,
        studentsCount: entry.students,
        tposCount: entry.tpos,
        createdBy: org.createdBy
          ? { name: org.createdBy.name, email: org.createdBy.email }
          : null,
        createdAt: org.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Organizations retrieved successfully",
      data: { organizations },
    });
  } catch (error) {
    next(error);
  }
};

export const createOrganization = async (req, res, next) => {
  try {
    const name = cleanString(req.body?.name);
    const code = cleanString(req.body?.code).toUpperCase();

    if (name.length < 2 || name.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Organization name must be 2 to 150 characters",
        data: null,
      });
    }
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) {
      return res.status(400).json({
        success: false,
        message: "Code must be 3 to 20 letters, numbers, dashes, or underscores",
        data: null,
      });
    }

    const existing = await Organization.findOne({
      $or: [{ code }, { name: new RegExp(`^${escapeRegex(name)}$`, "i") }],
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An organization with this name or code already exists",
        data: null,
      });
    }

    const org = await Organization.create({
      name,
      code,
      createdBy: req.user._id,
    });

    await logAudit({
      req,
      action: "organization.create",
      targetType: "Organization",
      targetId: org._id,
      details: `Created organization ${org.name} (${org.code})`,
    });

    return res.status(201).json({
      success: true,
      message: "Organization created successfully",
      data: {
        organization: {
          id: org._id,
          name: org.name,
          code: org.code,
          studentsCount: 0,
          tposCount: 0,
          createdAt: org.createdAt,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPlatformStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      usersByRoleAgg,
      totalQuestions,
      questionsByRoleAgg,
      questionsByDifficultyAgg,
      totalInterviews,
      completedAgg,
      totalOrganizations,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: { $ne: false } }),
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Question.countDocuments(),
      Question.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      Question.aggregate([
        { $group: { _id: "$difficulty", count: { $sum: 1 } } },
      ]),
      Interview.countDocuments(),
      Interview.aggregate([
        { $match: { status: "completed", overallScore: { $type: "number" } } },
        {
          $group: {
            _id: null,
            completed: { $sum: 1 },
            averageScore: { $avg: "$overallScore" },
            bestScore: { $max: "$overallScore" },
          },
        },
      ]),
      Organization.countDocuments(),
    ]);

    const byRole = { student: 0, tpo: 0, admin: 0 };
    for (const row of usersByRoleAgg) {
      if (row._id in byRole) byRole[row._id] = row.count;
    }

    const questionsByRole = { frontend: 0, backend: 0, fullstack: 0, dsa: 0, hr: 0 };
    for (const row of questionsByRoleAgg) {
      if (row._id in questionsByRole) questionsByRole[row._id] = row.count;
    }

    const questionsByDifficulty = { easy: 0, medium: 0, hard: 0 };
    for (const row of questionsByDifficultyAgg) {
      if (row._id in questionsByDifficulty) {
        questionsByDifficulty[row._id] = row.count;
      }
    }

    const completed = completedAgg[0] || {
      completed: 0,
      averageScore: 0,
      bestScore: 0,
    };

    return res.status(200).json({
      success: true,
      message: "Platform stats retrieved successfully",
      data: {
        users: { total: totalUsers, active: activeUsers, byRole },
        questions: {
          total: totalQuestions,
          byRole: questionsByRole,
          byDifficulty: questionsByDifficulty,
        },
        interviews: {
          total: totalInterviews,
          completed: completed.completed,
          averageScore: roundOne(completed.averageScore),
          bestScore: roundOne(completed.bestScore),
        },
        organizations: { total: totalOrganizations },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const listAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const [logs, total] = await Promise.all([
      AuditLog.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({ path: "actor", select: "name email" })
        .lean(),
      AuditLog.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      message: "Audit logs retrieved successfully",
      data: {
        logs: logs.map((log) => ({
          id: log._id,
          actor: log.actor
            ? { name: log.actor.name, email: log.actor.email }
            : { name: "Deleted user", email: log.actorEmail },
          action: log.action,
          targetType: log.targetType,
          targetId: log.targetId,
          details: log.details,
          createdAt: log.createdAt,
        })),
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
