import Resume from "../models/Resume.js";
import { analyzeResume, matchJD } from "../services/aiService.js";
import { extractTextFromPdf } from "../services/pdfService.js";

const MIN_RESUME_TEXT_LENGTH = 30;

export const uploadResume = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Attach a PDF file in the resume field",
        data: null,
      });
    }

    let extractedText = "";

    try {
      extractedText = await extractTextFromPdf(req.file.buffer);
    } catch {
      return res.status(400).json({
        success: false,
        message: "Could not read this PDF. Make sure the file is a valid PDF document.",
        data: null,
      });
    }

    if (extractedText.replace(/\s/g, "").length < MIN_RESUME_TEXT_LENGTH) {
      return res.status(400).json({
        success: false,
        message:
          "No readable text found in this PDF. It may be a scanned image or an empty file. Upload a text-based PDF.",
        data: null,
      });
    }

    const parsed = await analyzeResume(extractedText);
    const originalName =
      typeof req.file.originalname === "string" && req.file.originalname.trim()
        ? req.file.originalname.trim().slice(0, 255)
        : "resume.pdf";

    const resume = await Resume.create({
      user: req.user._id,
      originalName,
      extractedText: extractedText.slice(0, 50000),
      parsed,
    });

    const resumeJson = resume.toObject();
    delete resumeJson.extractedText;

    return res.status(201).json({
      success: true,
      message: "Resume uploaded and analyzed successfully",
      data: { resume: resumeJson },
    });
  } catch (error) {
    next(error);
  }
};

export const getResumes = async (req, res, next) => {
  try {
    const resumes = await Resume.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .select("-extractedText");

    return res.status(200).json({
      success: true,
      message: "Resumes retrieved successfully",
      data: { resumes },
    });
  } catch (error) {
    next(error);
  }
};

export const matchResume = async (req, res, next) => {
  try {
    const jobDescription =
      typeof req.body?.jobDescription === "string"
        ? req.body.jobDescription.trim()
        : "";

    if (jobDescription.length < 20) {
      return res.status(400).json({
        success: false,
        message: "Job description must be at least 20 characters",
        data: null,
      });
    }

    const resume = await Resume.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found",
        data: null,
      });
    }

    const match = await matchJD({
      resumeText: resume.extractedText,
      jobDescription,
    });

    return res.status(200).json({
      success: true,
      message: "Job description matched successfully",
      data: {
        match,
        resumeId: resume._id,
        resumeName: resume.originalName,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: "Resume not found",
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Resume deleted successfully",
      data: { id: resume._id },
    });
  } catch (error) {
    next(error);
  }
};
