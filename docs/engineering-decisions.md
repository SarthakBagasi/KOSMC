# KOSMC Stream — Engineering Decisions & Trade-Offs

This document records the core architectural decisions behind **KOSMC Stream**, the alternatives evaluated, security mitigations, and the migration path from MVP to large-scale OTT traffic.

---

## 1. Summary of Technology Choices

| Layer | Choice | Alternatives Considered | Why Chosen |
| --- | --- | --- | --- |
| **Framework** | Next.js 15 (App Router) + TypeScript | Vite + Express SPA, Remix | Unified frontend + API + SSR in one repo; Server Components keep initial loads fast and protect DB/Blob credentials on the server. |
| **Styling & Motion** | TailwindCSS v4 + Lenis + Lucide | Chakra UI, MUI, Framer Motion | Full control over a cinematic dark-mode OTT aesthetic without heavy runtime component bundles. Lenis is paused on `/watch/*` so vertical scroll-snap stays crisp. |
| **Database & ORM** | Neon PostgreSQL + Drizzle ORM | Supabase, Prisma, MongoDB | Relational modeling fits creators, videos, watchlists, likes, subscriptions, and comments cleanly. `@neondatabase/serverless` avoids connection exhaustion on Vercel serverless functions. Drizzle emits thin, parameterized SQL with strict TypeScript types. |
| **Auth & RBAC** | Clerk (`@clerk/nextjs` v7 / Core 3) | Auth.js (NextAuth), custom JWT/bcrypt | Managed secure password hashing, session cookies, CSRF handling, and user management out of the box — letting engineering effort focus on RBAC, ownership checks, and media security. |
| **Media Storage** | Upstash Blob (`@upstash/blob`) | Raw Cloudflare R2 (`@aws-sdk/client-s3`), S3, Mux | Private bucket with zero-config `uploadHandler` + typed React `useUpload` hooks, automatic multipart uploads, and a **1 GB free tier (no credit card required)**. Initially prototyped on Cloudflare R2, then migrated to Upstash Blob for simpler MVP setup and zero billing friction. |
| **Validation** | Zod | Yup, Joi, manual checks | Shared type-safe validation schemas across API routes and unit tests; `.strict()` rejects unexpected privilege-escalation fields (e.g., `role`). |
| **Hosting** | Vercel | Railway, Fly.io, AWS ECS | Zero-config Next.js deployments, automatic HTTPS, preview branches, and native environment variable management. |
| **Testing** | Vitest + Playwright | Jest + Cypress | Fast TypeScript-native unit testing for RBAC/validation/storage rules plus real-browser E2E specs for Guest, Audience, and Creator journeys. |

---

## 2. Security Risks & Mitigations

