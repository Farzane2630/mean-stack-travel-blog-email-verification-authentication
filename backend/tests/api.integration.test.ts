import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { createApp } from "../src/app.js";
import type { AppConfig } from "../src/config/env.js";
import {
  UPLOAD_DIR,
  hasValidImageSignature,
} from "../src/middleware/upload.js";
import { MemoryRepository } from "../src/repositories/memory.repository.js";

const testConfig: AppConfig = {
  nodeEnv: "test",
  port: 0,
  mongoUri: "",
  requireDb: false,
  jwtAccessSecret: "test-access-secret-with-at-least-32-characters-long",
  jwtRefreshSecret: "test-refresh-secret-with-at-least-32-characters-long",
  jwtAccessExpiresIn: "15m",
  jwtRefreshExpiresDays: 7,
  corsOrigins: ["http://localhost:3000"],
};

interface ApiBody<T = Record<string, unknown>> {
  success: boolean;
  data?: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  error?: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

async function jsonFetch<T = Record<string, unknown>>(
  baseUrl: string,
  path: string,
  init: RequestInit = {}
): Promise<{ status: number; headers: Headers; body: ApiBody<T> }> {
  const res = await fetch(`${baseUrl}${path}`, init);
  const body = (await res.json()) as ApiBody<T>;
  return { status: res.status, headers: res.headers, body };
}

function extractCookiePair(headers: Headers, cookieName: string): string {
  const setCookie = headers.getSetCookie
    ? headers.getSetCookie()
    : [headers.get("set-cookie") || ""];
  for (const raw of setCookie) {
    const match = raw.match(new RegExp(`(${cookieName}=[^;]+)`));
    if (match?.[1]) {
      return match[1];
    }
  }
  return "";
}

describe("TravelHub API integration", () => {
  let server: http.Server;
  let baseUrl = "";

  before(async () => {
    const repo = new MemoryRepository(true);
    const app = createApp({
      repo,
      config: testConfig,
      dbMode: "memory-fallback",
      version: "2.0.0-test",
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("returns health metadata", async () => {
    const res = await jsonFetch<{ status: string; database: string }>(
      baseUrl,
      "/api/health"
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data?.status, "ok");
    assert.equal(res.body.data?.database, "memory-fallback");
  });

  it("registers user, sets HttpOnly refresh cookie, rotates refresh token, and revokes on token reuse", async () => {
    const reg = await jsonFetch<{
      user: { id: string; email: string; role: string };
      accessToken: string;
    }>(baseUrl, "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Maya Lin",
        email: "maya@example.com",
        password: "StrongPassword123!",
        role: "author",
      }),
    });

    assert.equal(reg.status, 201);
    assert.equal(reg.body.data?.user.email, "maya@example.com");
    assert.equal(reg.body.data?.user.role, "author");
    assert.ok(reg.body.data?.accessToken);

    const cookie1 = extractCookiePair(reg.headers, "travelhub_rt");
    assert.ok(cookie1.startsWith("travelhub_rt="));

    // Duplicate email returns 409 CONFLICT
    const dup = await jsonFetch(baseUrl, "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Maya Duplicate",
        email: "maya@example.com",
        password: "StrongPassword123!",
      }),
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error?.code, "CONFLICT");

    // Cross-origin refresh without X-Requested-With is blocked by CSRF guard
    const csrfBlocked = await jsonFetch(baseUrl, "/api/auth/refresh", {
      method: "POST",
      headers: {
        Cookie: cookie1,
        Origin: "https://evil.example.com",
      },
    });
    assert.equal(csrfBlocked.status, 403);

    // Valid refresh rotates token
    const refreshed = await jsonFetch<{ accessToken: string }>(
      baseUrl,
      "/api/auth/refresh",
      {
        method: "POST",
        headers: {
          Cookie: cookie1,
          "X-Requested-With": "XMLHttpRequest",
        },
      }
    );
    assert.equal(refreshed.status, 200);
    const cookie2 = extractCookiePair(refreshed.headers, "travelhub_rt");
    assert.ok(cookie2);
    assert.notEqual(cookie2, cookie1);

    // Reusing old token cookie1 revokes family & rejects both cookie1 and cookie2
    const reuseAttempt = await jsonFetch(baseUrl, "/api/auth/refresh", {
      method: "POST",
      headers: {
        Cookie: cookie1,
        "X-Requested-With": "XMLHttpRequest",
      },
    });
    assert.equal(reuseAttempt.status, 401);

    const revokedFollowup = await jsonFetch(baseUrl, "/api/auth/refresh", {
      method: "POST",
      headers: {
        Cookie: cookie2,
        "X-Requested-With": "XMLHttpRequest",
      },
    });
    assert.equal(revokedFollowup.status, 401);
  });

  it("filters published posts publicly and protects draft queries", async () => {
    const publicFeed = await jsonFetch<
      Array<{ slug: string; status: string; country: string }>
    >(baseUrl, "/api/posts?country=Japan");
    assert.equal(publicFeed.status, 200);
    assert.equal(publicFeed.body.data?.length, 1);
    assert.equal(publicFeed.body.data?.[0]?.country, "Japan");
    assert.equal(publicFeed.body.data?.[0]?.status, "published");
    assert.equal(publicFeed.body.meta?.total, 1);

    const draftFeedAnon = await jsonFetch(baseUrl, "/api/posts?status=draft");
    assert.equal(draftFeedAnon.status, 401);
  });

  it("enforces RBAC, ownership, slug collision, interactions, and comments lifecycle", async () => {
    // Register a reader and verify reader cannot create posts
    const readerReg = await jsonFetch<{ accessToken: string }>(
      baseUrl,
      "/api/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Reader User",
          email: "reader.test@example.com",
          password: "TravelHubReader123!",
          role: "reader",
        }),
      }
    );
    assert.equal(readerReg.status, 201);
    const readerToken = readerReg.body.data?.accessToken ?? "";

