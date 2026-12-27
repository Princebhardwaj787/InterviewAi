import { rateLimit } from "express-rate-limit";
import NodeCache from "node-cache";

const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

const isDev = process.env.NODE_ENV !== "production";

export const apiLimiter = (req, res, next) => {
  if (isDev) return next();

  const key = req.ip || "unknown";
  const hit = cache.get(key);

  if (hit && hit >= 1000) {
    return res.status(429).set("Retry-After", "60").json({
      success: false,
      message: "Too many requests from this IP, please try again later.",
      data: null,
    });
  }

  cache.set(key, (hit || 0) + 1);
  next();
};

export const authLimiter = (req, res, next) => {
  if (isDev) return next();

  const key = req.ip || "unknown";
  const hit = cache.get(key);

  if (hit && hit >= 100) {
    return res.status(429).set("Retry-After", "60").json({
      success: false,
      message: "Too many authentication attempts, please try again later.",
      data: null,
    });
  }

  cache.set(key, (hit || 0) + 1);
  next();
};

export const aiEvaluationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isDev ? 1000 : 10,
  message: "Too many answer evaluations, please try again later.",
});

export const conversationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isDev ? 1000 : 30,
  message: "Too many conversation requests, please try again later.",
});