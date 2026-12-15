import mongoose from "mongoose";
import { UserModel, type IUser } from "../models/user.model.js";
import { TravelPostModel, type ITravelPost } from "../models/travelPost.model.js";
import { CommentModel, type IComment } from "../models/comment.model.js";
import { RefreshTokenModel } from "../models/refreshToken.model.js";
import {
  PostInteractionModel,
  type InteractionType,
} from "../models/postInteraction.model.js";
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

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toPublicAuthor(user: IUser): PublicAuthor {
  return {
    id: user._id.toString(),
    name: user.name,
    role: user.role,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
  };
}

function toUserRecord(user: IUser): UserRecord {
  return {
    ...toPublicAuthor(user),
    email: user.email,
    passwordHash: user.passwordHash,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

type PopulatedPostDoc = Omit<ITravelPost, "authorId"> & {
  authorId: mongoose.Types.ObjectId | IUser;
};

type PopulatedCommentDoc = Omit<IComment, "authorId"> & {
  authorId: mongoose.Types.ObjectId | IUser;
};

function toPostRecord(
  doc: PopulatedPostDoc,
  interactions?: { liked: Set<string>; bookmarked: Set<string> }
): TravelPostRecord {
  const populatedAuthor =
    doc.authorId && typeof doc.authorId === "object" && "name" in doc.authorId
      ? toPublicAuthor(doc.authorId as IUser)
      : undefined;

  const authorId = populatedAuthor
    ? populatedAuthor.id
    : (doc.authorId as mongoose.Types.ObjectId).toString();

  const id = doc._id.toString();

  return {
    id,
    title: doc.title,
    slug: doc.slug,
    summary: doc.summary,
    contentMarkdown: doc.contentMarkdown,
    coverImageUrl: doc.coverImageUrl,
    authorId,
    author: populatedAuthor,
    country: doc.country,
    city: doc.city,
    region: doc.region,
    coordinates: doc.coordinates
      ? { lat: doc.coordinates.lat, lng: doc.coordinates.lng }
      : undefined,
    startDate: doc.startDate,
    endDate: doc.endDate,
    durationDays: doc.durationDays,
    budgetTier: doc.budgetTier,
    tags: doc.tags,
    status: doc.status,
    publishedAt: doc.publishedAt,
    readTimeMinutes: doc.readTimeMinutes,
    likesCount: doc.likesCount,
    bookmarksCount: doc.bookmarksCount,
    viewsCount: doc.viewsCount,
    viewerHasLiked: interactions ? interactions.liked.has(id) : false,
    viewerHasBookmarked: interactions ? interactions.bookmarked.has(id) : false,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toCommentRecord(doc: PopulatedCommentDoc): CommentRecord {
  const populatedAuthor =
    doc.authorId && typeof doc.authorId === "object" && "name" in doc.authorId
      ? toPublicAuthor(doc.authorId as IUser)
      : undefined;

  return {
    id: doc._id.toString(),
    postId: doc.postId.toString(),
    authorId: populatedAuthor
      ? populatedAuthor.id
      : (doc.authorId as mongoose.Types.ObjectId).toString(),
    author: populatedAuthor,
    body: doc.body,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export class MongooseRepository implements DataRepository {
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const user = await UserModel.findOne({ email: email.toLowerCase().trim() });
    return user ? toUserRecord(user) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const user = await UserModel.findById(id);
    return user ? toUserRecord(user) : null;
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const user = await UserModel.create({
      name: input.name,
      email: input.email.toLowerCase().trim(),
      passwordHash: input.passwordHash,
      role: input.role,
      bio: input.bio ?? "",
      avatarUrl: input.avatarUrl ?? "",
    });
    return toUserRecord(user);
  }

  async updateUser(id: string, input: UpdateUserInput): Promise<UserRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const user = await UserModel.findByIdAndUpdate(
      id,
      { $set: input },
      { new: true, runValidators: true }
    );
    return user ? toUserRecord(user) : null;
  }

  async createRefreshToken(input: {
    userId: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord> {
    const doc = await RefreshTokenModel.create({
      userId: new mongoose.Types.ObjectId(input.userId),
      tokenHash: input.tokenHash,
      familyId: input.familyId,
      expiresAt: input.expiresAt,
      revokedAt: null,
    });
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      tokenHash: doc.tokenHash,
      familyId: doc.familyId,
      expiresAt: doc.expiresAt,
      revokedAt: doc.revokedAt,
      createdAt: doc.createdAt,
    };
  }

  async findRefreshTokenByHash(
    tokenHash: string
  ): Promise<RefreshTokenRecord | null> {
    const doc = await RefreshTokenModel.findOne({ tokenHash });
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      tokenHash: doc.tokenHash,
      familyId: doc.familyId,
      expiresAt: doc.expiresAt,
      revokedAt: doc.revokedAt,
      createdAt: doc.createdAt,
    };
  }

  async revokeRefreshToken(id: string): Promise<void> {
    if (!mongoose.isValidObjectId(id)) return;
    await RefreshTokenModel.updateOne(
      { _id: id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await RefreshTokenModel.updateMany(
      { familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  async slugExists(slug: string, excludePostId?: string): Promise<boolean> {
    const query: Record<string, unknown> = { slug };
    if (excludePostId && mongoose.isValidObjectId(excludePostId)) {
      query._id = { $ne: new mongoose.Types.ObjectId(excludePostId) };
    }
    const existing = await TravelPostModel.exists(query);
    return Boolean(existing);
  }

  private async getViewerInteractions(
    viewerUserId: string | undefined,
    postIds: string[]
  ): Promise<{ liked: Set<string>; bookmarked: Set<string> }> {
    const liked = new Set<string>();
    const bookmarked = new Set<string>();
    if (!viewerUserId || !mongoose.isValidObjectId(viewerUserId) || postIds.length === 0) {
      return { liked, bookmarked };
    }

    const interactions = await PostInteractionModel.find({
      userId: new mongoose.Types.ObjectId(viewerUserId),
      postId: { $in: postIds.map((id) => new mongoose.Types.ObjectId(id)) },
    });

    for (const item of interactions) {
      if (item.type === "like") liked.add(item.postId.toString());
      if (item.type === "bookmark") bookmarked.add(item.postId.toString());
    }
    return { liked, bookmarked };
  }

  async listPosts(
    filter: PostListFilter,
    viewerUserId?: string
  ): Promise<PaginatedResult<TravelPostRecord>> {
    const query: Record<string, unknown> = {
      status: { $in: filter.statuses },
    };

    if (filter.country) {
      query.country = new RegExp(`^${escapeRegex(filter.country)}$`, "i");
    }
    if (filter.tag) {
      query.tags = filter.tag.trim().toLowerCase();
    }
    if (filter.budgetTier) {
      query.budgetTier = filter.budgetTier;
    }
    if (filter.authorId) {
      if (!mongoose.isValidObjectId(filter.authorId)) {
        return {
          items: [],
          total: 0,
          page: filter.page,
          limit: filter.limit,
          totalPages: 0,
        };
      }
      query.authorId = new mongoose.Types.ObjectId(filter.authorId);
    }

    if (filter.bookmarkedByUserId) {
      if (!mongoose.isValidObjectId(filter.bookmarkedByUserId)) {
        return {
          items: [],
          total: 0,
          page: filter.page,
          limit: filter.limit,
          totalPages: 0,
        };
      }
      const bookmarks = await PostInteractionModel.find({
        userId: new mongoose.Types.ObjectId(filter.bookmarkedByUserId),
        type: "bookmark",
      }).select("postId");
      query._id = { $in: bookmarks.map((b) => b.postId) };
    }

    if (filter.q) {
      const safe = escapeRegex(filter.q);
      const regex = new RegExp(safe, "i");
      query.$or = [
        { title: regex },
        { summary: regex },
        { country: regex },
        { city: regex },
        { region: regex },
        { tags: regex },
      ];
    }

    const skip = (filter.page - 1) * filter.limit;
    const [docs, total] = await Promise.all([
      TravelPostModel.find(query)
        .sort({ publishedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(filter.limit)
        .populate<{ authorId: IUser }>("authorId", "name role bio avatarUrl"),
      TravelPostModel.countDocuments(query),
    ]);

    const interactions = await this.getViewerInteractions(
      viewerUserId,
      docs.map((d) => d._id.toString())
    );

    return {
      items: docs.map((d) => toPostRecord(d, interactions)),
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
    const doc = await TravelPostModel.findOne({ slug: slug.toLowerCase() }).populate<{
      authorId: IUser;
    }>("authorId", "name role bio avatarUrl");

    if (!doc) return null;
    const interactions = await this.getViewerInteractions(viewerUserId, [
      doc._id.toString(),
    ]);
    return toPostRecord(doc, interactions);
  }

  async findPostById(id: string): Promise<TravelPostRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await TravelPostModel.findById(id).populate<{ authorId: IUser }>(
      "authorId",
      "name role bio avatarUrl"
    );
    return doc ? toPostRecord(doc) : null;
  }

  async createPost(input: CreatePostInput): Promise<TravelPostRecord> {
    const doc = await TravelPostModel.create({
      ...input,
      authorId: new mongoose.Types.ObjectId(input.authorId),
    });
    const populated = await doc.populate<{ authorId: IUser }>(
      "authorId",
      "name role bio avatarUrl"
    );
    return toPostRecord(populated);
  }

  async updatePost(
    id: string,
    input: UpdatePostInput
  ): Promise<TravelPostRecord | null> {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await TravelPostModel.findByIdAndUpdate(
      id,
      { $set: input },
      { new: true, runValidators: true }
    ).populate<{ authorId: IUser }>("authorId", "name role bio avatarUrl");
    return doc ? toPostRecord(doc) : null;
  }

  async deletePost(id: string): Promise<boolean> {
    if (!mongoose.isValidObjectId(id)) return false;
    const deleted = await TravelPostModel.findByIdAndDelete(id);
    if (!deleted) return false;
    await Promise.all([
      CommentModel.deleteMany({ postId: deleted._id }),
      PostInteractionModel.deleteMany({ postId: deleted._id }),
    ]);
    return true;
  }

  async incrementPostView(id: string): Promise<void> {
    if (!mongoose.isValidObjectId(id)) return;
    await TravelPostModel.updateOne({ _id: id }, { $inc: { viewsCount: 1 } });
  }

  async toggleInteraction(
    userId: string,
    postId: string,
    type: InteractionType
  ): Promise<{ active: boolean; count: number }> {
    const userObjId = new mongoose.Types.ObjectId(userId);
    const postObjId = new mongoose.Types.ObjectId(postId);
    const field = type === "like" ? "likesCount" : "bookmarksCount";

    const existing = await PostInteractionModel.findOneAndDelete({
      userId: userObjId,
      postId: postObjId,
      type,
    });

    if (existing) {
      const updated = await TravelPostModel.findOneAndUpdate(
        { _id: postObjId, [field]: { $gt: 0 } },
        { $inc: { [field]: -1 } },
        { new: true }
      );
      const count = updated ? updated[field] : 0;
      return { active: false, count };
    }

    try {
      await PostInteractionModel.create({
        userId: userObjId,
        postId: postObjId,
        type,
      });
    } catch (error) {
      // Idempotent handling if concurrent request created it first
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: number }).code === 11000
      ) {
        const post = await TravelPostModel.findById(postObjId);
        return { active: true, count: post ? post[field] : 0 };
      }
      throw error;
    }

    const updated = await TravelPostModel.findByIdAndUpdate(
      postObjId,
      { $inc: { [field]: 1 } },
      { new: true }
    );
    return { active: true, count: updated ? updated[field] : 1 };
  }

  async listCommentsByPost(postId: string): Promise<CommentRecord[]> {
    if (!mongoose.isValidObjectId(postId)) return [];
    const docs = await CommentModel.find({
      postId: new mongoose.Types.ObjectId(postId),
      status: "visible",
    })
      .sort({ createdAt: -1 })
      .populate<{ authorId: IUser }>("authorId", "name role bio avatarUrl");

    return docs.map(toCommentRecord);
  }

  async findCommentById(commentId: string): Promise<CommentRecord | null> {
    if (!mongoose.isValidObjectId(commentId)) return null;
    const doc = await CommentModel.findById(commentId).populate<{
      authorId: IUser;
    }>("authorId", "name role bio avatarUrl");
    return doc ? toCommentRecord(doc) : null;
  }

  async createComment(input: {
    postId: string;
    authorId: string;
    body: string;
  }): Promise<CommentRecord> {
    const doc = await CommentModel.create({
      postId: new mongoose.Types.ObjectId(input.postId),
      authorId: new mongoose.Types.ObjectId(input.authorId),
      body: input.body,
      status: "visible",
    });
    const populated = await doc.populate<{ authorId: IUser }>(
      "authorId",
      "name role bio avatarUrl"
    );
    return toCommentRecord(populated);
  }

  async deleteComment(commentId: string): Promise<boolean> {
    if (!mongoose.isValidObjectId(commentId)) return false;
    const deleted = await CommentModel.findByIdAndDelete(commentId);
    return Boolean(deleted);
  }
}
