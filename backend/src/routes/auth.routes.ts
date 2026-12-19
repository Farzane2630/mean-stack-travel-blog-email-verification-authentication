import { Router } from "express";
import type { RequestHandler } from "express";
import type { createAuthController } from "../controllers/auth.controller.js";
import type { createAuthMiddleware } from "../middleware/auth.js";
import { verifyCookieCsrf } from "../middleware/auth.js";
import {
  imageUpload,
  verifyUploadedImageSignature,
} from "../middleware/upload.js";

export function createAuthRoutes(
  controller: ReturnType<typeof createAuthController>,
  authMiddleware: ReturnType<typeof createAuthMiddleware>,
  authLimiter: RequestHandler,
  writeLimiter?: RequestHandler
): Router {
  const router = Router();
  const uploadLimiter = writeLimiter ?? authLimiter;

  router.post("/register", authLimiter, controller.register);
  router.post("/login", authLimiter, controller.login);
  router.post("/refresh", authLimiter, verifyCookieCsrf, controller.refresh);
  router.post("/logout", verifyCookieCsrf, controller.logout);
  router.get("/me", authMiddleware.requireAuth, controller.me);
  router.patch("/me", authMiddleware.requireAuth, controller.updateMe);
  router.post(
    "/upload-avatar",
    authMiddleware.requireAuth,
    uploadLimiter,
    imageUpload.single("image"),
    verifyUploadedImageSignature,
    controller.uploadAvatar
  );

  return router;
}
