import express, { Router } from "express";
import { body, param, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/roleMiddleware.js";
import {
  listQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  importQuestions,
} from "../controllers/adminQuestionController.js";
import {
  listUsers,
  changeUserRole,
  setUserStatus,
} from "../controllers/adminUserController.js";
import {
  listOrganizations,
  createOrganization,
  getPlatformStats,
  listAuditLogs,
} from "../controllers/adminPlatformController.js";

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

const questionValidation = [
  body("text")
    .isString()
    .withMessage("Question text must be a string")
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage("Question text must be 10 to 1000 characters"),
  body("role")
    .isIn(["frontend", "backend", "fullstack", "dsa", "hr"])
    .withMessage("Role must be frontend, backend, fullstack, dsa, or hr"),
  body("difficulty")
    .isIn(["easy", "medium", "hard"])
    .withMessage("Difficulty must be easy, medium, or hard"),
  body("type")
    .optional({ values: "falsy" })
    .isIn(["theory", "coding"])
    .withMessage("Type must be theory or coding"),
  body("topic")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Topic must be a string")
    .trim()
    .isLength({ max: 80 })
    .withMessage("Topic cannot exceed 80 characters"),
  body("idealPoints")
    .optional()
    .isArray()
    .withMessage("idealPoints must be an array of strings")
    .custom((items) => items.every((item) => typeof item === "string"))
    .withMessage("Each ideal point must be a string"),
  handleValidationErrors,
];

const idValidation = [
  param("id").isMongoId().withMessage("Invalid ID"),
  handleValidationErrors,
];

const roleValidation = [
  param("id").isMongoId().withMessage("Invalid user ID"),
  body("role")
    .isIn(["student", "tpo", "admin"])
    .withMessage("Role must be student, tpo, or admin"),
  body("organizationId")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid organization ID"),
  handleValidationErrors,
];

const statusValidation = [
  param("id").isMongoId().withMessage("Invalid user ID"),
  body("isActive")
    .isBoolean()
    .withMessage("isActive must be true or false")
    .toBoolean(),
  handleValidationErrors,
];

const organizationValidation = [
  body("name")
    .isString()
    .withMessage("Organization name must be a string")
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage("Organization name must be 2 to 150 characters"),
  body("code")
    .isString()
    .withMessage("Code must be a string")
    .trim()
    .isLength({ min: 3, max: 20 })
    .withMessage("Code must be 3 to 20 characters")
    .matches(/^[A-Za-z0-9_-]+$/)
    .withMessage("Code can only contain letters, numbers, dashes, and underscores"),
  handleValidationErrors,
];

router.use(protect, requireRole("admin"));

router.get("/questions", listQuestions);
router.post(
  "/questions/import",
  express.text({ type: ["text/*"], limit: "1mb" }),
  importQuestions
);
router.post("/questions", questionValidation, createQuestion);
router.put("/questions/:id", idValidation, questionValidation, updateQuestion);
router.delete("/questions/:id", idValidation, deleteQuestion);

router.get("/users", listUsers);
router.patch("/users/:id/role", roleValidation, changeUserRole);
router.patch("/users/:id/status", statusValidation, setUserStatus);

router.get("/organizations", listOrganizations);
router.post("/organizations", organizationValidation, createOrganization);

router.get("/stats", getPlatformStats);
router.get("/audit-logs", listAuditLogs);

export default router;
