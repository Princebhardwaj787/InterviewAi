import { Router } from "express";
import { body, param, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import {
  getDueReviews,
  gradeReviewItem,
} from "../controllers/reviewController.js";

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

const gradeValidation = [
  param("id").isMongoId().withMessage("Invalid review item ID"),
  body("grade")
    .isIn(["again", "hard", "good", "easy"])
    .withMessage("Grade must be again, hard, good, or easy"),
  handleValidationErrors,
];

router.use(protect);

router.get("/due", getDueReviews);
router.post("/:id/grade", gradeValidation, gradeReviewItem);

export default router;
