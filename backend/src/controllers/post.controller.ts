import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import type { PostService } from "../services/post.service.js";
import { Errors } from "../utils/errors.js";
import {
  CreateCommentSchema,
  CreatePostSchema,
  ListPostsQuerySchema,
  UpdatePostSchema,
} from "../validators/schemas.js";

export function createPostController(postService: PostService) {
  return {
    async listPosts(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        const query = ListPostsQuerySchema.parse(req.query);
        const result = await postService.listPosts(query, req.actor);
        res.status(200).json({
          success: true,
          data: result.items,
          meta: {
            page: result.page,
            limit: result.limit,
            total: result.total,
            totalPages: result.totalPages,
          },
        });
      } catch (error) {
        next(error);
      }
    },

    async getPostBySlug(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        const slug = String(req.params.slug ?? "").trim();
        if (!slug) {
          throw Errors.validation("Story slug is required");
        }
        const viewerKey = req.actor?.userId ?? req.ip ?? "anon";
        const post = await postService.getPostBySlug(
          slug,
          req.actor,
          viewerKey
        );
        res.status(200).json({
          success: true,
          data: post,
        });
      } catch (error) {
        next(error);
      }
    },

    async createPost(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) throw Errors.unauthorized();
        const input = CreatePostSchema.parse(req.body);
        const post = await postService.createPost(req.actor, input);
        res.status(201).json({
          success: true,
          data: post,
        });
      } catch (error) {
        next(error);
      }
    },

    async updatePost(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) throw Errors.unauthorized();
        const postId = String(req.params.id ?? "").trim();
        const input = UpdatePostSchema.parse(req.body);
        const post = await postService.updatePost(postId, req.actor, input);
        res.status(200).json({
          success: true,
          data: post,
        });
      } catch (error) {
        next(error);
      }
    },

    async deletePost(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) throw Errors.unauthorized();
        const postId = String(req.params.id ?? "").trim();
        await postService.deletePost(postId, req.actor);
        res.status(200).json({
          success: true,
          data: { deleted: true },
        });
      } catch (error) {
        next(error);
      }
    },

    async toggleLike(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) throw Errors.unauthorized();
        const postId = String(req.params.id ?? "").trim();
        const result = await postService.toggleLike(postId, req.actor);
        res.status(200).json({
          success: true,
          data: result,
        });
      } catch (error) {
        next(error);
      }
    },

    async toggleBookmark(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) throw Errors.unauthorized();
        const postId = String(req.params.id ?? "").trim();
        const result = await postService.toggleBookmark(postId, req.actor);
        res.status(200).json({
          success: true,
          data: result,
        });
      } catch (error) {
        next(error);
      }
    },

    async listComments(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        const postId = String(req.params.id ?? "").trim();
        const comments = await postService.listComments(postId, req.actor);
        res.status(200).json({
          success: true,
          data: comments,
        });
      } catch (error) {
        next(error);
      }
    },

    async createComment(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) throw Errors.unauthorized();
        const postId = String(req.params.id ?? "").trim();
        const input = CreateCommentSchema.parse(req.body);
        const comment = await postService.addComment(
          postId,
          req.actor,
          input.body
        );
        res.status(201).json({
          success: true,
          data: comment,
        });
      } catch (error) {
        next(error);
      }
    },

    async deleteComment(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) throw Errors.unauthorized();
        const commentId = String(req.params.commentId ?? "").trim();
        await postService.deleteComment(commentId, req.actor);
        res.status(200).json({
          success: true,
          data: { deleted: true },
        });
      } catch (error) {
        next(error);
      }
    },

    async uploadCoverImage(
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ) {
      try {
        if (!req.actor) throw Errors.unauthorized();
        if (!req.file) {
          throw Errors.validation("Image file is required");
        }
        res.status(201).json({
          success: true,
          data: {
            url: `/images/${req.file.filename}`,
          },
        });
      } catch (error) {
        next(error);
      }
    },
  };
}
