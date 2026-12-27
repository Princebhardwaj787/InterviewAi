import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { sendWelcomeEmail } from "../services/emailService.js";

const generateToken = (userId) => {
  if (!process.env.JWT_SECRET) {
    const error = new Error("JWT_SECRET is not configured");
    error.statusCode = 500;
    throw error;
  }

  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

const formatOrganization = (organization) => {
  if (!organization) return null;
  if (typeof organization === "object" && organization.name) {
    return {
      id: organization._id,
      name: organization.name,
      code: organization.code,
    };
  }
  return organization;
};

export const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  isActive: user.isActive !== false,
  organization: formatOrganization(user.organization),
  emailPreferences: {
    weeklySummary: user.emailPreferences?.weeklySummary !== false,
    reviewReminder: user.emailPreferences?.reviewReminder !== false,
  },
});

export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
        data: null,
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
    });

    const token = generateToken(user._id);

    sendWelcomeEmail(user).catch((emailError) =>
      console.warn(`Welcome email failed: ${emailError.message}`)
    );

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: {
        token,
        user: formatUser(user),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select(
      "+password"
    );

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
        data: null,
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated. Contact an administrator.",
        data: null,
      });
    }

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        token,
        user: formatUser(user),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    await req.user.populate({ path: "organization", select: "name code" });
    return res.status(200).json({
      success: true,
      message: "User profile retrieved successfully",
      data: {
        user: formatUser(req.user),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, email } = req.body ?? {};
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
        data: null,
      });
    }

    if (typeof name === "string" && name.trim()) {
      user.name = name.trim();
    }

    if (typeof email === "string" && email.trim()) {
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail !== user.email) {
        const existing = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: user._id },
        });
        if (existing) {
          return res.status(409).json({
            success: false,
            message: "An account with this email already exists",
            data: null,
          });
        }
        user.email = normalizedEmail;
      }
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

export const updateEmailPreferences = async (req, res, next) => {
  try {
    const { weeklySummary, reviewReminder } = req.body ?? {};

    if (
      typeof weeklySummary !== "boolean" &&
      typeof reviewReminder !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide weeklySummary or reviewReminder as true or false",
        data: null,
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
        data: null,
      });
    }

    user.emailPreferences = {
      weeklySummary:
        typeof weeklySummary === "boolean"
          ? weeklySummary
          : user.emailPreferences?.weeklySummary !== false,
      reviewReminder:
        typeof reviewReminder === "boolean"
          ? reviewReminder
          : user.emailPreferences?.reviewReminder !== false,
    };

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Email preferences updated successfully",
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
};
