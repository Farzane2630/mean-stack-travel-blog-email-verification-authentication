import type { BudgetTier, PostStatus } from "../models/travelPost.model.js";
import type { UserRole } from "../models/user.model.js";
import type {
  CommentRecord,
  DataRepository,
  PaginatedResult,
  PostListFilter,
  TravelPostRecord,
  UpdatePostInput,
} from "../repositories/types.js";
import { Errors } from "../utils/errors.js";
import {
  computeDurationDays,
  computeReadTimeMinutes,
  normalizeTags,
  slugifyTitle,
} from "../utils/postMetrics.js";

export interface AuthActor {
  userId: string;
  role: UserRole;
}

export function canEditPost(post: TravelPostRecord, actor: AuthActor): boolean {
  return actor.role === "admin" || post.authorId === actor.userId;
}

export function canViewPost(
  post: TravelPostRecord,
  actor?: AuthActor
): boolean {
  if (post.status === "published") return true;
  if (!actor) return false;
  return actor.role === "admin" || post.authorId === actor.userId;
}

export function buildPostListFilter(
  query: {
    page: number;
    limit: number;
    q?: string;
    country?: string;
    tag?: string;
    budgetTier?: BudgetTier;
    authorId?: string;
    status?: PostStatus | "all";
    bookmarked?: boolean;
  },
  actor?: AuthActor
): PostListFilter {
  let statuses: PostStatus[] = ["published"];
  let scopedAuthorId = query.authorId;

  if (query.status && query.status !== "published") {
    if (!actor) {
      throw Errors.unauthorized("Sign in to query non-published stories");
    }
    if (actor.role !== "admin") {
      // Authors can only view their own drafts/archived stories
      if (scopedAuthorId && scopedAuthorId !== actor.userId) {
        throw Errors.forbidden("You can only view your own drafts");
      }
      scopedAuthorId = actor.userId;
    }
    statuses =
      query.status === "all"
        ? ["draft", "published", "archived"]
        : [query.status];
  }

  let bookmarkedByUserId: string | undefined;
  if (query.bookmarked) {
    if (!actor) {
      throw Errors.unauthorized("Sign in to view saved stories");
    }
    bookmarkedByUserId = actor.userId;
  }

  return {
    page: query.page,
    limit: query.limit,
    q: query.q,
    country: query.country,
    tag: query.tag,
    budgetTier: query.budgetTier,
    authorId: scopedAuthorId,
    statuses,
    bookmarkedByUserId,
  };
}

const VIEW_DEDUP_TTL_MS = 15 * 60 * 1000;

export class PostService {
  private readonly recentViews = new Map<string, number>();

  constructor(private readonly repo: DataRepository) {}

