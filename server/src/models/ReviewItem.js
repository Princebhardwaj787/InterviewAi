import mongoose from "mongoose";

const reviewItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Question",
      required: true,
    },
    interview: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Interview",
      default: null,
    },
    questionText: {
      type: String,
      required: true,
      trim: true,
    },
    topic: {
      type: String,
      default: "General",
      trim: true,
    },
    idealPoints: {
      type: [String],
      default: [],
    },
    lastScore: {
      type: Number,
      default: null,
    },
    easeFactor: {
      type: Number,
      default: 2.5,
      min: 1.3,
    },
    step: {
      type: Number,
      default: 0,
      min: 0,
      max: 3,
    },
    interval: {
      type: Number,
      default: 1,
      min: 1,
    },
    repetitions: {
      type: Number,
      default: 0,
      min: 0,
    },
    lapses: {
      type: Number,
      default: 0,
      min: 0,
    },
    dueDate: {
      type: Date,
      required: true,
      index: true,
    },
    lastReviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

reviewItemSchema.index({ user: 1, question: 1 }, { unique: true });
reviewItemSchema.index({ user: 1, dueDate: 1 });

const ReviewItem = mongoose.model("ReviewItem", reviewItemSchema);

export default ReviewItem;
