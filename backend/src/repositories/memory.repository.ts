import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { InteractionType } from "../models/postInteraction.model.js";
import { SEED_COMMENTS, SEED_POSTS, SEED_USERS } from "../seed/seedData.js";
import {
  computeDurationDays,
  computeReadTimeMinutes,
  normalizeTags,
} from "../utils/postMetrics.js";
import type {
  CommentRecord,
  CreatePostInput,
  CreateUserInput,
  DataRepository,
  PaginatedResult,
  PostListFilter,
  PublicAuthor,
  RefreshTokenRecord,
  TravelPostRecord,
  UpdatePostInput,
  UpdateUserInput,
  UserRecord,
} from "./types.js";

function toPublicAuthor(user: UserRecord): PublicAuthor {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
  };
}

export class MemoryRepository implements DataRepository {
  private users = new Map<string, UserRecord>();
  private posts = new Map<string, TravelPostRecord>();
  private comments = new Map<string, CommentRecord>();
  private refreshTokens = new Map<string, RefreshTokenRecord>();
  private interactions = new Set<string>(); // `${userId}:${postId}:${type}`

  constructor(seedDemoData = true) {
    if (seedDemoData) {
      this.seed();
    }
  }

  private nextId(): string {
    return crypto.randomBytes(12).toString("hex");
  }