    // Verify login also returns a valid accessToken
    const readerLogin = await jsonFetch<{ accessToken: string }>(
      baseUrl,
      "/api/auth/login",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "reader.test@example.com",
          password: "TravelHubReader123!",
        }),
      }
    );
    assert.equal(readerLogin.status, 200);
    assert.ok(readerLogin.body.data?.accessToken);

    const forbiddenCreate = await jsonFetch(baseUrl, "/api/posts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${readerToken}`,
      },
      body: JSON.stringify({
        title: "Unauthorized Reader Story",
        summary: "Reader should not be able to publish posts directly.",
        contentMarkdown: "## Should fail\n\nInsufficient role permissions.",
        country: "Peru",
        city: "Cusco",
        region: "Andes",
        startDate: "2026-06-01",
        endDate: "2026-06-03",
        budgetTier: "budget",
        tags: ["trekking"],
        status: "published",
      }),
    });
    assert.equal(forbiddenCreate.status, 403);

    // Register two authors to test creation, slug collision, and cross-author ownership checks
    const author1Reg = await jsonFetch<{ accessToken: string; user: { id: string } }>(
      baseUrl,
      "/api/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Author One",
          email: "author1@example.com",
          password: "StrongPassword123!",
          role: "author",
        }),
      }
    );
    const author2Reg = await jsonFetch<{ accessToken: string; user: { id: string } }>(
      baseUrl,
      "/api/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Author Two",
          email: "author2@example.com",
          password: "StrongPassword123!",
          role: "author",
        }),
      }
    );
    const token1 = author1Reg.body.data?.accessToken ?? "";
    const token2 = author2Reg.body.data?.accessToken ?? "";

    // Create draft post with unique title
    const created1 = await jsonFetch<{
      id: string;
      slug: string;
      status: string;
      durationDays: number;
      readTimeMinutes: number;
    }>(baseUrl, "/api/posts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token1}`,
      },
      body: JSON.stringify({
        title: "Oaxaca Markets at Dawn",
        summary: "Tracing smoked chilies, stone mills, and courtyard cafes across Oaxaca.",
        contentMarkdown:
          "## Early Market Walk\n\nArrive before seven to see the herb stalls open.",
        country: "Mexico",
        city: "Oaxaca",
        region: "Central Valleys",
        startDate: "2026-07-01",
        endDate: "2026-07-04",
        budgetTier: "budget",
        tags: ["Food", "Slow Travel"],
        status: "draft",
      }),
    });
    assert.equal(created1.status, 201);
    const postId = created1.body.data?.id ?? "";
    const slug1 = created1.body.data?.slug ?? "";
    assert.equal(slug1, "oaxaca-markets-at-dawn");
    assert.equal(created1.body.data?.durationDays, 4);
    assert.equal(created1.body.data?.readTimeMinutes, 1);

    // Public cannot view draft
    const hiddenDraft = await jsonFetch(baseUrl, `/api/posts/${slug1}`);
    assert.equal(hiddenDraft.status, 404);

    // Other author cannot patch or delete
    const forbiddenPatch = await jsonFetch(baseUrl, `/api/posts/${postId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token2}`,
      },
      body: JSON.stringify({ title: "Hijacked Title" }),
    });
    assert.equal(forbiddenPatch.status, 403);

    // Author 2 creating with identical title receives -2 slug collision suffix
    const created2 = await jsonFetch<{ id: string; slug: string }>(
      baseUrl,
      "/api/posts",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token2}`,
        },
        body: JSON.stringify({
          title: "Oaxaca Markets at Dawn",
          summary: "Second perspective on Oaxaca bakeries and pottery cooperatives.",
          contentMarkdown: "## Morning Bread\n\nFresh pan de yema near the plaza.",
          country: "Mexico",
          city: "Oaxaca",
          region: "Central Valleys",
          startDate: "2026-08-01",
          endDate: "2026-08-02",
          budgetTier: "midrange",
          tags: ["bakery"],
          status: "published",
        }),
      }
    );
    assert.equal(created2.status, 201);
    assert.equal(created2.body.data?.slug, "oaxaca-markets-at-dawn-2");

    // Author 1 publishes their draft
    const published = await jsonFetch<{ status: string; publishedAt: string }>(
      baseUrl,
      `/api/posts/${postId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token1}`,
        },
        body: JSON.stringify({ status: "published" }),
      }
    );
    assert.equal(published.status, 200);
    assert.equal(published.body.data?.status, "published");
    assert.ok(published.body.data?.publishedAt);

    // Reader toggles like & bookmark idempotently
    const likeOn = await jsonFetch<{ liked: boolean; likesCount: number }>(
      baseUrl,
      `/api/posts/${postId}/like`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${readerToken}` },
      }
    );
    assert.equal(likeOn.status, 200);
    assert.equal(likeOn.body.data?.liked, true);
    assert.equal(likeOn.body.data?.likesCount, 1);

    const likeOff = await jsonFetch<{ liked: boolean; likesCount: number }>(
      baseUrl,
      `/api/posts/${postId}/like`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${readerToken}` },
      }
    );
    assert.equal(likeOff.status, 200);
    assert.equal(likeOff.body.data?.liked, false);
    assert.equal(likeOff.body.data?.likesCount, 0);

    const bookmarkOn = await jsonFetch<{ bookmarked: boolean; bookmarksCount: number }>(
      baseUrl,
      `/api/posts/${postId}/bookmark`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${readerToken}` },
      }
    );
    assert.equal(bookmarkOn.status, 200);
    assert.equal(bookmarkOn.body.data?.bookmarked, true);
    assert.equal(bookmarkOn.body.data?.bookmarksCount, 1);

    // Reader posts comment, Author 2 cannot delete it, Reader can delete it
    const commentRes = await jsonFetch<{ id: string; body: string }>(
      baseUrl,
      `/api/posts/${postId}/comments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${readerToken}`,
        },
        body: JSON.stringify({
          body: "Thanks for sharing the early market hours!",
        }),
      }
    );
    assert.equal(commentRes.status, 201);
    const commentId = commentRes.body.data?.id ?? "";

    const forbiddenCommentDel = await jsonFetch(
      baseUrl,
      `/api/comments/${commentId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token2}` },
      }
    );
    assert.equal(forbiddenCommentDel.status, 403);

    const ownCommentDel = await jsonFetch(
      baseUrl,
      `/api/comments/${commentId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${readerToken}` },
      }
    );
    assert.equal(ownCommentDel.status, 200);

    // Cleanup delete post
    const deleted = await jsonFetch(baseUrl, `/api/posts/${postId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token1}` },
    });
    assert.equal(deleted.status, 200);
  });

  it("validates image magic bytes and enforces RBAC on avatar & cover uploads", async () => {
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const validJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
      0x49, 0x46, 0x00, 0x01,
    ]);
    const validWebp = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "binary");
    const validAvif = Buffer.from("\x00\x00\x00\x1cftypavif\x00\x00\x00\x00", "binary");
    const fakePng = Buffer.from("not really an image file contents");

    assert.equal(hasValidImageSignature(validPng, "image/png"), true);
    assert.equal(hasValidImageSignature(validJpeg, "image/jpeg"), true);
    assert.equal(hasValidImageSignature(validWebp, "image/webp"), true);
    assert.equal(hasValidImageSignature(validAvif, "image/avif"), true);
    assert.equal(hasValidImageSignature(fakePng, "image/png"), false);

    const readerReg = await jsonFetch<{ accessToken: string }>(
      baseUrl,
      "/api/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Upload Reader",
          email: "upload.reader@example.com",
          password: "StrongPassword123!",
          role: "reader",
        }),
      }
    );
    assert.equal(readerReg.status, 201);
    const readerToken = readerReg.body.data?.accessToken ?? "";

    const authorReg = await jsonFetch<{ accessToken: string }>(
      baseUrl,
      "/api/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Upload Author",
          email: "upload.author@example.com",
          password: "StrongPassword123!",
          role: "author",
        }),
      }
    );
    assert.equal(authorReg.status, 201);
    const authorToken = authorReg.body.data?.accessToken ?? "";

    const createdFiles: string[] = [];
    const trackUploadedFile = (url: string | undefined): void => {
      if (url && url.startsWith("/images/")) {
        createdFiles.push(path.join(UPLOAD_DIR, path.basename(url)));
      }
    };

    try {
      // 1. Valid PNG avatar upload succeeds with MIME-derived extension
      const avatarForm = new FormData();
      avatarForm.append(
        "image",
        new Blob([validPng], { type: "image/png" }),
        "avatar.evil.html"
      );
      const avatarRes = await jsonFetch<{ url: string }>(
        baseUrl,
        "/api/auth/upload-avatar",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${readerToken}` },
          body: avatarForm,
        }
      );
      assert.equal(avatarRes.status, 201);
      assert.match(avatarRes.body.data?.url ?? "", /^\/images\/.+\.png$/);
      trackUploadedFile(avatarRes.body.data?.url);

      // 2. Spoofed file claiming to be image/png is rejected and deleted
      const filesBeforeSpoof = fs.existsSync(UPLOAD_DIR)
        ? new Set(fs.readdirSync(UPLOAD_DIR))
        : new Set<string>();
      const spoofForm = new FormData();
      spoofForm.append(
        "image",
        new Blob([fakePng], { type: "image/png" }),
        "spoof.png"
      );
      const spoofRes = await jsonFetch(baseUrl, "/api/auth/upload-avatar", {
        method: "POST",
        headers: { Authorization: `Bearer ${readerToken}` },
        body: spoofForm,
      });
      assert.equal(spoofRes.status, 400);
      assert.equal(spoofRes.body.error?.code, "VALIDATION_ERROR");
      const filesAfterSpoof = fs.existsSync(UPLOAD_DIR)
        ? fs.readdirSync(UPLOAD_DIR)
        : [];
      assert.deepEqual(
        filesAfterSpoof.filter((f) => !filesBeforeSpoof.has(f)),
        []
      );

      // 3. Reader cannot upload story cover images (403)
      const readerCoverForm = new FormData();
      readerCoverForm.append(
        "image",
        new Blob([validPng], { type: "image/png" }),
        "cover.png"
      );
      const forbiddenCover = await jsonFetch(
        baseUrl,
        "/api/posts/upload-cover",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${readerToken}` },
          body: readerCoverForm,
        }
      );
      assert.equal(forbiddenCover.status, 403);

      // 4. Author can upload valid story cover image (201)
      const authorCoverForm = new FormData();
      authorCoverForm.append(
        "image",
        new Blob([validPng], { type: "image/png" }),
        "cover.png"
      );
      const coverRes = await jsonFetch<{ url: string }>(
        baseUrl,
        "/api/posts/upload-cover",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${authorToken}` },
          body: authorCoverForm,
        }
      );
      assert.equal(coverRes.status, 201);
      assert.match(coverRes.body.data?.url ?? "", /^\/images\/.+\.png$/);
      trackUploadedFile(coverRes.body.data?.url);
    } finally {
      for (const filePath of createdFiles) {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    }
  });
});
