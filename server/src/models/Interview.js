import mongoose from "mongoose";

const interviewSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  role: {
    type: String,
    required: true,
    enum: ["frontend", "backend", "fullstack", "dsa", "hr"],
  },
  difficulty: {
    type: String,
    required: true,
    enum: ["easy", "medium", "hard"],
  },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Company",
    default: null,
  },
  mode: {
    type: String,
    enum: ["standard", "adaptive", "weak-topics", "resume-based", "conversation"],
    default: "standard",
  },
  targetCount: {
    type: Number,
    default: null,
  },
  currentDifficulty: {
    type: String,
    enum: ["easy", "medium", "hard"],
    default: null,
  },
  lastDifficultyChange: {
    type: String,
    enum: ["up", "down", null],
    default: null,
  },
  questions: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
  ],
  status: {
    type: String,
    enum: ["in-progress", "completed"],
    default: "in-progress",
  },
  overallScore: {
    type: Number,
    default: null,
  },
  xpAwarded: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  completedAt: {
    type: Date,
    default: null,
  },
});

const Interview = mongoose.model("Interview", interviewSchema);

export default Interview;
