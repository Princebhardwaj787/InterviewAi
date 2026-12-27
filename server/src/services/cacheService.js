import NodeCache from "node-cache";
import Redis from "ioredis";

let redisClient = null;
const memoryCache = new NodeCache({ stdTTL: 300, checkperiod: 600 });

if (process.env.REDIS_URL) {
  try {
    redisClient = new Redis(process.env.REDIS_URL);
    redisClient.on("error", (err) => console.error("Redis error:", err.message));
  } catch (err) {
    console.warn("Redis connection failed, using in-memory cache:", err.message);
    redisClient = null;
  }
}

export const cacheGet = async (key) => {
  if (redisClient) {
    try {
      const value = await redisClient.get(key);
      return value ? JSON.parse(value) : null;
    } catch {
      return memoryCache.get(key) || null;
    }
  }
  return memoryCache.get(key) || null;
};

export const cacheSet = async (key, value, ttl = 300) => {
  if (redisClient) {
    try {
      await redisClient.setex(key, ttl, JSON.stringify(value));
      return;
    } catch {
      // fall through to memory cache
    }
  }
  memoryCache.set(key, value, ttl);
};

export const cacheDel = async (key) => {
  if (redisClient) {
    try {
      await redisClient.del(key);
    } catch {
      // fall through
    }
  }
  memoryCache.del(key);
};

export const cacheFlush = async () => {
  if (redisClient) {
    try {
      await redisClient.flushall();
    } catch {
      // fall through
    }
  }
  memoryCache.flushAll();
};