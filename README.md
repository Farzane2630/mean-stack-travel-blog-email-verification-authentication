# TravelHub — Full-Stack MEAN Travel Editorial Platform

**A production-grade, end-to-end TypeScript travel publishing platform built with MongoDB, Express, Angular 19, and Node.js 22.**  
TravelHub combines a magazine-quality reading experience with an author publishing studio, hardened session security, and a drag-and-drop image upload pipeline with server-side binary signature verification.

[![Live Frontend](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=flat-square&logo=vercel)](https://travel-hub-blog.vercel.app)
[![Live API](https://img.shields.io/badge/API_Health-Render-46E3B7?style=flat-square&logo=render&logoColor=0B1020)](https://mean-stack-travel-blog-email-azrb.onrender.com/api/health)
![Angular 19](https://img.shields.io/badge/Angular-19-DD0031?style=flat-square&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js 22](https://img.shields.io/badge/Node.js-22-339933?style=flat-square&logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-7_%2F_Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)

> **Live Deployments:**  
> **Frontend:** [travel-hub-blog.vercel.app](https://travel-hub-blog.vercel.app)  
> **Backend API:** [mean-stack-travel-blog-email-azrb.onrender.com/api/health](https://mean-stack-travel-blog-email-azrb.onrender.com/api/health) *(Note: Render free-tier services may take ~30s to wake on first request.)*

---

## Why This Project Stands Out

- **Layered, Strict TypeScript Architecture:** Clear separation of concerns across `routes → controllers → services → repositories → models`, with shared validation schemas (Zod) and consistent `{ success, data, meta, error }` API envelopes.
- **Resilient Repository Pattern:** Business logic depends on a repository interface backed by either **MongoDB/Mongoose** or a seeded **in-memory fallback** (`REQUIRE_DB=false`), enabling zero-config previews and deterministic integration tests without mocking HTTP internals.
- **Hardened Authentication & Session Lifecycle:** Short-lived **in-memory JWT access tokens** (never stored in `localStorage`) paired with **rotating `HttpOnly` refresh cookies**, token-reuse family revocation, CSRF origin/header guards, RBAC (`reader`, `author`, `admin`), and strict resource ownership checks.
- **Production-Ready Drag-and-Drop Image Uploads:** A reusable standalone Angular `ImageDropzoneComponent` supporting profile avatars, story cover photos, and multi-file inline Markdown blog images inserted at the cursor — featuring nested drag tracking, clipboard image paste, keyboard accessibility, instant object-URL previews with cleanup, real `HttpEventType.UploadProgress` reporting, rollback on failure, and **server-side magic-byte inspection** (JPEG, PNG, WebP, AVIF) that deletes spoofed files immediately.
- **Zero-`innerHTML` AST Markdown Renderer:** Story bodies are parsed into a typed AST and rendered declaratively by Angular templates, blocking unsafe URLs (`javascript:`, `//`, `data:image/svg+xml`) by construction.
- **Modern Angular 19 Frontend:** Standalone components, Signals, `ChangeDetectionStrategy.OnPush`, functional route guards and HTTP interceptors, typed reactive forms, and Tailwind CSS with an editorial design system.

---

## System Architecture

```mermaid
flowchart LR
  User["Reader / Author Browser"] --> SPA["Angular 19 SPA<br/>(Vercel)"]
  SPA -->|Bearer JWT + HttpOnly Cookie<br/>REST / Multipart Upload| API["Express TypeScript API<br/>(Render / Node 22)"]
  API --> MW["Middleware Layer<br/>Helmet · CORS · Rate Limit · Auth · Magic-Byte Upload"]
  MW --> Svc["Service Layer<br/>Auth · Posts · Interactions · Comments"]
  Svc --> Repo["Repository Interface"]
  Repo --> Mongo[("MongoDB 7<br/>(Mongoose)")]
  Repo --> Mem[("In-Memory Store<br/>(Preview & Test Fallback)")]
  MW --> Media[("Image Storage<br/>/images (Local / Temp FS)")]
```

---

## Engineering Decisions & Trade-offs

| Decision | Why It Was Chosen | Trade-off & Next Scale Step |
| --- | --- | --- |
| **In-memory access token + rotating `HttpOnly` refresh cookie** | Prevents XSS theft of persistent tokens while supporting seamless silent refresh and replay detection via token-family revocation. | Cross-origin deployments require explicit CORS credentials and `X-Requested-With` CSRF protection (handled in `auth.interceptor.ts` and `verifyCookieCsrf`). |
| **Magic-byte inspection + MIME-derived filenames** | Rejects renamed executables/HTML disguised as images before they can be served, and ignores untrusted client filenames. | Disk uploads work cleanly for single-instance hosts; for multi-instance horizontal scaling, swap storage for signed S3/R2 uploads behind the same `/upload-*` contract. |
| **AST Markdown rendering over `innerHTML` sanitizers** | Eliminates HTML injection surface completely and keeps `MarkdownService` pure so it runs in Node's native test runner without DOM globals. | Supports a focused editorial subset (headings, paragraphs, lists, blockquotes, links, images, emphasis, inline code) rather than full CommonMark tables/HTML. |
| **Repository pattern (`Mongoose` + `MemoryRepository`)** | Keeps service tests fast and deterministic and lets reviewers run the full app immediately even without a local MongoDB instance. | Requires maintaining parity between both repository implementations whenever queries or indexes change. |
| **Automatic slug collision suffixes & server-computed metadata** | Ensures SEO-friendly unique URLs (`-2`, `-3`, …) and guarantees trip duration and reading time cannot drift from source content. | Minor extra lookup during post creation/title updates, indexed uniquely on `slug`. |

---

## Core Features

### Readers
- **Explore Feed:** Server-backed pagination, full-text search, region/country/budget filters, tag chips, and sort controls.
- **Editorial Story Detail:** Rich magazine layout with safe AST-rendered Markdown, inline captioned photography, reading time, trip dates, and author bio.
- **Engagement:** Idempotent like and bookmark toggles plus authenticated story comments (with author-only comment deletion).
- **Profile Management:** Drag-and-drop avatar uploader (click, paste, drag, progress bar, fallback URL, remove/reset) and editable profile details.

### Authors
- **Author Studio (`/studio`):** Full draft → published → archived workflow with live slug preview, computed trip duration, tag editor, and live Markdown preview tab.
- **Cover Photograph Dropzone:** Instant preview, real upload progress, server validation errors with automatic rollback, and manual URL fallback.
- **Multi-File Inline Blog Images:** Drag, paste, or select multiple photographs to upload sequentially with aggregate progress and automatically insert `![Caption](url)` Markdown right at the textarea cursor position.
- **Ownership Enforcement:** Authors can only modify or delete their own stories and cannot publish under another author's identity.

---

## API Reference

All endpoints return a consistent JSON envelope:

```json
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "limit": 9, "total": 12, "totalPages": 2 }
}
```

### Health & Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service status, version, and active database mode |
| `POST` | `/api/auth/register` | Public | Register a `reader` or `author` account; issues access JWT + refresh cookie |
| `POST` | `/api/auth/login` | Public | Authenticate user credentials; issues access JWT + refresh cookie |
| `POST` | `/api/auth/refresh` | Cookie + CSRF | Rotate `HttpOnly` refresh token; revokes family on token reuse |
| `POST` | `/api/auth/logout` | Cookie + CSRF | Revoke active refresh session and clear cookie |
| `GET` | `/api/auth/me` | Bearer JWT | Return current authenticated user profile |
| `PATCH` | `/api/auth/me` | Bearer JWT | Update profile display name, bio, or avatar URL |
| `POST` | `/api/auth/upload-avatar` | Bearer JWT | Multipart `image` upload (JPEG/PNG/WebP/AVIF, ≤ 5 MB, magic-byte checked) |

### Stories, Media & Community

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/posts` | Optional JWT | Paginated story feed with search, region, country, budget, tag, sort, and status filters (`draft`/`archived` require auth + ownership) |
| `GET` | `/api/posts/:slug` | Optional JWT | Fetch single story detail by slug (drafts visible only to owner/admin) |
| `POST` | `/api/posts/upload-cover` | `author` / `admin` | Multipart `image` upload for story cover or inline Markdown images (≤ 5 MB, magic-byte checked) |
| `POST` | `/api/posts` | `author` / `admin` | Create draft or published story with unique slug generation |
| `PATCH` | `/api/posts/:id` | Owner / `admin` | Update story content, metadata, or publishing status |
| `DELETE` | `/api/posts/:id` | Owner / `admin` | Delete story and associated resources |
| `POST` | `/api/posts/:id/like` | Bearer JWT | Toggle story like (idempotent) |
| `POST` | `/api/posts/:id/bookmark` | Bearer JWT | Toggle story bookmark (idempotent) |
| `GET` | `/api/posts/:id/comments` | Optional JWT | List story comments |
| `POST` | `/api/posts/:id/comments` | Bearer JWT | Create comment on a published story |
| `DELETE` | `/api/comments/:commentId` | Owner / `admin` | Delete own comment |

---

## Project Structure

```text
.
├── api/                         # Serverless entry wrapper for full-stack Vercel deploys
├── backend/
│   ├── src/
│   │   ├── config/              # Env parsing, Zod validation, Mongo connection
│   │   ├── controllers/         # Thin HTTP handlers translating requests to services
│   │   ├── middleware/          # Auth/RBAC, CSRF, rate limits, magic-byte image upload
│   │   ├── models/              # Mongoose schemas & domain types
│   │   ├── repositories/        # Repository interface + Mongoose & Memory implementations
│   │   ├── routes/              # Version-clean Express routers
│   │   ├── seed/                # Idempotent travel story seed script
│   │   ├── services/            # Auth, token rotation, posts, comments, interactions
│   │   ├── utils/               # Error taxonomy, logger, password hashing, slug helpers
│   │   ├── validators/          # Shared Zod request schemas
│   │   ├── app.ts               # Express app factory
│   │   ├── bootstrap.ts         # Singleton initializer shared by server & serverless
│   │   └── server.ts            # Node HTTP entrypoint
│   └── tests/                   # API integration, RBAC, token-reuse & upload tests
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/            # Models, API config, Auth/Posts/Markdown services, interceptors, guards
│   │   │   ├── features/        # Explore, Story Detail, Studio, Auth & Profile pages
│   │   │   ├── layout/          # Editorial shell (header & footer)
│   │   │   └── shared/          # ImageDropzoneComponent & MarkdownViewComponent
│   │   └── environments/        # Dev (relative /api) & Prod (Render API) environment configs
│   ├── tests/                   # Pure unit tests for Markdown AST & URL safety
│   └── vercel.json              # Vercel SPA build & /api rewrite config
├── docker-compose.yml           # One-command MongoDB 7 + TravelHub container stack
├── .env.example                 # Documented environment variable template
└── package.json                 # Unified workspace scripts (dev, build, test, typecheck)
```

---

## Quick Start

### Option 1: Local Development (Node 22, MongoDB optional)

```bash
# 1. Install root, backend, and frontend dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Start TravelHub (uses MongoDB if configured; otherwise boots with seeded memory fallback)
npm run dev
```

Open `http://localhost:3000`. The health endpoint is available at `http://localhost:3000/api/health`.

### Option 2: Docker Compose (with MongoDB 7)

```bash
docker compose up --build
```

This starts MongoDB 7 with a health check, builds both frontend and backend, runs the idempotent seed script (`npm run seed`), and serves the app at `http://localhost:3000`.

### Common Workspace Commands

| Command | Action |
| --- | --- |
| `npm run dev` | Start development server on port `3000` |
| `npm run build` | Production build for Angular frontend and TypeScript backend |
| `npm start` | Run compiled Express production server |
| `npm run seed` | Seed MongoDB with sample travel stories and authors |
| `npm test` | Run backend integration tests and frontend unit tests |
| `npm run typecheck` | Strict TypeScript verification across backend, frontend, and root configs |

---

## Testing & Verification

Automated tests run with Node's native test runner (`node --test` + `tsx`):

- **Auth & Session Security:** Registration, duplicate conflict (`409`), login, `HttpOnly` refresh cookie issuance, CSRF cross-origin blocking (`403`), refresh token rotation, and token-reuse family revocation.
- **Authorization & Domain Rules:** Public feed filtering, draft privacy (`401`/`404`), RBAC (`403` for readers on post creation & cover uploads), cross-author ownership checks, `-2` slug collision resolution, idempotent likes/bookmarks, and comment lifecycle.
- **Image Upload Hardening:** Real PNG/JPEG/WebP/AVIF magic-byte verification, MIME-derived `.png` filename enforcement (ignoring spoofed `.evil.html` extensions), spoofed file rejection (`400 VALIDATION_ERROR`) with automatic disk cleanup, and RBAC on `/api/posts/upload-cover`.
- **Markdown Security:** Pure AST unit tests verifying safe image/link parsing and rejection of `javascript:`, protocol-relative `//`, and `data:image/svg+xml` URLs.

```bash
npm test && npm run typecheck
```

---

## Environment Variables

See [`.env.example`](./.env.example) for the complete template. Never commit real secrets.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Runtime mode (`development`, `production`, `test`) |
| `PORT` | `3000` | Server listen port |
| `MONGO_URI` | — | MongoDB connection string |
| `REQUIRE_DB` | `false` | Fail fast if MongoDB is unreachable when `true` |
| `JWT_ACCESS_SECRET` | — | Signing secret for access tokens (32+ random chars recommended) |
| `JWT_REFRESH_SECRET` | — | Signing secret for refresh tokens (32+ random chars recommended) |
| `JWT_SECRET` | — | Optional single-secret fallback used to derive access/refresh keys |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access JWT lifetime |
| `JWT_REFRESH_EXPIRES_DAYS` | `7` | Refresh cookie lifetime in days |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:4200` | Comma-separated allowed browser origins |
| `CLIENT_URL` | — | Optional deployed frontend origin merged into CORS allowlist |
| `SEED_DEFAULT_PASSWORD` | — | Optional password override for `npm run seed` |

---

## Deployment Notes

- **Frontend (Vercel):** Set **Root Directory** to `frontend`. `frontend/vercel.json` configures the Angular 19 production output (`dist/travelhub/browser`), SPA routing fallback, and `/api/*` rewrite, while `frontend/src/environments/environment.prod.ts` targets the live Render API directly.
- **Backend (Render Web Service):** Set **Root Directory** to `backend`, build with `npm install --include=dev && npm run build`, start with `npm start`, and configure `MONGO_URI`, `REQUIRE_DB=true`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CLIENT_URL`.

---

## Production Roadmap

- **Object Storage + Signed Uploads:** Move local `/images` storage to Cloudflare R2 / AWS S3 with presigned PUT URLs and responsive WebP/AVIF variants via CDN.
- **Email Verification & Password Reset:** Plug a transactional email provider (Resend / Postmark / SES) into the existing token lifecycle for verified author badges and self-service recovery.
- **Redis-Backed Rate Limiting & Read Deduplication:** Share rate-limit counters across horizontally scaled instances and track unique story reads cleanly.

---

## Author

**Farzane Kazemi** — Full-Stack Software Engineer  
- GitHub: [github.com/Farzane2630](https://github.com/Farzane2630)  
- LinkedIn: [linkedin.com/in/farzane-kazemi](https://www.linkedin.com/in/farzane-kazemi/)
