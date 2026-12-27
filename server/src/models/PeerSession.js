import mongoose from "mongoose";

export const PEER_ROLES = ["frontend", "backend", "fullstack", "dsa", "hr"];
export const PEER_STATUSES = ["open", "scheduled", "live", "completed"];

const ratingsSchema = new mongoose.Schema(
  {
    communication: { type: Number, min: 1, max: 5, required: true },
    technical: { type: Number, min: 1, max: 5, required: true },
    confidence: { type: Number, min: 1, max: 5, required: true },
  },
  { _id: false }
);

const feedbackSchema = new mongoose.Schema(
  {
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ratings: {
      type: ratingsSchema,
      required: true,
    },
    comments: {
      type: String,
      default: "",
      trim: true,
      maxlength: [1000, "Comments cannot exceed 1000 characters"],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const peerSessionSchema = new mongoose.Schema({
  host: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  guest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true,
  },
  scheduledAt: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: PEER_STATUSES,
    default: "open",
    index: true,
  },
  roomCode: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  role: {
    type: String,
    enum: PEER_ROLES,
    required: true,
  },
  notes: {
    type: String,
    default: "",
    trim: true,
    maxlength: [1000, "Notes cannot exceed 1000 characters"],
  },
  feedback: {
    type: [feedbackSchema],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

peerSessionSchema.index({ status: 1, scheduledAt: 1 });

const PeerSession = mongoose.model("PeerSession", peerSessionSchema);

export default PeerSession;
