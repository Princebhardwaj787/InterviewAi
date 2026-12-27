import mongoose from "mongoose";

const evaluationSchema = new mongoose.Schema(
  {
    score: { type: Number, default: 0 },
    clarity: { type: Number, default: 0 },
    technicalDepth: { type: Number, default: 0 },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    idealAnswer: { type: String, default: "" },
  },
  { _id: false }
);

const dailyChallengeAttemptSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  dateKey: {
    type: String,
    required: true,
  },
  question: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Question",
    required: true,
  },
  answerText: {
    type: String,
    default: "",
    maxlength: 5000,
  },
  evaluation: {
    type: evaluationSchema,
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
});

dailyChallengeAttemptSchema.index({ user: 1, dateKey: 1 }, { unique: true });

const DailyChallengeAttempt = mongoose.model(
  "DailyChallengeAttempt",
  dailyChallengeAttemptSchema
);

export default DailyChallengeAttempt;
