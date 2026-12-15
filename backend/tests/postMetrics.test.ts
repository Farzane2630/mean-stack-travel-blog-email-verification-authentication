import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MemoryRepository } from "../src/repositories/memory.repository.js";
import type { TravelPostRecord } from "../src/repositories/types.js";
import {
  PostService,
  buildPostListFilter,
  canEditPost,
  canViewPost,
} from "../src/services/post.service.js";
import { AppError } from "../src/utils/errors.js";
import {
  computeDurationDays,
  computeReadTimeMinutes,
  normalizeTags,
  slugifyTitle,
} from "../src/utils/postMetrics.js";

function makeSamplePost(overrides: Partial<TravelPostRecord> = {}): TravelPostRecord {
  const now = new Date();
  return {
    id: "post-1",
    title: "Sample Story",
    slug: "sample-story",
    summary: "Sample summary for testing",
    contentMarkdown: "## Day 1\n\nWalking the coast.",
    coverImageUrl: "/images/hero.jpg",
    authorId: "author-1",
    country: "Portugal",
    city: "Lisbon",
    region: "Lisboa",
    startDate: new Date("2026-04-01T00:00:00Z"),
    endDate: new Date("2026-04-04T00:00:00Z"),
    durationDays: 4,
    budgetTier: "midrange",
    tags: ["slow-travel"],
    status: "published",
    publishedAt: now,
    readTimeMinutes: 1,
    likesCount: 0,
    bookmarksCount: 0,
    viewsCount: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("postMetrics utilities", () => {
  it("slugifies titles with diacritics and punctuation into URL-safe slugs", () => {
    assert.equal(
      slugifyTitle("São Paulo & Café: 48 Hours!!"),
      "sao-paulo-cafe-48-hours"
    );
    assert.equal(slugifyTitle("   ---   "), "travel-story");
  });

  it("computes readTimeMinutes with minimum 1 minute and 200 WPM scaling", () => {
    assert.equal(computeReadTimeMinutes("Short note."), 1);
    const words450 = Array.from({ length: 450 }, (_, i) => `word${i}`).join(" ");
    assert.equal(computeReadTimeMinutes(words450), 3);
  });

  it("computes inclusive trip durationDays and rejects inverted dates", () => {
    assert.equal(
      computeDurationDays(
        new Date("2026-05-01T00:00:00Z"),
        new Date("2026-05-01T00:00:00Z")
      ),
      1
    );
    assert.equal(
      computeDurationDays(
        new Date("2026-05-01T00:00:00Z"),
        new Date("2026-05-05T00:00:00Z")
      ),
      5
    );
    assert.throws(() =>
      computeDurationDays(
        new Date("2026-05-05T00:00:00Z"),
        new Date("2026-05-01T00:00:00Z")
      )
    );
  });

  it("normalizes, deduplicates, and caps tags at 10", () => {
    const tags = normalizeTags([
      " Slow Rail ",
      "slow rail",
      "KYOTO",
      "t1",
      "t2",
      "t3",
      "t4",
      "t5",
      "t6",
      "t7",
      "t8",
      "t9",
    ]);
    assert.equal(tags.length, 10);
    assert.deepEqual(tags.slice(0, 3), ["slow-rail", "kyoto", "t1"]);
  });
});

describe("post authorization & filter helpers", () => {
  it("enforces owner and admin permissions for editing and viewing drafts", () => {
    const draft = makeSamplePost({ status: "draft", authorId: "author-1" });
    const published = makeSamplePost({ status: "published", authorId: "author-1" });

    assert.equal(canViewPost(published, undefined), true);
    assert.equal(canViewPost(draft, undefined), false);
    assert.equal(canViewPost(draft, { userId: "author-2", role: "author" }), false);
    assert.equal(canViewPost(draft, { userId: "author-1", role: "author" }), true);
    assert.equal(canViewPost(draft, { userId: "admin-1", role: "admin" }), true);

    assert.equal(canEditPost(draft, { userId: "author-2", role: "author" }), false);
    assert.equal(canEditPost(draft, { userId: "author-1", role: "author" }), true);
    assert.equal(canEditPost(draft, { userId: "admin-1", role: "admin" }), true);
  });

  it("blocks anonymous draft queries and restricts non-admins to their own drafts", () => {
    assert.throws(
      () => buildPostListFilter({ page: 1, limit: 10, status: "draft" }, undefined),
      (err: unknown) => err instanceof AppError && err.statusCode === 401
    );

    assert.throws(
      () =>
        buildPostListFilter(
          { page: 1, limit: 10, status: "draft", authorId: "other-author" },
          { userId: "author-1", role: "author" }
        ),
      (err: unknown) => err instanceof AppError && err.statusCode === 403
    );

    const ownDraftFilter = buildPostListFilter(
      { page: 1, limit: 10, status: "draft" },
      { userId: "author-1", role: "author" }
    );
    assert.equal(ownDraftFilter.authorId, "author-1");
    assert.deepEqual(ownDraftFilter.statuses, ["draft"]);
  });

  it("handles unique slug collisions cleanly", async () => {
    const repo = new MemoryRepository(true);
    const service = new PostService(repo);

    const slug = await service.generateUniqueSlug(
      "Before the Lanterns Fade: Five Quiet Dawns in Kyoto"
    );
    assert.equal(slug, "before-the-lanterns-fade-five-quiet-dawns-in-kyoto-2");
  });
});
