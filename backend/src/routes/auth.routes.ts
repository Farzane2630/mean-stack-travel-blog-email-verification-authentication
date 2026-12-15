import { Router } from "express";
import type { RequestHandler } from "express";
import type { createAuthController } from "../controllers/auth.controller.js";
import type { createAuthMiddleware } from "../middleware/auth.js";
import { verifyCookieCsrf } from "../middleware/auth.js";

export function createAuthRoutes(
  controller: ReturnType<typeof createAuthController>,
  authMiddleware: ReturnType<typeof createAuthMiddleware>,
  authLimiter: RequestHandler
): Router {
  const router = Router();

  router.post("/register", authLimiter, controller.register);
  router.post("/login", authLimiter, controller.login);
  router.post("/refresh", authLimiter, verifyCookieCsrf, controller.refresh);
  router.post("/logout", verifyCookieCsrf, controller.logout);
  router.get("/me", authMiddleware.requireAuth, controller.me);
  router.patch("/me", authMiddleware.requireAuth, controller.updateMe);

  return router;
}