  private seed(): void {
    const keyToUserId = new Map<string, string>();
    const demoPassword = process.env.SEED_DEFAULT_PASSWORD;
    const seededHash = demoPassword
      ? bcrypt.hashSync(demoPassword, 10)
      : `!unusable-${crypto.randomBytes(16).toString("hex")}`;

    for (const seedUser of SEED_USERS) {
      const id = this.nextId();
      const now = new Date();
      this.users.set(id, {
        id,
        name: seedUser.name,
        email: seedUser.email.toLowerCase(),
        passwordHash: seededHash,
        role: seedUser.role,
        bio: seedUser.bio,
        avatarUrl: seedUser.avatarUrl,
        createdAt: now,
        updatedAt: now,
      });
      keyToUserId.set(seedUser.key, id);
    }

    const slugToPostId = new Map<string, string>();
    for (const seedPost of SEED_POSTS) {
      const id = this.nextId();
      const startDate = new Date(seedPost.startDate);
      const endDate = new Date(seedPost.endDate);
      const now = new Date();
      const authorId = keyToUserId.get(seedPost.authorKey) ?? "";

      this.posts.set(id, {
        id,
        title: seedPost.title,
        slug: seedPost.slug,
        summary: seedPost.summary,
        contentMarkdown: seedPost.contentMarkdown,
        coverImageUrl: seedPost.coverImageUrl,
        authorId,
        country: seedPost.country,
        city: seedPost.city,
        region: seedPost.region,
        coordinates: seedPost.coordinates,
        startDate,
        endDate,
        durationDays: computeDurationDays(startDate, endDate),
        budgetTier: seedPost.budgetTier,
        tags: normalizeTags(seedPost.tags),
        status: seedPost.status,
        publishedAt: seedPost.publishedAt ? new Date(seedPost.publishedAt) : null,
        readTimeMinutes: computeReadTimeMinutes(seedPost.contentMarkdown),
        likesCount: seedPost.likesCount,
        bookmarksCount: seedPost.bookmarksCount,
        viewsCount: seedPost.viewsCount,
        createdAt: now,
        updatedAt: now,
      });
      slugToPostId.set(seedPost.slug, id);
    }

    for (const seedComment of SEED_COMMENTS) {
      const postId = slugToPostId.get(seedComment.postSlug);
      const authorId = keyToUserId.get(seedComment.authorKey);
      if (!postId || !authorId) continue;
      const id = this.nextId();
      const now = new Date();
      this.comments.set(id, {
        id,
        postId,
        authorId,
        body: seedComment.body,
        status: "visible",
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  private hydratePost(
    post: TravelPostRecord,
    viewerUserId?: string
  ): TravelPostRecord {
    const author = this.users.get(post.authorId);
    return {
      ...post,
      author: author ? toPublicAuthor(author) : undefined,
      viewerHasLiked: viewerUserId
        ? this.interactions.has(`${viewerUserId}:${post.id}:like`)
        : false,
      viewerHasBookmarked: viewerUserId
        ? this.interactions.has(`${viewerUserId}:${post.id}:bookmark`)
        : false,
    };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.toLowerCase().trim();
    for (const user of this.users.values()) {
      if (user.email === normalized) return { ...user };
    }
    return null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const id = this.nextId();
    const now = new Date();
    const user: UserRecord = {
      id,
      name: input.name,
      email: input.email.toLowerCase().trim(),
      passwordHash: input.passwordHash,
      role: input.role,
      bio: input.bio ?? "",
      avatarUrl: input.avatarUrl ?? "",
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(id, user);
    return { ...user };
  }

  async updateUser(id: string, input: UpdateUserInput): Promise<UserRecord | null> {
    const existing = this.users.get(id);
    if (!existing) return null;
    const updated: UserRecord = {
      ...existing,
      ...input,
      updatedAt: new Date(),
    };
    this.users.set(id, updated);
    return { ...updated };
  }

  async createRefreshToken(input: {
    userId: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord> {
    const id = this.nextId();
    const record: RefreshTokenRecord = {
      id,
      userId: input.userId,
      tokenHash: input.tokenHash,
      familyId: input.familyId,
      expiresAt: input.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.refreshTokens.set(id, record);
    return { ...record };
  }

  async findRefreshTokenByHash(
    tokenHash: string
  ): Promise<RefreshTokenRecord | null> {
    for (const token of this.refreshTokens.values()) {
      if (token.tokenHash === tokenHash) return { ...token };
    }
    return null;
  }

  async revokeRefreshToken(id: string): Promise<void> {
    const token = this.refreshTokens.get(id);
    if (token && !token.revokedAt) {
      token.revokedAt = new Date();
    }
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const now = new Date();
    for (const token of this.refreshTokens.values()) {
      if (token.familyId === familyId && !token.revokedAt) {
        token.revokedAt = now;
      }
    }
  }

  async slugExists(slug: string, excludePostId?: string): Promise<boolean> {
    for (const post of this.posts.values()) {
      if (post.slug === slug && post.id !== excludePostId) {
        return true;
      }
    }
    return false;
  }

  async listPosts(
    filter: PostListFilter,
    viewerUserId?: string
  ): Promise<PaginatedResult<TravelPostRecord>> {
    const queryLower = filter.q?.trim().toLowerCase();
    const countryLower = filter.country?.trim().toLowerCase();
    const tagLower = filter.tag?.trim().toLowerCase();

    const filtered = Array.from(this.posts.values()).filter((post) => {
      if (!filter.statuses.includes(post.status)) return false;
      if (countryLower && post.country.toLowerCase() !== countryLower) return false;
      if (tagLower && !post.tags.includes(tagLower)) return false;
      if (filter.budgetTier && post.budgetTier !== filter.budgetTier) return false;
      if (filter.authorId && post.authorId !== filter.authorId) return false;
      if (
        filter.bookmarkedByUserId &&
        !this.interactions.has(`${filter.bookmarkedByUserId}:${post.id}:bookmark`)
      ) {
        return false;
      }
      if (queryLower) {
        const haystack = [
          post.title,
          post.summary,
          post.country,
          post.city,
          post.region,
          ...post.tags,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(queryLower)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const aTime = (a.publishedAt ?? a.createdAt).getTime();
      const bTime = (b.publishedAt ?? b.createdAt).getTime();
      return bTime - aTime;
    });

    const total = filtered.length;
    const start = (filter.page - 1) * filter.limit;
    const paged = filtered.slice(start, start + filter.limit);

    return {
      items: paged.map((p) => this.hydratePost(p, viewerUserId)),
      total,
      page: filter.page,
      limit: filter.limit,
      totalPages: Math.ceil(total / filter.limit),
    };
  }

  async findPostBySlug(
    slug: string,
    viewerUserId?: string
  ): Promise<TravelPostRecord | null> {
    const target = slug.toLowerCase();
    for (const post of this.posts.values()) {
      if (post.slug === target) {
        return this.hydratePost(post, viewerUserId);
      }
    }
    return null;
  }

  async findPostById(id: string): Promise<TravelPostRecord | null> {
    const post = this.posts.get(id);
    return post ? this.hydratePost(post) : null;
  }

  async createPost(input: CreatePostInput): Promise<TravelPostRecord> {
    const id = this.nextId();
    const now = new Date();
    const post: TravelPostRecord = {
      id,
      ...input,
      likesCount: 0,
      bookmarksCount: 0,
      viewsCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.posts.set(id, post);
    return this.hydratePost(post);
  }

  async updatePost(
    id: string,
    input: UpdatePostInput
  ): Promise<TravelPostRecord | null> {
    const existing = this.posts.get(id);
    if (!existing) return null;
    const updated: TravelPostRecord = {
      ...existing,
      ...input,
      updatedAt: new Date(),
    };
    this.posts.set(id, updated);
    return this.hydratePost(updated);
  }

  async deletePost(id: string): Promise<boolean> {
    const existed = this.posts.delete(id);
    if (!existed) return false;
    for (const [commentId, comment] of this.comments.entries()) {
      if (comment.postId === id) {
        this.comments.delete(commentId);
      }
    }
    for (const key of Array.from(this.interactions)) {
      if (key.includes(`:${id}:`)) {
        this.interactions.delete(key);
      }
    }
    return true;
  }

  async incrementPostView(id: string): Promise<void> {
    const post = this.posts.get(id);
    if (post) {
      post.viewsCount += 1;
    }
  }

  async toggleInteraction(
    userId: string,
    postId: string,
    type: InteractionType
  ): Promise<{ active: boolean; count: number }> {
    const post = this.posts.get(postId);
    if (!post) return { active: false, count: 0 };
    const key = `${userId}:${postId}:${type}`;
    const field = type === "like" ? "likesCount" : "bookmarksCount";

    if (this.interactions.has(key)) {
      this.interactions.delete(key);
      post[field] = Math.max(0, post[field] - 1);
      return { active: false, count: post[field] };
    }

    this.interactions.add(key);
    post[field] += 1;
    return { active: true, count: post[field] };
  }

  async listCommentsByPost(postId: string): Promise<CommentRecord[]> {
    const list: CommentRecord[] = [];
    for (const comment of this.comments.values()) {
      if (comment.postId === postId && comment.status === "visible") {
        const author = this.users.get(comment.authorId);
        list.push({
          ...comment,
          author: author ? toPublicAuthor(author) : undefined,
        });
      }
    }
    list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return list;
  }

  async findCommentById(commentId: string): Promise<CommentRecord | null> {
    const comment = this.comments.get(commentId);
    if (!comment) return null;
    const author = this.users.get(comment.authorId);
    return {
      ...comment,
      author: author ? toPublicAuthor(author) : undefined,
    };
  }

  async createComment(input: {
    postId: string;
    authorId: string;
    body: string;
  }): Promise<CommentRecord> {
    const id = this.nextId();
    const now = new Date();
    const comment: CommentRecord = {
      id,
      postId: input.postId,
      authorId: input.authorId,
      body: input.body,
      status: "visible",
      createdAt: now,
      updatedAt: now,
    };
    this.comments.set(id, comment);
    const author = this.users.get(input.authorId);
    return {
      ...comment,
      author: author ? toPublicAuthor(author) : undefined,
    };
  }

  async deleteComment(commentId: string): Promise<boolean> {
    return this.comments.delete(commentId);
  }
}
