import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import authRoutes from "./routes/authRoutes.js";
import interviewRoutes from "./routes/interviewRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import companyRoutes from "./routes/companyRoutes.js";
import resumeRoutes from "./routes/resumeRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import gamificationRoutes from "./routes/gamificationRoutes.js";
import leaderboardRoutes from "./routes/leaderboardRoutes.js";
import dailyChallengeRoutes from "./routes/dailyChallengeRoutes.js";
import peerRoutes from "./routes/peerRoutes.js";
import roadmapRoutes from "./routes/roadmapRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import orgRoutes from "./routes/orgRoutes.js";
import errorHandler from "./middleware/errorHandler.js";
import sanitizeInput from "./middleware/sanitizeInput.js";
import { apiLimiter, authLimiter } from "./middleware/rateLimiters.js";
import { pinoHttpInstance } from "./config/logger.js";
import mongoose from "mongoose";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const error = new Error("CORS policy: origin not allowed");
      error.statusCode = 403;
      return callback(error);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(pinoHttpInstance);
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));
app.use(sanitizeInput);

app.get("/api/health", async (_req, res) => {
  const dbState = mongoose.connection.readyState;
  const isDbOk = dbState === 1;

  return res.status(isDbOk ? 200 : 503).json({
    success: isDbOk,
    message: isDbOk ? "InterviewAI API is running" : "Database unavailable",
    data: {
      status: isDbOk ? "ok" : "error",
      timestamp: new Date().toISOString(),
      db: isDbOk ? "connected" : "disconnected",
    },
  });
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/resumes", resumeRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/gamification", gamificationRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/daily-challenge", dailyChallengeRoutes);
app.use("/api/peer", peerRoutes);
app.use("/api/roadmap", roadmapRoutes);
app.use("/api/review", reviewRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/org", orgRoutes);

// Serve built client static files (production)
if (process.env.NODE_ENV === "production") {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const clientDist = path.resolve(__dirname, "../client/dist");
  app.use(express.static(clientDist));

  // SPA fallback — send index.html for non-API routes
  app.use((req, res, next) => {
    if (!req.path.startsWith("/api")) {
      res.sendFile(path.join(clientDist, "index.html"));
    } else {
      next();
    }
  });
}

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    data: null,
  });
});

app.use(errorHandler);

export default app;