import mongoose from "mongoose";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { MemoryRepository } from "./repositories/memory.repository.js";
import { MongooseRepository } from "./repositories/mongoose.repository.js";
import type { DataRepository } from "./repositories/types.js";

async function bootstrap(): Promise<void> {
  mongoose.set("bufferCommands", false);

  let repo: DataRepository;
  let dbMode: "mongodb" | "memory-fallback" = "memory-fallback";

  if (env.mongoUri) {
    try {
      await mongoose.connect(env.mongoUri, {
        serverSelectionTimeoutMS: 4000,
      });
      repo = new MongooseRepository();
      dbMode = "mongodb";
      console.log("[TravelHub] Connected to MongoDB");
    } catch (error) {
      if (env.requireDb) {
        console.error("[TravelHub] Failed to connect to required MongoDB:", error);
        process.exit(1);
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

  app.listen(env.port, "0.0.0.0", () => {
    console.log(
      `[TravelHub] Server listening on http://0.0.0.0:${env.port} (${dbMode})`
    );
  });
}

bootstrap().catch((err) => {
  console.error("[TravelHub] Fatal startup error:", err);
  process.exit(1);
});
