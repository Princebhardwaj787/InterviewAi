import mongoose from "mongoose";

const companySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Company name is required"],
    unique: true,
    trim: true,
  },
  slug: {
    type: String,
    required: [true, "Company slug is required"],
    unique: true,
    lowercase: true,
    trim: true,
  },
  description: {
    type: String,
    default: "",
    trim: true,
  },
  focusTopics: {
    type: [String],
    default: [],
  },
  rounds: {
    type: [String],
    default: [],
  },
  difficultyBias: {
    type: String,
    enum: ["easy", "medium", "hard"],
    default: "medium",
  },
  tips: {
    type: [String],
    default: [],
  },
});

const Company = mongoose.model("Company", companySchema);

export default Company;
