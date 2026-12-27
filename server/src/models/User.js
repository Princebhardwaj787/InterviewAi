import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const badgeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    earnedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Name is required"],
    trim: true,
    maxlength: [100, "Name cannot exceed 100 characters"],
  },
  email: {
    type: String,
    required: [true, "Email is required"],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, "Password is required"],
    minlength: [6, "Password must be at least 6 characters"],
    select: false,
  },
  role: {
    type: String,
    enum: ["student", "tpo", "admin"],
    default: "student",
  },
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Organization",
    default: null,
    index: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  xp: {
    type: Number,
    default: 0,
    min: 0,
    index: true,
  },
  level: {
    type: Number,
    default: 1,
    min: 1,
  },
  currentStreak: {
    type: Number,
    default: 0,
    min: 0,
  },
  longestStreak: {
    type: Number,
    default: 0,
    min: 0,
  },
  lastActiveDate: {
    type: Date,
    default: null,
  },
  badges: {
    type: [badgeSchema],
    default: [],
  },
  weeklyXp: {
    type: Number,
    default: 0,
    min: 0,
  },
  weekKey: {
    type: String,
    default: null,
  },
  emailPreferences: {
    weeklySummary: {
      type: Boolean,
      default: true,
    },
    reviewReminder: {
      type: Boolean,
      default: true,
    },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.password;
    return ret;
  },
});

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ role: 1, organization: 1 });

const User = mongoose.model("User", userSchema);

export default User;
