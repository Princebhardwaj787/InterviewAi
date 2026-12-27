import mongoose from "mongoose";

const parsedSchema = new mongoose.Schema(
  {
    skills: { type: [String], default: [] },
    projects: { type: [String], default: [] },
    experience: { type: [String], default: [] },
    education: { type: [String], default: [] },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    atsTips: { type: [String], default: [] },
  },
  { _id: false }
);

const resumeSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  originalName: {
    type: String,
    required: [true, "Original file name is required"],
    trim: true,
    maxlength: [255, "File name cannot exceed 255 characters"],
  },
  extractedText: {
    type: String,
    default: "",
    maxlength: [60000, "Extracted text cannot exceed 60000 characters"],
  },
  parsed: {
    type: parsedSchema,
    default: () => ({}),
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Resume = mongoose.model("Resume", resumeSchema);

export default Resume;