  async generateUniqueSlug(
    title: string,
    excludePostId?: string
  ): Promise<string> {
    const base = slugifyTitle(title);
    let candidate = base;
    let suffix = 2;

    while (await this.repo.slugExists(candidate, excludePostId)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  private shouldRecordView(viewerKey: string, postId: string): boolean {
    const now = Date.now();
    // Bounded cleanup when cache grows
    if (this.recentViews.size > 2000) {
      for (const [k, expiry] of this.recentViews.entries()) {
        if (expiry <= now) this.recentViews.delete(k);
      }
    }

    const cacheKey = `${viewerKey}:${postId}`;
    const existingExpiry = this.recentViews.get(cacheKey);
    if (existingExpiry && existingExpiry > now) {
      return false;
    }
    this.recentViews.set(cacheKey, now + VIEW_DEDUP_TTL_MS);
    return true;
  }

  async listPosts(
    query: Parameters<typeof buildPostListFilter>[0],
    actor?: AuthActor
  ): Promise<PaginatedResult<TravelPostRecord>> {
    const filter = buildPostListFilter(query, actor);
    return this.repo.listPosts(filter, actor?.userId);
  }

  async getPostBySlug(
    slug: string,
    actor?: AuthActor,
    viewerKey = "anon"
  ): Promise<TravelPostRecord> {
    const post = await this.repo.findPostBySlug(slug, actor?.userId);
    if (!post || !canViewPost(post, actor)) {
      throw Errors.notFound("Travel story not found");
    }

    if (
      post.status === "published" &&
      this.shouldRecordView(viewerKey, post.id)
    ) {
      await this.repo.incrementPostView(post.id);
      post.viewsCount += 1;
    }

    return post;
  }

  async createPost(
    actor: AuthActor,
    input: {
      title: string;
      summary: string;
      contentMarkdown: string;
      coverImageUrl: string;
      country: string;
      city: string;
      region: string;
      coordinates?: { lat: number; lng: number };
      startDate: Date;
      endDate: Date;
      budgetTier: BudgetTier;
      tags: string[];
      status: PostStatus;
    }
  ): Promise<TravelPostRecord> {
    const slug = await this.generateUniqueSlug(input.title);
    const durationDays = computeDurationDays(input.startDate, input.endDate);
    const readTimeMinutes = computeReadTimeMinutes(input.contentMarkdown);
    const tags = normalizeTags(input.tags);
    const publishedAt = input.status === "published" ? new Date() : null;

    return this.repo.createPost({
      ...input,
      slug,
      authorId: actor.userId,
      durationDays,
      readTimeMinutes,
      tags,
      publishedAt,
    });
  }

  async updatePost(
    postId: string,
    actor: AuthActor,
    input: {
      title?: string;
      summary?: string;
      contentMarkdown?: string;
      coverImageUrl?: string;
      country?: string;
      city?: string;
      region?: string;
      coordinates?: { lat: number; lng: number } | null;
      startDate?: Date;
      endDate?: Date;
      budgetTier?: BudgetTier;
      tags?: string[];
      status?: PostStatus;
    }
  ): Promise<TravelPostRecord> {
    const existing = await this.repo.findPostById(postId);
    if (!existing) {
      throw Errors.notFound("Travel story not found");
    }
    if (!canEditPost(existing, actor)) {
      throw Errors.forbidden("You are not authorized to edit this story");
    }

    const startDate = input.startDate ?? existing.startDate;
    const endDate = input.endDate ?? existing.endDate;
    if (endDate < startDate) {
      throw Errors.validation("End date must be on or after start date", {
        endDate: ["End date must be on or after start date"],
      });
    }

    const patch: UpdatePostInput = {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      ...(input.contentMarkdown !== undefined
        ? {
            contentMarkdown: input.contentMarkdown,
            readTimeMinutes: computeReadTimeMinutes(input.contentMarkdown),
          }
        : {}),
      ...(input.coverImageUrl !== undefined
        ? { coverImageUrl: input.coverImageUrl }
        : {}),
      ...(input.country !== undefined ? { country: input.country } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.region !== undefined ? { region: input.region } : {}),
      ...(input.coordinates !== undefined
        ? { coordinates: input.coordinates ?? undefined }
        : {}),
      ...(input.startDate !== undefined || input.endDate !== undefined
        ? {
            startDate,
            endDate,
            durationDays: computeDurationDays(startDate, endDate),
          }
        : {}),
      ...(input.budgetTier !== undefined ? { budgetTier: input.budgetTier } : {}),
      ...(input.tags !== undefined ? { tags: normalizeTags(input.tags) } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    };

    if (input.title && input.title !== existing.title && existing.status === "draft") {
      patch.slug = await this.generateUniqueSlug(input.title, existing.id);
    }

    if (input.status === "published" && !existing.publishedAt) {
      patch.publishedAt = new Date();
    }

    const updated = await this.repo.updatePost(postId, patch);
    if (!updated) {
      throw Errors.notFound("Travel story not found");
    }
    return updated;
  }

  async deletePost(postId: string, actor: AuthActor): Promise<void> {
    const existing = await this.repo.findPostById(postId);
    if (!existing) {
      throw Errors.notFound("Travel story not found");
    }
    if (!canEditPost(existing, actor)) {
      throw Errors.forbidden("You are not authorized to delete this story");
    }
    await this.repo.deletePost(postId);
  }

  async toggleLike(
    postId: string,
    actor: AuthActor
  ): Promise<{ liked: boolean; likesCount: number }> {
    const existing = await this.repo.findPostById(postId);
    if (!existing || !canViewPost(existing, actor)) {
      throw Errors.notFound("Travel story not found");
    }
    const res = await this.repo.toggleInteraction(actor.userId, postId, "like");
    return { liked: res.active, likesCount: res.count };
  }

  async toggleBookmark(
    postId: string,
    actor: AuthActor
  ): Promise<{ bookmarked: boolean; bookmarksCount: number }> {
    const existing = await this.repo.findPostById(postId);
    if (!existing || !canViewPost(existing, actor)) {
      throw Errors.notFound("Travel story not found");
    }
    const res = await this.repo.toggleInteraction(
      actor.userId,
      postId,
      "bookmark"
    );
    return { bookmarked: res.active, bookmarksCount: res.count };
  }

  async listComments(
    postId: string,
    actor?: AuthActor
  ): Promise<CommentRecord[]> {
    const existing = await this.repo.findPostById(postId);
    if (!existing || !canViewPost(existing, actor)) {
      throw Errors.notFound("Travel story not found");
    }
    return this.repo.listCommentsByPost(postId);
  }

  async addComment(
    postId: string,
    actor: AuthActor,
    body: string
  ): Promise<CommentRecord> {
    const existing = await this.repo.findPostById(postId);
    if (!existing || existing.status !== "published") {
      throw Errors.notFound("Published travel story not found");
    }
    return this.repo.createComment({
      postId,
      authorId: actor.userId,
      body,
    });
  }

  async deleteComment(commentId: string, actor: AuthActor): Promise<void> {
    const comment = await this.repo.findCommentById(commentId);
    if (!comment) {
      throw Errors.notFound("Comment not found");
    }
    const post = await this.repo.findPostById(comment.postId);
    const isCommentAuthor = comment.authorId === actor.userId;
    const isPostAuthor = post?.authorId === actor.userId;
    const isAdmin = actor.role === "admin";

    if (!isCommentAuthor && !isPostAuthor && !isAdmin) {
      throw Errors.forbidden("You are not authorized to delete this comment");
    }
    await this.repo.deleteComment(commentId);
  }
}
