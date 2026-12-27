import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { body, param, validationResult } from "express-validator";
import protect from "../middleware/authMiddleware.js";
import { aiEvaluationLimiter } from "../middleware/rateLimiters.js";
import {
  uploadResume,
  getResumes,
  matchResume,
  deleteResume,
} from "../controllers/resumeController.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExt =
      path.extname(file.originalname || "").toLowerCase() === ".pdf";

    if (isPdfMime || isPdfExt) {
      return cb(null, true);
    }

    return cb(new Error("Only PDF files are allowed"));
  },
});

const handleUpload = (req, res, next) => {
  upload.single("resume")(req, res, (error) => {
    if (!error) return next();

    let message = "Resume upload failed";

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        message = "PDF must be 5 MB or smaller";
      } else if (error.code === "LIMIT_UNEXPECTED_FILE") {
        message = "Upload one PDF file in the resume field";
      } else {
        message = `Upload error: ${error.message}`;
      }
    } else if (error.message) {
      message = error.message;
    }

    return res.status(400).json({
      success: false,
      message,
      data: null,
    });
  });
};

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

const idValidation = [
  param("id").isMongoId().withMessage("Invalid resume ID"),
  handleValidationErrors,
];

const matchValidation = [
  param("id").isMongoId().withMessage("Invalid resume ID"),
  body("jobDescription")
    .isString()
    .withMessage("jobDescription must be a string")
    .trim()
    .isLength({ min: 20, max: 10000 })
    .withMessage("jobDescription must be between 20 and 10000 characters"),
  handleValidationErrors,
];

router.use(protect);

router.post("/", aiEvaluationLimiter, handleUpload, uploadResume);
router.get("/", getResumes);
router.post("/:id/match", aiEvaluationLimiter, matchValidation, matchResume);
router.delete("/:id", idValidation, deleteResume);

export default router;
