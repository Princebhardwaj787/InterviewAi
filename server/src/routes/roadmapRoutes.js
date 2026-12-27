import { Router } from "express";
import { body, param, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import {
  getRoadmap,
  generateUserRoadmap,
  updateRoadmapTask,
} from "../controllers/roadmapController.js";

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

const generateValidation = [
  body("targetRole")
    .isString()
    .withMessage("targetRole must be a string")
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage("targetRole must be between 2 and 80 characters"),
  body("weeks")
    .isInt({ min: 1, max: 12 })
    .withMessage("Weeks must be an integer between 1 and 12")
    .toInt(),
  body("weakTopics")
    .optional()
    .isArray()
    .withMessage("weakTopics must be an array of strings"),
  handleValidationErrors,
];

const taskValidation = [
  param("taskId").isMongoId().withMessage("Invalid task ID"),
  body("completed")
    .isBoolean()
    .withMessage("completed must be true or false")
    .toBoolean(),
  handleValidationErrors,
];

router.use(protect);

router.get("/", getRoadmap);
router.post("/", generateValidation, generateUserRoadmap);
router.patch("/tasks/:taskId", taskValidation, updateRoadmapTask);

export default router;
