import mongoose from "mongoose";

const questionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: [true, "Question text is required"],
    trim: true,
  },
  role: {
    type: String,
    required: [true, "Role is required"],
    enum: ["frontend", "backend", "fullstack", "dsa", "hr"],
  },
  difficulty: {
    type: String,
    required: [true, "Difficulty is required"],
    enum: ["easy", "medium", "hard"],
  },
  type: {
    type: String,
    required: [true, "Question type is required"],
    enum: ["theory", "coding"],
    default: "theory",
  },
  topic: {
    type: String,
    required: [true, "Topic is required"],
    trim: true,
  },
  idealPoints: {
    type: [String],
    default: [],
  },
  source: {
    type: String,
    enum: ["seed", "ai", "admin"],
    default: "seed",
  },
});

questionSchema.index({ role: 1, difficulty: 1 });
questionSchema.index({ text: 1, role: 1 }, { unique: true });
questionSchema.index({ topic: 1 });
questionSchema.index({ source: 1 });

const Question = mongoose.model("Question", questionSchema);

export default Question;
