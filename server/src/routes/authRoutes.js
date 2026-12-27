import { Router } from "express";
import { body, validationResult } from "express-validator";
import {
  register,
  login,
  getMe,
  updateProfile,
  updateEmailPreferences,
} from "../controllers/authController.js";
import protect from "../middleware/authMiddleware.js";

const router = Router();

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      data: {
        errors: errors.array().map((err) => ({
          field: err.path,
          message: err.msg,
        })),
      },
    });
  }

  next();
};

const registerValidation = [
  body("name")
    .isString()
    .withMessage("Name must be a string")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ max: 100 })
    .withMessage("Name cannot exceed 100 characters"),
  body("email")
    .isString()
    .withMessage("Email must be a string")
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address")
    .toLowerCase(),
  body("password")
    .isString()
    .withMessage("Password must be a string")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long"),
  handleValidationErrors,
];

const loginValidation = [
  body("email")
    .isString()
    .withMessage("Email must be a string")
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address")
    .toLowerCase(),
  body("password")
    .isString()
    .withMessage("Password must be a string")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long"),
  handleValidationErrors,
];

const profileValidation = [
  body("name")
    .optional()
    .isString()
    .withMessage("Name must be a string")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Name must be between 2 and 100 characters"),
  body("email")
    .optional()
    .isString()
    .withMessage("Email must be a string")
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address")
    .toLowerCase(),
  handleValidationErrors,
];

const preferencesValidation = [
  body("weeklySummary")
    .optional()
    .isBoolean()
    .withMessage("weeklySummary must be true or false"),
  body("reviewReminder")
    .optional()
    .isBoolean()
    .withMessage("reviewReminder must be true or false"),
  handleValidationErrors,
];

router.post("/register", registerValidation, register);
router.post("/login", loginValidation, login);
router.get("/me", protect, getMe);
router.patch("/profile", protect, profileValidation, updateProfile);
router.patch(
  "/preferences",
  protect,
  preferencesValidation,
  updateEmailPreferences
);

export default router;
