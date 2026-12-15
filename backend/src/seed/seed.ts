import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { CommentModel } from "../models/comment.model.js";
import { TravelPostModel } from "../models/travelPost.model.js";
import { UserModel } from "../models/user.model.js";
import {
  computeDurationDays,
  computeReadTimeMinutes,
  normalizeTags,
} from "../utils/postMetrics.js";
import { SEED_COMMENTS, SEED_POSTS, SEED_USERS } from "./seedData.js";

async function runSeed(): Promise<void> {
  if (!env.mongoUri) {
    throw new Error("MONGO_URI is required to run database seed script");
  }

  await mongoose.connect(env.mongoUri);
  console.log("[Seed] Connected to MongoDB");

  const defaultPassword =
    process.env.SEED_DEFAULT_PASSWORD ||
    crypto.randomBytes(16).toString("hex");
  const passwordHash = await bcrypt.hash(defaultPassword, 12);

  const userIdByKey = new Map<string, mongoose.Types.ObjectId>();

  for (const seedUser of SEED_USERS) {
    const user = await UserModel.findOneAndUpdate(
      { email: seedUser.email.toLowerCase() },
      {
        $setOnInsert: {
          name: seedUser.name,
          email: seedUser.email.toLowerCase(),
          passwordHash,
          role: seedUser.role,
          bio: seedUser.bio,
          avatarUrl: seedUser.avatarUrl,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
    userIdByKey.set(seedUser.key, user._id);
  }

  const postIdBySlug = new Map<string, mongoose.Types.ObjectId>();

  for (const seedPost of SEED_POSTS) {
    const authorId = userIdByKey.get(seedPost.authorKey);
    if (!authorId) continue;

    const startDate = new Date(seedPost.startDate);
    const endDate = new Date(seedPost.endDate);

    const post = await TravelPostModel.findOneAndUpdate(
      { slug: seedPost.slug },
      {
        $setOnInsert: {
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
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
    postIdBySlug.set(seedPost.slug, post._id);
  }

  for (const seedComment of SEED_COMMENTS) {
    const postId = postIdBySlug.get(seedComment.postSlug);
    const authorId = userIdByKey.get(seedComment.authorKey);
    if (!postId || !authorId) continue;

    await CommentModel.findOneAndUpdate(
      { postId, authorId, body: seedComment.body },
      {
        $setOnInsert: {
          postId,
          authorId,
          body: seedComment.body,
          status: "visible",
        },
      },
      { upsert: true, new: true }
    );
  }

  console.log(
    `[Seed] Idempotent seed complete (${userIdByKey.size} users, ${postIdBySlug.size} stories)`
  );
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error("[Seed] Error:", err);
  process.exit(1);
});
