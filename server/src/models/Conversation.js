import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ["interviewer", "candidate"],
    required: true,
  },
  content: {
    type: String,
    required: true,
    trim: true,
    maxlength: [5000, "Message cannot exceed 5000 characters"],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const reportSchema = new mongoose.Schema(
  {
    overallScore: { type: Number, default: 0 },
    communicationScore: { type: Number, default: 0 },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    hiringRecommendation: { type: String, default: "" },
    summary: { type: String, default: "" },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  interview: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Interview",
    default: null,
  },
  messages: {
    type: [messageSchema],
    default: [],
  },
  totalQuestions: {
    type: Number,
    default: 5,
    min: 1,
    max: 10,
  },
  questionIndex: {
    type: Number,
    default: 0,
    min: 0,
  },
  followUpCount: {
    type: Number,
    default: 0,
    min: 0,
    max: 2,
  },
  allQuestionsAsked: {
    type: Boolean,
    default: false,
  },
  status: {
    type: String,
    enum: ["in-progress", "completed"],
    default: "in-progress",
  },
  report: {
    type: reportSchema,
    default: null,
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

const Conversation = mongoose.model("Conversation", conversationSchema);

export default Conversation;
