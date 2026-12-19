import { spawn } from "node:child_process";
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
import { UPLOAD_DIR } from "./middleware/upload.js";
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
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      if (config.corsOrigins.includes(origin)) {
        callback(null, { origin: true, credentials: true });
        return;
      }
      try {
        const parsed = new URL(origin);
        const reqHost = String(
          req.headers["x-forwarded-host"] || req.headers.host || ""
        );
        if (
          (reqHost && parsed.host === reqHost) ||
          parsed.hostname === "localhost" ||
          parsed.hostname === "127.0.0.1" ||
          parsed.hostname.endsWith(".run.app")
        ) {
          callback(null, { origin: true, credentials: true });
          return;
        }
      } catch {
        // reject invalid origin
      }
      callback(Errors.forbidden("CORS origin not allowed"));
    })
  );

  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ extended: true, limit: "256kb" }));
  app.use(cookieParser());

  // Static uploaded/seeded images
  if (fs.existsSync(UPLOAD_DIR)) {
    app.use("/images", express.static(UPLOAD_DIR));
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
    createAuthRoutes(authController, authMiddleware, authLimiter, writeLimiter)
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

  // Serve Angular SPA build when present (non-serverless environments)
  if (process.env.VERCEL !== "1") {
    const browserDistDir = path.resolve(
      process.cwd(),
      "frontend/dist/travelhub/browser"
    );
    const legacyDistDir = path.resolve(process.cwd(), "frontend/dist/travelhub");

    const resolveFrontendDir = (): string | null => {
      if (fs.existsSync(path.join(browserDistDir, "index.html"))) {
        return browserDistDir;
      }
      if (fs.existsSync(path.join(legacyDistDir, "index.html"))) {
        return legacyDistDir;
      }
      return null;
    };

    let staticHandler: express.RequestHandler | null = null;
    let resolvedDir: string | null = null;
    let buildingFrontend = false;

    const frontendPackageJson = path.resolve(
      process.cwd(),
      "frontend/package.json"
    );
    const canAutoBuildFrontend =
      config.nodeEnv === "development" && fs.existsSync(frontendPackageJson);

    const ensureFrontendBuild = (): void => {
      if (buildingFrontend || !canAutoBuildFrontend) return;
      buildingFrontend = true;
      const child = spawn("npm", ["--prefix", "frontend", "run", "build"], {
        stdio: "ignore",
        detached: false,
      });
      child.on("exit", () => {
        buildingFrontend = false;
      });
      child.on("error", () => {
        buildingFrontend = false;
      });
    };

    app.use((req, res, next) => {
      if (!resolvedDir) {
        resolvedDir = resolveFrontendDir();
        if (resolvedDir) {
          staticHandler = express.static(resolvedDir);
        }
      }
      if (staticHandler) {
        staticHandler(req, res, next);
        return;
      }
      next();
    });

    app.get("*", (_req, res) => {
      if (!resolvedDir) {
        resolvedDir = resolveFrontendDir();
      }
      if (resolvedDir) {
        res.sendFile(path.join(resolvedDir, "index.html"));
        return;
      }
      if (canAutoBuildFrontend) {
        ensureFrontendBuild();
        res
          .status(200)
          .set("Content-Type", "text/html; charset=utf-8")
          .send(
            '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="2"><title>TravelHub</title></head><body style="font-family:system-ui,sans-serif;padding:2rem;color:#1C1917;background:#FAF8F5">Building TravelHub frontend… refreshing automatically.</body></html>'
          );
        return;
      }
      res.status(200).json({
        success: true,
        data: {
          service: "travelhub-api",
          status: "ok",
          health: "/api/health",
        },
      });
    });
  }

  app.use(createErrorHandler(config.nodeEnv === "production"));

  return app;
}
