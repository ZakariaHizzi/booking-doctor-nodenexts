import { rateLimit } from "express-rate-limit";

// General API limiter: applies to every route mounted after it.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 300, // 300 requests per IP per window
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." },
});

// Stricter limiter for authentication endpoints to slow down brute-force attacks.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20, // 20 attempts per IP per window
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true, // only count failed attempts
  message: { message: "Too many attempts, please try again later." },
});
