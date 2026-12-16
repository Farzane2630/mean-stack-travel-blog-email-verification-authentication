import crypto from "node:crypto";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .default("development")
    .pipe(z.enum(["development", "test", "production"])),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGO_URI: z.string().trim().optional().default(""),
  REQUIRE_DB: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .default("false")
    .pipe(z.enum(["true", "false", "1", "0", "yes", "no", ""]))
    .transform((v) => v === "true" || v === "1" || v === "yes"),
  JWT_SECRET: z.string().trim().optional().default(""),
  JWT_ACCESS_SECRET: z.string().trim().optional().default(""),
  JWT_REFRESH_SECRET: z.string().trim().optional().default(""),
  JWT_ACCESS_EXPIRES_IN: z.string().trim().default("15m"),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  CORS_ORIGINS: z.string().trim().optional().default(""),
  CLIENT_URL: z.string().trim().optional().default(""),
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

function deriveScopedSecret(masterSecret: string, purpose: string): string {
  return crypto
    .createHmac("sha256", masterSecret)
    .update(`travelhub:${purpose}`)
    .digest("hex");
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

  const resolvedAccessSecret =
    data.JWT_ACCESS_SECRET ||
    (data.JWT_SECRET ? deriveScopedSecret(data.JWT_SECRET, "access") : "");
  const resolvedRefreshSecret =
    data.JWT_REFRESH_SECRET ||
    (data.JWT_SECRET ? deriveScopedSecret(data.JWT_SECRET, "refresh") : "");

  if (data.NODE_ENV === "production" && data.REQUIRE_DB) {
    if (
      resolvedAccessSecret.length < 32 ||
      resolvedRefreshSecret.length < 32
    ) {
      throw new Error(
        "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (or JWT_SECRET) must be configured in production"
      );
    }
  }

  const jwtAccessSecret =
    resolvedAccessSecret || crypto.randomBytes(32).toString("hex");
  const jwtRefreshSecret =
    resolvedRefreshSecret || crypto.randomBytes(32).toString("hex");

  const originList = [
    ...data.CORS_ORIGINS.split(",").map((origin) => origin.trim()),
    data.CLIENT_URL,
  ].filter(Boolean);
  const corsOrigins = Array.from(new Set(originList));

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
