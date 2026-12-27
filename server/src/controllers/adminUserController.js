import User from "../models/User.js";
import Organization from "../models/Organization.js";
import { logAudit } from "../services/auditService.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cleanString = (value) => (typeof value === "string" ? value.trim() : "");

const formatAdminUser = (user) => {
  const org =
    user.organization && user.organization.name
      ? {
          id: user.organization._id,
          name: user.organization.name,
          code: user.organization.code,
        }
      : user.organization || null;

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive !== false,
    organization: org,
    xp: user.xp || 0,
    createdAt: user.createdAt,
  };
};

export const listUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const filter = {};

    const search = cleanString(req.query.search);
    const role = cleanString(req.query.role).toLowerCase();
    const status = cleanString(req.query.status).toLowerCase();

    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: pattern }, { email: pattern }];
    }
    if (["student", "tpo", "admin"].includes(role)) filter.role = role;
    if (status === "active") filter.isActive = { $ne: false };
    if (status === "inactive") filter.isActive = false;

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({ path: "organization", select: "name code" }),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Users retrieved successfully",
      data: {
        users: users.map(formatAdminUser),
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

export const changeUserRole = async (req, res, next) => {
  try {
    const { role, organizationId } = req.body ?? {};
    const user = await User.findById(req.params.id);

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found", data: null });
    }

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role",
        data: null,
      });
    }

    let orgId = user.organization || null;
    if (organizationId) {
      const org = await Organization.findById(organizationId);
      if (!org) {
        return res.status(400).json({
          success: false,
          message: "Invalid organization selected",
          data: null,
        });
      }
      orgId = org._id;
    }

    if (role === "tpo" && !orgId) {
      return res.status(400).json({
        success: false,
        message: "Assign the TPO user to an organization before changing the role",
        data: null,
      });
    }

    const previousRole = user.role;
    user.role = role;
    user.organization = orgId;
    await user.save();
    await user.populate({ path: "organization", select: "name code" });

    await logAudit({
      req,
      action: "user.role_change",
      targetType: "User",
      targetId: user._id,
      details: `Role changed from ${previousRole} to ${role} for ${user.email}`,
    });

    return res.status(200).json({
      success: true,
      message: "User role updated successfully",
      data: { user: formatAdminUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

export const setUserStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body ?? {};

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
        data: null,
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found", data: null });
    }

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own account status",
        data: null,
      });
    }

    user.isActive = isActive;
    await user.save();
    await user.populate({ path: "organization", select: "name code" });

    await logAudit({
      req,
      action: isActive ? "user.activate" : "user.deactivate",
      targetType: "User",
      targetId: user._id,
      details: `${isActive ? "Activated" : "Deactivated"} ${user.email}`,
    });

    return res.status(200).json({
      success: true,
      message: isActive ? "User activated successfully" : "User deactivated successfully",
      data: { user: formatAdminUser(user) },
    });
  } catch (error) {
    next(error);
  }
};
