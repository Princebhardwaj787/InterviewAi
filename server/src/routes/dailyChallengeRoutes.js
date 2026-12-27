import { Router } from "express";
import { body, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import { aiEvaluationLimiter } from "../middleware/rateLimiters.js";
import {
  getDailyChallenge,
  submitDailyChallenge,
} from "../controllers/dailyChallengeController.js";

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

const submitValidation = [
  body("answerText")
    .isString()
    .withMessage("answerText must be a string")
    .trim()
    .isLength({ min: 1, max: 5000 })
    .withMessage("answerText must be between 1 and 5000 characters"),
  handleValidationErrors,
];

router.use(protect);

router.get("/", getDailyChallenge);
router.post("/submit", aiEvaluationLimiter, submitValidation, submitDailyChallenge);

export default router;
