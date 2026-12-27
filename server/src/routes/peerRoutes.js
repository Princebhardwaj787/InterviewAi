import { Router } from "express";
import { body, param, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import {
  createPeerSession,
  listPeerSessions,
  joinPeerSession,
  submitPeerFeedback,
  listPeerQuestions,
} from "../controllers/peerController.js";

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
  body("scheduledAt")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("scheduledAt must be a valid date"),
  body("notes")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Notes must be a string")
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Notes cannot exceed 1000 characters"),
  handleValidationErrors,
];

const idValidation = [
  param("id").isMongoId().withMessage("Invalid session ID"),
  handleValidationErrors,
];

const feedbackValidation = [
  param("id").isMongoId().withMessage("Invalid session ID"),
  body("ratings.communication")
    .isInt({ min: 1, max: 5 })
    .withMessage("Communication rating must be between 1 and 5")
    .toInt(),
  body("ratings.technical")
    .isInt({ min: 1, max: 5 })
    .withMessage("Technical rating must be between 1 and 5")
    .toInt(),
  body("ratings.confidence")
    .isInt({ min: 1, max: 5 })
    .withMessage("Confidence rating must be between 1 and 5")
    .toInt(),
  body("comments")
    .optional({ values: "falsy" })
    .isString()
    .withMessage("Comments must be a string")
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Comments cannot exceed 1000 characters"),
  handleValidationErrors,
];

router.use(protect);

router.get("/questions", listPeerQuestions);
router.post("/sessions", createValidation, createPeerSession);
router.get("/sessions", listPeerSessions);
router.post("/sessions/:id/join", idValidation, joinPeerSession);
router.post("/sessions/:id/feedback", feedbackValidation, submitPeerFeedback);

export default router;
