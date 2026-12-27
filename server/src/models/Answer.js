import mongoose from "mongoose";

const answerSchema = new mongoose.Schema({
  interview: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Interview",
    required: true,
    index: true,
  },
  question: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Question",
    required: true,
  },
  answerText: {
    type: String,
    default: "",
    trim: true,
    maxlength: [10000, "Answer cannot exceed 10000 characters"],
  },
  timeTaken: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
  },
  evaluation: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
});

answerSchema.index({ interview: 1, question: 1 }, { unique: true });

const Answer = mongoose.model("Answer", answerSchema);

export default Answer;
