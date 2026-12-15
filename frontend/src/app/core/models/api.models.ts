export type UserRole = "reader" | "author" | "admin";
export type BudgetTier = "budget" | "midrange" | "luxury";
export type PostStatus = "draft" | "published" | "archived";

export interface PublicAuthor {
  id: string;
  name: string;
  role: UserRole;
  bio: string;
  avatarUrl: string;
}

export interface User extends PublicAuthor {
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface TravelPost {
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
  startDate: string;
  endDate: string;
  durationDays: number;
  budgetTier: BudgetTier;
  tags: string[];
  status: PostStatus;
  publishedAt: string | null;
  readTimeMinutes: number;
  likesCount: number;
  bookmarksCount: number;
  viewsCount: number;
  viewerHasLiked?: boolean;
  viewerHasBookmarked?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  author?: PublicAuthor;
  body: string;
  status: "visible" | "flagged" | "hidden";
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export interface AuthSessionData {
  user: User;
  accessToken: string;
}

export interface PostQueryParams {
  page?: number;
  limit?: number;
  q?: string;
  country?: string;
  tag?: string;
  budgetTier?: BudgetTier | "";
  authorId?: string;
  status?: PostStatus | "all";
  bookmarked?: boolean;
}

export interface CreatePostPayload {
  title: string;
  summary: string;
  contentMarkdown: string;
  coverImageUrl: string;
  country: string;
  city: string;
  region: string;
  coordinates?: Coordinates;
  startDate: string;
  endDate: string;
  budgetTier: BudgetTier;
  tags: string[];
  status: PostStatus;
}

export type UpdatePostPayload = Partial<CreatePostPayload>;