| Risk | Mitigation Implemented |
| --- | --- |
| **Role escalation / tampering** | `role` is assigned **once** in `/api/onboarding` only if absent in both Clerk `publicMetadata` and Neon `users.role`. `profileUpdateSchema` uses `.strict()` to reject unexpected fields. All API routes read the authoritative role from PostgreSQL. |
| **Unauthorized access (IDOR / BOLA)** | Every mutation verifies resource ownership (`video.creatorId === dbUser.id`, `comment.userId === dbUser.id`). Private drafts and members-only videos return `403` / `401` on both page loads and `/api/videos/[id]/playback`. |
| **Guessable / leaked media URLs** | Upstash Blob bucket is **private**. Upload keys are server-generated (`${dbUser.id}/${uuid}.${ext}`), never trusting client filenames. Read URLs are signed for `10m` max. `resolveThumbnailUrl()` always re-signs `thumbnailKey` fresh. |
| **Malicious file uploads** | Server-side MIME allowlist (`video/mp4`, `video/webm`, `image/jpeg`, `image/png`, `image/webp`) and strict size caps (`25 MB` video, `5 MB` thumbnail) enforced in both `src/lib/uploads.ts` and client pre-checks. |
| **SQL injection** | Drizzle ORM parameterized queries everywhere; no raw string interpolation. |
| **XSS & clickjacking** | React escapes all rendered text (zero `dangerouslySetInnerHTML`). Security headers in `next.config.ts`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`. |
| **Abuse / burst traffic** | Lightweight rate limiting on `/api/uploads`, `/api/onboarding`, and mutation routes (`src/lib/rate-limit.ts`). |
| **Secret leakage** | `.env.local` is gitignored; only `.env.example` is committed. `UPSTASH_BLOB_TOKEN`, `CLERK_SECRET_KEY`, and `DATABASE_URL` are server-only (`import "server-only"`). |
| **Error detail leakage** | API handlers log full errors server-side and return clean, generic JSON messages with proper HTTP status codes (`400`, `401`, `403`, `404`, `429`, `500`). |

---

## 3. Notable Engineering Trade-Offs & Challenges

1. **Cloudflare R2 → Upstash Blob Migration (MVP vs. Scale)**
   - **Trade-off**: Upstash Blob simplified direct browser uploads and avoided credit-card setup on a free tier, but caps signed read URLs at `10m` and storage at 1 GB (free tier).
   - **Design**: Storage logic is isolated in `src/lib/storage.ts` and `src/lib/uploads.ts` so migrating to Cloudflare R2 or Mux later touches only two modules.
2. **In-Memory Rate Limiter**
   - **Trade-off**: Zero extra infrastructure for MVP, but state resets across serverless cold starts and isn't shared across regions.
   - **Fix at scale**: Swap the backing store in `src/lib/rate-limit.ts` to **Upstash Redis** (sliding-window limiter).
3. **Clerk Core 3 & Lazy Storage Initialization**
   - New Clerk apps require Core 3 (`@clerk/nextjs` v7+); upgraded `<SignedIn>`/`<SignedOut>` to `<Show>` and updated appearance tokens.
   - `@upstash/blob` validates `UPSTASH_BLOB_TOKEN` eagerly on instantiation; switched to lazy `getBucket()` / `createUploadsHandler()` factories so `next build` succeeds safely without requiring runtime secrets during static analysis.
4. **Preventing Stale Signed Artwork in DB & `localStorage`**
   - Continue Watching originally cached signed thumbnail URLs in `localStorage`, and editing a video could submit an expiring signed URL into `thumbnail_url`.
   - Fixed permanently by passing live server-signed URLs into `ContinueWatchingRow` and ensuring `resolveThumbnailUrl()` always prefers re-signing `thumbnailKey`.
5. **Continue Watching Persistence**
   - Stored in `localStorage` for instant zero-latency MVP resume without adding high-frequency DB write load on every `timeupdate` tick.
   - **At scale**: Sync playback heartbeats (e.g., every 15–30s) to a `watch_progress` table or analytics stream for cross-device resume.

---

## 4. Scaling Strategy (MVP → Production Scale)

1. **Adaptive Bitrate Video Pipeline**: Replace raw MP4/WebM streaming with **Mux** or **Cloudflare Stream** for HLS/DASH transcoding, multi-quality playback (360p–4K), thumbnail sprite scrubbing, and global edge caching.
2. **Zero-Egress Object Storage + CDN**: Migrate raw media masters to **Cloudflare R2** behind a custom CDN domain with signed cookies/tokens.
3. **Distributed Rate Limiting & Caching**: Add **Upstash Redis** for global rate limiting, view-count buffering (flushing batches to Postgres), and hot catalog caching.
4. **Observability & Error Tracking**: Add **Sentry** (exception + trace monitoring), **Vercel Analytics / Speed Insights**, and structured JSON request logging with correlation IDs.
5. **Search & Discovery**: Replace SQL `ILIKE` filtering with Postgres Full-Text Search (`tsvector` + GIN index) or Meilisearch/Typesense as the catalog grows.
6. **Database Hardening**: Move manual schema changes exclusively through versioned Drizzle migrations, add read replicas for heavy browse traffic, and introduce unique-viewer analytics tables.
7. **Clerk Production Instance**: Move from Development keys (`pk_test_...`) to a Production Clerk instance (`pk_live_...`) with a custom domain, verified Svix webhooks, and strict CSP headers.
