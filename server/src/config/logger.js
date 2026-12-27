import pino from "pino";
import pinoHttp from "pino-http";

let logger;

if (process.env.NODE_ENV === "production") {
  logger = pino({ level: "info" });
} else {
  logger = pino({ level: "debug" });
}

export const pinoHttpInstance = pinoHttp({
  logger,
  genReqId: () => Math.random().toString(36).substring(2, 15),
  errorLikeComponents: ["statusCode"],
});

export default logger;