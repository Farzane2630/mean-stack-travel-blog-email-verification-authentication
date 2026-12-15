import crypto from "node:crypto";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGO_URI: z.string().trim().optional().default(""),
  REQUIRE_DB: z
    .enum(["true", "false"])
    .optional()
    .default("false")
    .transform((v) => v === "true"),
  JWT_ACCESS_SECRET: z.string().trim().optional().default(""),
  JWT_REFRESH_SECRET: z.string().trim().optional().default(""),
  JWT_ACCESS_EXPIRES_IN: z.string().trim().default("15m"),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  CORS_ORIGINS: z.string().trim().optional().default(""),
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  mongoUri: string;
  requireDb: boolean;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshExpiresDays: number;
  corsOrigins: string[];
}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;
  if (data.REQUIRE_DB && !data.MONGO_URI) {
    throw new Error("MONGO_URI is required when REQUIRE_DB=true");
  }

  if (data.NODE_ENV === "production" && data.REQUIRE_DB) {
    if (data.JWT_ACCESS_SECRET.length < 32 || data.JWT_REFRESH_SECRET.length < 32) {
      throw new Error(
        "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be at least 32 characters in production"
      );
    }
  }

  const jwtAccessSecret =
    data.JWT_ACCESS_SECRET || crypto.randomBytes(32).toString("hex");
  const jwtRefreshSecret =
    data.JWT_REFRESH_SECRET || crypto.randomBytes(32).toString("hex");

  const corsOrigins = data.CORS_ORIGINS
    ? data.CORS_ORIGINS.split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [];

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    mongoUri: data.MONGO_URI,
    requireDb: data.REQUIRE_DB,
    jwtAccessSecret,
    jwtRefreshSecret,
    jwtAccessExpiresIn: data.JWT_ACCESS_EXPIRES_IN,
    jwtRefreshExpiresDays: data.JWT_REFRESH_EXPIRES_DAYS,
    corsOrigins,
  };
}

export const env = loadConfig();
