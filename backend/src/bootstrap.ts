import type { Express } from "express";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { MemoryRepository } from "./repositories/memory.repository.js";
import { MongooseRepository } from "./repositories/mongoose.repository.js";
import type { DataRepository } from "./repositories/types.js";

let appPromise: Promise<{
  app: Express;
  dbMode: "mongodb" | "memory-fallback";
}> | null = null;

async function initialize(): Promise<{
  app: Express;
  dbMode: "mongodb" | "memory-fallback";
}> {
  mongoose.set("bufferCommands", false);

  let repo: DataRepository;
  let dbMode: "mongodb" | "memory-fallback" = "memory-fallback";

  if (env.mongoUri) {
    try {
      if (mongoose.connection.readyState !== 1) {
        await mongoose.connect(env.mongoUri, {
          serverSelectionTimeoutMS: 4000,
        });
      }
      repo = new MongooseRepository();
      dbMode = "mongodb";
      console.log("[TravelHub] Connected to MongoDB");
    } catch (error) {
      const isAiStudioSandbox = Boolean(
        process.env.APPLET_ID || process.env.CONTROL_PLANE_PORT
      );
      if (env.requireDb && env.nodeEnv === "production" && !isAiStudioSandbox) {
        throw error;
      }
      console.warn(
        "[TravelHub] MongoDB unavailable, starting with seeded in-memory repository:",
        error instanceof Error ? error.message : String(error)
      );
      repo = new MemoryRepository(true);
    }
  } else {
    console.warn(
      "[TravelHub] MONGO_URI not configured; running with seeded in-memory repository"
    );
    repo = new MemoryRepository(true);
  }

  const app = createApp({ repo, config: env, dbMode });
  return { app, dbMode };
}

export function getApp(): Promise<{
  app: Express;
  dbMode: "mongodb" | "memory-fallback";
}> {
  if (!appPromise) {
    appPromise = initialize().catch((error) => {
      appPromise = null;
      throw error;
    });
  }
  return appPromise;
}
