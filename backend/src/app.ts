import fs from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import type { AppConfig } from "./config/env.js";
import { createAuthController } from "./controllers/auth.controller.js";
import { createHealthController } from "./controllers/health.controller.js";
import { createPostController } from "./controllers/post.controller.js";
import { createAuthMiddleware } from "./middleware/auth.js";
import { createErrorHandler } from "./middleware/errorHandler.js";
import { createRateLimiters } from "./middleware/rateLimiters.js";
import type { DataRepository } from "./repositories/types.js";
import { createAuthRoutes } from "./routes/auth.routes.js";
import { createCommentRoutes, createPostRoutes } from "./routes/post.routes.js";
import { AuthService } from "./services/auth.service.js";
import { PostService } from "./services/post.service.js";
import { Errors } from "./utils/errors.js";

export function createApp(options: {
  repo: DataRepository;
  config: AppConfig;
  dbMode: "mongodb" | "memory-fallback";
  version?: string;
}): Express {
  const { repo, config, dbMode, version = "2.0.0" } = options;

  const app = express();
  app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        try {
          const parsed = new URL(origin);
          if (
            parsed.hostname === "localhost" ||
            parsed.hostname === "127.0.0.1" ||
            parsed.hostname.endsWith(".run.app")
          ) {
            callback(null, true);
            return;
          }
        } catch {
          // reject invalid origin
        }
        callback(Errors.forbidden("CORS origin not allowed"));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ extended: true, limit: "256kb" }));
  app.use(cookieParser());

  // Static uploaded/seeded images
  const imagesDir = path.resolve(process.cwd(), "backend/images");
  if (fs.existsSync(imagesDir)) {
    app.use("/images", express.static(imagesDir));
  }

  // Services, middleware, controllers
  const authService = new AuthService(repo, config);
  const postService = new PostService(repo);
  const authMiddleware = createAuthMiddleware(authService);
  const { authLimiter, writeLimiter } = createRateLimiters(
    config.nodeEnv === "test"
  );

  const authController = createAuthController(authService, config);
  const postController = createPostController(postService);
  const healthController = createHealthController(dbMode, version);

  // API Routes
  app.get("/api/health", healthController);
  app.use(
    "/api/auth",
    createAuthRoutes(authController, authMiddleware, authLimiter)
  );
  app.use(
    "/api/posts",
    createPostRoutes(postController, authMiddleware, writeLimiter)
  );
  app.use(
    "/api/comments",
    createCommentRoutes(postController, authMiddleware, writeLimiter)
  );

  app.use("/api", (_req, _res, next) => {
    next(Errors.notFound("API endpoint not found"));
  });

  // Serve Angular SPA build when present
  const browserDistDir = path.resolve(
    process.cwd(),
    "frontend/dist/travelhub/browser"
  );
  const legacyDistDir = path.resolve(process.cwd(), "frontend/dist/travelhub");
  const frontendDistDir = fs.existsSync(
    path.join(browserDistDir, "index.html")
  )
    ? browserDistDir
    : legacyDistDir;

  if (fs.existsSync(path.join(frontendDistDir, "index.html"))) {
    app.use(express.static(frontendDistDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(frontendDistDir, "index.html"));
    });
  }

  app.use(createErrorHandler(config.nodeEnv === "production"));

  return app;
}
