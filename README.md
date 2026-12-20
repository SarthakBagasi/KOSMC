# KOSMC Stream

A production-quality, cinematic dark-mode OTT video streaming platform built with **Next.js (App Router)**, **TypeScript**, **TailwindCSS v4**, **Zod**, **Neon PostgreSQL + Drizzle ORM**, **Clerk Authentication & RBAC**, and **Upstash Blob** (`@upstash/blob` + `@upstash/blob/react`).

---

## Features & Architecture

Three unified experiences in a single responsive application (`#0B0D10` obsidian backdrop, `#14171C` elevated cards, `#3B82F6` ambient blue accent):

1. **Landing Page (`/`)**: Product pitch, three entry cards (**Creator**, **Audience**, **Guest**), and role comparison matrix.
2. **Creator Studio (`/creator`, `/creator/videos/new`, `/creator/videos/[id]/edit`)**:
   - Overview metrics (Total Videos, Published, Drafts, Total Views).
   - Direct-to-Upstash-Blob browser uploads using `uploadHandler` + typed `uploadHooks` with progress bar, cancel, retry, and automatic multipart handling (MP4/WebM up to `25mb`, JPEG/PNG/WebP thumbnails up to `5mb`) plus optional public MP4 URL fallback for demos.
   - Quick Publish/Unpublish toggle, Edit, and Delete with confirmation modal and automatic stored object cleanup.
3. **Audience & Guest Experience (`/browse`, `/watch/[id]`, `/creators/[id]`, `/watchlist`, `/profile`)**:
   - Featured hero banner, category filter chips, debounced live search bar, skeleton loaders, empty states, and toasts.
   - HTML5 player fetching short-lived signed read URLs (`expiresIn: '10m'`) from `/api/videos/[id]/playback` and incrementing views via `POST /api/videos/[id]/view`.
   - Guests can stream public videos (`isPublicGuest = true`) and are prompted with a clean Sign-In / Sign-Up modal on Watchlist clicks.

---

## Security & Multi-Layer RBAC

- **Authentication**: Clerk (`@clerk/nextjs`) manages sessions, registration, login, and logout.
- **Role Locking**: `role` (`'creator' | 'audience'`) is stored in Clerk `publicMetadata.role` and mirrored into Neon `users.role`. It is set **once** during `/onboarding` (via `/api/onboarding`) and can never be changed via API payloads (`profileUpdateSchema` uses `.strict()` to reject `role` tampering).
- **Webhook + Fallback Sync**: Verified Clerk webhook at `POST /api/webhooks/clerk` (using `svix`) syncs `user.created`, `user.updated`, and `user.deleted`. A safe fallback sync runs on the first authenticated request in local dev.
- **Defense in Depth**:
  1. `src/middleware.ts` (`clerkMiddleware`) protects `/creator(.*)`, `/watchlist(.*)`, `/profile(.*)`, and `/onboarding`.
  2. Every API handler checks `await auth()`, resolves the authoritative role from Neon PostgreSQL, and enforces video ownership (`video.creatorId === dbUser.id`) — returning clean `401` / `403` JSON responses.
  3. Upstash Blob upload handler (`src/lib/uploads.ts` → `/api/uploads`) verifies Clerk auth and creator role in `context`, enforces MIME/size constraints, and generates safe server-side object paths scoped to `${dbUser.id}/${uuid}.${ext}` (never trusting client filenames).
  4. Bucket is **private** — videos and uploaded thumbnails are served only via short-lived signed read URLs (`bucket.signedReadUrl`), never via guessable public URLs.
  5. Security headers configured in `next.config.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
  6. Parameterized Drizzle ORM queries (SQLi-safe), React auto-escaping (XSS-safe), Zod validation on all inputs, and lightweight rate limiting on `/api/uploads`, `/api/onboarding`, and mutation routes.

---

## Prerequisites

- **Node.js** 20+ (tested on v22)
- **Neon PostgreSQL** database (https://neon.tech)
- **Clerk** application (https://dashboard.clerk.com)
- **Upstash Blob** private bucket (https://console.upstash.com/blob — optional for seeded public MP4 demos; required for direct uploads)

---

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template and fill in credentials
cp .env.example .env.local

# 3. Push Drizzle schema to Neon PostgreSQL
npm run db:push

# 4. Seed 5 categories, 2 creators, 1 audience user, and 8 demo videos
npm run db:seed

# 5. Start development server
npm run dev
```

Visit `http://localhost:3000`.

---

## Environment Variables (`.env.example`)

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string (`?sslmode=require`) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key (`pk_test_...` / `pk_live_...`) |
| `CLERK_SECRET_KEY` | Clerk secret key (`sk_test_...` / `sk_live_...`) |
| `CLERK_WEBHOOK_SECRET` | Svix signing secret from Clerk Dashboard → Webhooks (`whsec_...`) |
| `UPSTASH_BLOB_TOKEN` | Upstash Blob access token for your **private** bucket (read server-side via `Bucket.fromEnv()`) |

