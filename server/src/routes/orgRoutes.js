import { Router } from "express";
import { body, param, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import {
  requireRole,
  requireOrganization,
} from "../middleware/roleMiddleware.js";
import {
  joinOrganization,
  getMyOrganization,
  getOrgStats,
  listOrgStudents,
  getOrgStudentDetail,
  exportOrgCsv,
  getOrgTopics,
} from "../controllers/orgController.js";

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

const joinValidation = [
  body("code")
    .isString()
    .withMessage("Organization code must be a string")
    .trim()
    .isLength({ min: 3, max: 20 })
    .withMessage("Organization code must be 3 to 20 characters"),
  handleValidationErrors,
];

const studentIdValidation = [
  param("id").isMongoId().withMessage("Invalid student ID"),
  handleValidationErrors,
];

router.use(protect);

router.post("/join", joinValidation, joinOrganization);
router.get("/me", getMyOrganization);

router.use(requireRole("tpo"), requireOrganization);

router.get("/stats", getOrgStats);
router.get("/topics", getOrgTopics);
router.get("/export.csv", exportOrgCsv);
router.get("/students", listOrgStudents);
router.get("/students/:id", studentIdValidation, getOrgStudentDetail);

export default router;
