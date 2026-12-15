import rateLimit from "express-rate-limit";

export function createRateLimiters(isTest: boolean) {
  const skip = () => isTest;

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    skip,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many authentication attempts. Please try again shortly.",
      },
    },
  });

  const writeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    skip,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many write requests. Please slow down and try again.",
      },
    },
  });

  return { authLimiter, writeLimiter };
}
