import mongoose from "mongoose";

const taskSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
    trim: true,
  },
  completed: {
    type: Boolean,
    default: false,
  },
  completedAt: {
    type: Date,
    default: null,
  },
});

const resourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      default: "article",
      trim: true,
    },
  },
  { _id: false }
);

const weekSchema = new mongoose.Schema({
  week: {
    type: Number,
    required: true,
    min: 1,
  },
  theme: {
    type: String,
    default: "",
    trim: true,
  },
  goals: {
    type: [String],
    default: [],
  },
  topics: {
    type: [String],
    default: [],
  },
  resources: {
    type: [resourceSchema],
    default: [],
  },
  tasks: {
    type: [taskSchema],
    default: [],
  },
});

const roadmapSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    targetRole: {
      type: String,
      required: true,
      trim: true,
    },
    weeks: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    weakTopics: {
      type: [String],
      default: [],
    },
    weeklyPlan: {
      type: [weekSchema],
      default: [],
    },
  },
  { timestamps: true }
);

const Roadmap = mongoose.model("Roadmap", roadmapSchema);

export default Roadmap;
