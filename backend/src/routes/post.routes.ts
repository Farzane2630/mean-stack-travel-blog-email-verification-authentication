import { Router } from "express";
import type { RequestHandler } from "express";
import type { createPostController } from "../controllers/post.controller.js";
import type { createAuthMiddleware } from "../middleware/auth.js";
import {
  imageUpload,
  verifyUploadedImageSignature,
} from "../middleware/upload.js";

export function createPostRoutes(
  controller: ReturnType<typeof createPostController>,
  authMiddleware: ReturnType<typeof createAuthMiddleware>,
  writeLimiter: RequestHandler
): Router {
  const router = Router();

  router.get("/", authMiddleware.optionalAuth, controller.listPosts);
  router.get("/:slug", authMiddleware.optionalAuth, controller.getPostBySlug);

  router.post(
    "/upload-cover",
    authMiddleware.requireAuth,
    authMiddleware.requireRole("author", "admin"),
    writeLimiter,
    imageUpload.single("image"),
    verifyUploadedImageSignature,
    controller.uploadCoverImage
  );

  router.post(
    "/",
    authMiddleware.requireAuth,
    authMiddleware.requireRole("author", "admin"),
    writeLimiter,
    controller.createPost
  );
  router.patch(
    "/:id",
    authMiddleware.requireAuth,
    writeLimiter,
    controller.updatePost
  );
  router.delete(
    "/:id",
    authMiddleware.requireAuth,
    writeLimiter,
    controller.deletePost
  );

  router.post(
    "/:id/like",
    authMiddleware.requireAuth,
    writeLimiter,
    controller.toggleLike
  );
  router.post(
    "/:id/bookmark",
    authMiddleware.requireAuth,
    writeLimiter,
    controller.toggleBookmark
  );

  router.get("/:id/comments", authMiddleware.optionalAuth, controller.listComments);
  router.post(
    "/:id/comments",
    authMiddleware.requireAuth,
    writeLimiter,
    controller.createComment
  );

  return router;
}

export function createCommentRoutes(
  controller: ReturnType<typeof createPostController>,
  authMiddleware: ReturnType<typeof createAuthMiddleware>,
  writeLimiter: RequestHandler
): Router {
  const router = Router();
  router.delete(
    "/:commentId",
    authMiddleware.requireAuth,
    writeLimiter,
    controller.deleteComment
  );
  return router;
}