---

## Upstash Blob Setup

1. Open the [Upstash Console → Blob](https://console.upstash.com/blob) and click **Create Bucket**.
2. Choose **Private** access so draft and members-only videos are never publicly accessible via guessable URLs.
3. Copy the generated `UPSTASH_BLOB_TOKEN` and add it to:
   - `.env.local` for local development (`UPSTASH_BLOB_TOKEN="..."`)
   - **Vercel Project Settings → Environment Variables** for deployments
4. No manual bucket CORS setup is required — Upstash Blob's `uploadHandler` (`/api/uploads`) + `uploadHooks` handle presigning, direct browser PUTs, multipart uploads (automatically above 16 MB), retries, and completion verification.

### MVP vs. Scale Trade-Off

- **MVP (Current)**: **Upstash Blob** gives a zero-friction, private object store with a generous **1 GB free tier (no credit card required)** and first-class Next.js `uploadHandler` / `uploadHooks` integration. Video uploads are capped at `25mb` (and thumbnails at `5mb`) to stay comfortably within the free tier.
- **High Video Egress Scale**: Once traffic and catalog sizes grow past the MVP stage, swap the storage implementation inside `src/lib/storage.ts` and `src/lib/uploads.ts` to raw **Cloudflare R2** (zero egress fees) or a dedicated adaptive-bitrate video pipeline (**Mux** or **Cloudflare Stream**).

---

## Clerk Webhook Setup

1. In **Clerk Dashboard → Webhooks → Add Endpoint**, point to:
   - Production: `https://your-domain.vercel.app/api/webhooks/clerk`
   - Local dev: use `ngrok` or `cloudflared` tunnel to `http://localhost:3000/api/webhooks/clerk`
2. Subscribe to events: `user.created`, `user.updated`, `user.deleted`.
3. Copy the **Signing Secret** into `CLERK_WEBHOOK_SECRET`.
4. (Optional but recommended) In **Clerk Dashboard → Sessions → Customize session token**, include:
   ```json
   {
     "publicMetadata": "{{user.public_metadata}}"
   }
   ```
   so `src/middleware.ts` can verify roles at the edge without a round-trip.

---

## Seeded Demo Records

Running `npm run db:seed` creates (idempotently):
- **Categories (5)**: Sci-Fi & Speculative, Documentary, Animation & Shorts, Action & Thriller, Cinematography & Art
- **Users (3)** (database mirror rows for demo catalog & RBAC testing):
  - Creator 1: `aria.vance@kosmc.demo` (`user_demo_creator_aria`)
  - Creator 2: `marcus.solis@kosmc.demo` (`user_demo_creator_marcus`)
  - Audience: `elena.park@kosmc.demo` (`user_demo_audience_elena`)
- **Videos (8)**: 5 public guest published videos, 1 members-only published video, and 2 private creator drafts.

To test authenticated flows interactively, sign up through Clerk via `/sign-up?role=creator` or `/sign-up?role=audience`.

---

## Testing & Quality Commands

```bash
# Typecheck
npm run typecheck

# Unit & RBAC/Validation/Upstash Blob tests (Vitest)
npm test

# Production build
npm run build

# End-to-end tests (Playwright)
npx playwright install chromium
npm run test:e2e
```

For the authenticated Playwright RBAC/ownership tests, provide Clerk storage state files:

```bash
E2E_PUBLIC_VIDEO_ID=<seeded-public-video-uuid> \
E2E_AUDIENCE_STATE=./playwright/.auth/audience.json \
E2E_CREATOR_STATE=./playwright/.auth/creator.json \
E2E_OTHER_CREATOR_VIDEO_ID=<other-creator-video-uuid> \
npm run test:e2e
```

---

## Deploying to Vercel

1. Push the repository to GitHub/GitLab and import into Vercel.
2. Add all environment variables from `.env.example` (including `UPSTASH_BLOB_TOKEN`) under **Project Settings → Environment Variables**.
3. Run `npm run db:push` and `npm run db:seed` against your Neon production branch.
4. Update the Clerk webhook URL with your Vercel domain.
5. Deploy!

---

## Known Limitations

- **Rate Limiter**: Uses an in-memory fixed-window `Map` (`src/lib/rate-limit.ts`). In multi-region serverless deployments, swap the backing store for Upstash Redis or Cloudflare Durable Objects.
- **Signed Playback Window**: Upstash Blob caps signed read URLs at `10m` (600 seconds); long videos will require re-signing playback URLs when migrating to larger assets / adaptive streaming.
- **Video Transcoding**: Direct uploads stream raw MP4/WebM via signed URLs without adaptive bitrate HLS/DASH transcoding. For production scale, integrate Cloudflare Stream or Mux.
- **Analytics**: View counts use a rate-limited atomic counter (`POST /api/videos/[id]/view`). Unique viewer deduplication and watch-time telemetry can be layered on with a dedicated events table.
