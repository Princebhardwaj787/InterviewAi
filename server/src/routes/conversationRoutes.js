import { Router } from "express";
import { body, param, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import { conversationLimiter } from "../middleware/rateLimiters.js";
import {
  startConversation,
  sendConversationMessage,
  endConversation,
} from "../controllers/conversationController.js";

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

const startValidation = [
  body("role")
    .isIn(["frontend", "backend", "fullstack", "dsa", "hr"])
    .withMessage("Role must be frontend, backend, fullstack, dsa, or hr"),
  body("difficulty")
    .isIn(["easy", "medium", "hard"])
    .withMessage("Difficulty must be easy, medium, or hard"),
  body("count")
    .optional({ values: "falsy" })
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
  handleValidationErrors,
];

const idValidation = [
  param("id").isMongoId().withMessage("Invalid conversation ID"),
  handleValidationErrors,
];

const messageValidation = [
  param("id").isMongoId().withMessage("Invalid conversation ID"),
  body("message")
    .isString()
    .withMessage("message must be a string")
    .trim()
    .isLength({ min: 1, max: 4000 })
    .withMessage("message must be between 1 and 4000 characters"),
  handleValidationErrors,
];

router.use(protect);

router.post("/start", conversationLimiter, startValidation, startConversation);
router.post(
  "/:id/message",
  conversationLimiter,
  messageValidation,
  sendConversationMessage
);
router.post("/:id/end", conversationLimiter, idValidation, endConversation);

export default router;
