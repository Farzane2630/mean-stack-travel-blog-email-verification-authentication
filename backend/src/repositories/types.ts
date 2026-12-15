import type { UserRole } from "../models/user.model.js";
import type {
  BudgetTier,
  Coordinates,
  PostStatus,
} from "../models/travelPost.model.js";
import type { CommentStatus } from "../models/comment.model.js";
import type { InteractionType } from "../models/postInteraction.model.js";

export interface PublicAuthor {
  id: string;
  name: string;
  role: UserRole;
  bio: string;
  avatarUrl: string;
}

export interface UserRecord extends PublicAuthor {
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TravelPostRecord {
  id: string;
  title: string;
  slug: string;
  summary: string;
  contentMarkdown: string;
  coverImageUrl: string;
  authorId: string;
  author?: PublicAuthor;
  country: string;
  city: string;
  region: string;
  coordinates?: Coordinates;
  startDate: Date;
  endDate: Date;
  durationDays: number;
  budgetTier: BudgetTier;
  tags: string[];
  status: PostStatus;
  publishedAt: Date | null;
  readTimeMinutes: number;
  likesCount: number;
  bookmarksCount: number;
  viewsCount: number;
  viewerHasLiked?: boolean;
  viewerHasBookmarked?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommentRecord {
  id: string;
  postId: string;
  authorId: string;
  author?: PublicAuthor;
  body: string;
  status: CommentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface PostListFilter {
  page: number;
  limit: number;
  q?: string;
  country?: string;
  tag?: string;
  budgetTier?: BudgetTier;
  authorId?: string;
  statuses: PostStatus[];
  bookmarkedByUserId?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  bio?: string;
  avatarUrl?: string;
}

export interface UpdateUserInput {
  name?: string;
  bio?: string;
  avatarUrl?: string;
}

export interface CreatePostInput {
  title: string;
  slug: string;
  summary: string;
  contentMarkdown: string;
  coverImageUrl: string;
  authorId: string;
  country: string;
  city: string;
  region: string;
  coordinates?: Coordinates;
  startDate: Date;
  endDate: Date;
  durationDays: number;
  budgetTier: BudgetTier;
  tags: string[];
  status: PostStatus;
  publishedAt: Date | null;
  readTimeMinutes: number;
}

export type UpdatePostInput = Partial<Omit<CreatePostInput, "authorId">>;

export interface DataRepository {
  // Users
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: CreateUserInput): Promise<UserRecord>;
  updateUser(id: string, input: UpdateUserInput): Promise<UserRecord | null>;

  // Refresh tokens
  createRefreshToken(input: {
    userId: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  revokeRefreshToken(id: string): Promise<void>;
  revokeRefreshTokenFamily(familyId: string): Promise<void>;

  // Posts
  slugExists(slug: string, excludePostId?: string): Promise<boolean>;
  listPosts(
    filter: PostListFilter,
    viewerUserId?: string
  ): Promise<PaginatedResult<TravelPostRecord>>;
  findPostBySlug(
    slug: string,
    viewerUserId?: string
  ): Promise<TravelPostRecord | null>;
  findPostById(id: string): Promise<TravelPostRecord | null>;
  createPost(input: CreatePostInput): Promise<TravelPostRecord>;
  updatePost(id: string, input: UpdatePostInput): Promise<TravelPostRecord | null>;
  deletePost(id: string): Promise<boolean>;
  incrementPostView(id: string): Promise<void>;

  // Interactions
  toggleInteraction(
    userId: string,
    postId: string,
    type: InteractionType
  ): Promise<{ active: boolean; count: number }>;

  // Comments
  listCommentsByPost(postId: string): Promise<CommentRecord[]>;
  findCommentById(commentId: string): Promise<CommentRecord | null>;
  createComment(input: {
    postId: string;
    authorId: string;
    body: string;
  }): Promise<CommentRecord>;
  deleteComment(commentId: string): Promise<boolean>;
}
