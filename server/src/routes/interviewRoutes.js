import { Router } from "express";
import { body, param, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import { aiEvaluationLimiter } from "../middleware/rateLimiters.js";
import {
  createInterview,
  getMyInterviews,
  getInterviewById,
  saveAnswer,
  completeInterview,
  getInterviewReport,
  getInterviewReportPdf,
} from "../controllers/interviewController.js";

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

const createValidation = [
  body("role")
    .isIn(["frontend", "backend", "fullstack", "dsa", "hr"])
    .withMessage("Role must be frontend, backend, fullstack, dsa, or hr"),
  body("difficulty")
    .isIn(["easy", "medium", "hard"])
    .withMessage("Difficulty must be easy, medium, or hard"),
  body("count")
    .isInt({ min: 3, max: 10 })
    .withMessage("Count must be an integer between 3 and 10")
    .toInt(),
  body("company")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Company must be a string")
    .trim()
    .isLength({ max: 60 })
    .withMessage("Company name is too long"),
  body("mode")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Mode must be a string")
    .trim()
    .isIn(["standard", "adaptive", "weak-topics", "resume-based"])
    .withMessage(
      "Mode must be standard, adaptive, weak-topics, or resume-based"
    ),
  body("resumeId")
    .optional({ values: "falsy" })
    .isMongoId()
    .withMessage("Invalid resume ID"),
  handleValidationErrors,
];

const idValidation = [
  param("id").isMongoId().withMessage("Invalid interview ID"),
  handleValidationErrors,
];

const answerValidation = [
  param("id").isMongoId().withMessage("Invalid interview ID"),
  body("questionId").isMongoId().withMessage("Valid questionId is required"),
  body("answerText")
    .optional()
    .isString()
    .withMessage("answerText must be a string")
    .isLength({ max: 10000 })
    .withMessage("Answer cannot exceed 10000 characters"),
  body("timeTaken")
    .optional()
    .isFloat({ min: 0, max: 3600 })
    .withMessage("timeTaken must be a non-negative number"),
  handleValidationErrors,
];

router.use(protect);

router.post("/", createValidation, createInterview);
router.get("/", getMyInterviews);
router.get("/:id", idValidation, getInterviewById);
router.post("/:id/answers", aiEvaluationLimiter, answerValidation, saveAnswer);
router.post("/:id/complete", idValidation, completeInterview);
router.get("/:id/report", idValidation, getInterviewReport);
router.get("/:id/report.pdf", idValidation, getInterviewReportPdf);

export default router;
