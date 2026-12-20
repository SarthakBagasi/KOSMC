---
marp: true
theme: default
paginate: true
backgroundColor: "#0B0D10"
color: "#F8FAFC"
---

# KOSMC Stream
### Independent Cinema & Creator OTT Platform

**Product Engineering Assignment — KOSMC AI**
Built by **Sarthak Bagasi**

- Live App: [kosmc-flax.vercel.app](https://kosmc-flax.vercel.app)
- Repository: [github.com/SarthakBagasi/KOSMC](https://github.com/SarthakBagasi/KOSMC)

---

## 1. Product Understanding

Three distinct experiences inside **one unified application**, backend, and auth system:

- **Creator (`/creator/*`)**: Dedicated studio to upload, manage drafts, control guest visibility, publish/unpublish, and track views, likes, and subscribers.
- **Audience (`/browse`, `/watch/[id]`, `/watchlist`, `/profile`)**: Cinematic OTT discovery with hero carousel, Continue Watching, Top Picks, likes, subscriptions, comments, and personal watchlist.
- **Guest**: Explore `/` and `/browse`, watch public (`isPublicGuest = true`) films, view creator channels — strictly blocked from private/authenticated actions with sign-in prompts and backend `401`/`403` enforcement.

---

## 2. System Architecture

- **Frontend & API**: Next.js 15 (App Router), React 19, TypeScript, TailwindCSS v4, Lenis
- **Edge Layer**: `clerkMiddleware` protects `/creator/*`, `/watchlist`, `/profile`, `/onboarding`
- **Database**: Neon Serverless PostgreSQL + Drizzle ORM (parameterized queries)
- **Authentication**: Clerk Core 3 (`publicMetadata.role` + Svix webhooks + fallback DB sync)
- **Media Plane**: Upstash Blob (**private** bucket, signed read URLs, direct browser PUT)
- **Hosting**: Vercel (HTTPS, serverless APIs, environment variable isolation)

*Full Mermaid system & ER diagrams: [`docs/architecture.md`](architecture.md)*

---

## 3. Technology Choices & Reasoning

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 15 + TS | Unified SSR + API + UI; secrets stay server-only |
| DB / ORM | Neon + Drizzle | Serverless-safe Postgres + type-safe parameterized SQL |
| Auth | Clerk Core 3 | Proven session security, cookies, CSRF, webhooks |
| Storage | Upstash Blob | Private bucket + `useUpload` hooks + 1 GB free tier |
| Validation | Zod | Strict runtime contracts across routes & unit tests |
| Testing | Vitest + Playwright | Fast unit tests + real-browser RBAC E2E specs |

---

## 4. Security & Multi-Layer RBAC

1. **Immutable Role Lock**: `role` (`creator | audience`) is set **once** in `/api/onboarding` only if absent in both Clerk and Neon — tamper attempts return `403`.
2. **Defense in Depth**: Edge middleware → `await auth()` → authoritative DB role lookup → ownership check (`video.creatorId === dbUser.id`, `comment.userId === dbUser.id`).
3. **Strict Input Hardening**: Zod schemas (`.strict()` on profile updates), Drizzle parameterized queries (SQLi-safe), React escaping (XSS-safe), security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`).
4. **Abuse Protection & Secrets**: Rate limiting on uploads/onboarding/mutations; zero secrets committed (`.env.local` gitignored).

---

## 5. Core User Workflows

- **Creator Flow**: Sign up → role locked → Studio analytics → drag-and-drop MP4 (auto-duration detection + live card preview) → save Draft or Publish → toggle Guest vs. Members-Only → edit/delete with Blob cleanup.
- **Audience Flow**: Browse hero + Continue Watching + Top Picks → filter/search (`Ctrl+K`) → Watch vertical scroll-snap feed → Like, Comment (drawer), Subscribe, Save to Watchlist → resume playback (`?t=`).
- **Guest Flow**: Instant access to public catalog & playback → restricted actions prompt login modal and return `401`/`403` on the backend.

---

## 6. Database Schema & Media Handling

**7 Normalized PostgreSQL Tables** (indexed & cascading):
- Core: `users`, `categories`, `videos`, `watchlist`
- Engagement: `video_likes`, `subscriptions`, `comments`

**Private Media Security**:
- Server generates scoped UUID paths (`${dbUser.id}/${uuid}.${ext}`), never trusting client filenames.
- Enforces MIME allowlist & size caps (`25 MB` video, `5 MB` thumbnail).
- Playback & thumbnails served strictly via short-lived signed read URLs (`10m` max), re-signed fresh on every render.

---

## 7. Deployment & Hosting

- **Hosted on Vercel** from `SarthakBagasi/KOSMC` (`main`).
- **Neon PostgreSQL**: Versioned SQL migrations (`0000_warm_the_hand.sql`, `0001_engagement_tables.sql`) + idempotent `npm run db:seed`.
- **Environment Variables**: `DATABASE_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `UPSTASH_BLOB_TOKEN`.
- **Demo Evaluation Accounts**: Dedicated Clerk test accounts (`creator+clerk_test@example.com` / `audience+clerk_test@example.com`, verification code `424242`).

---

## 8. Testing & Quality Assurance

- **Type Safety**: `npm run typecheck` (`tsc --noEmit`) — strict mode, 0 errors.
- **Unit Tests (Vitest)**:
  - RBAC access & ownership matrix (`tests/unit/access.test.ts`)
  - Rate limiter window & enforcement (`tests/unit/rate-limit.test.ts`)
  - Upstash Blob MIME/size/path constraints (`tests/unit/storage.test.ts`)
  - Zod validation, PATCH safety, XSS URL rejection, comment rules (`tests/unit/validation.test.ts`)
- **E2E Specs (Playwright)**: Guest blocked from `/creator`, Audience blocked from creator mutations (`403`), Creator ownership isolation (`tests/e2e/kosmc.spec.ts`).

---

## 9. Challenges, Trade-Offs & Scaling Plan

**Key Challenges Solved**:
- Migrated R2 → Upstash Blob with lazy init so `next build` succeeds without runtime secrets.
- Upgraded to Clerk Core 3 (`<Show>`, updated theme tokens).
- Fixed React Strict Mode playback stall with `AbortController`.
- Prevented expired signed thumbnail URLs from being cached in `localStorage` or persisted during video edits.

**MVP → Scale Roadmap**:
- **Video**: Mux / Cloudflare Stream (HLS adaptive bitrate) + R2 zero-egress storage.
- **Rate Limits & Views**: Upstash Redis sliding-window + batched view counters.
- **Search & Observability**: Postgres FTS / Typesense + Sentry + Vercel Analytics.
- **Cross-Device Resume**: Sync Continue Watching to a DB `watch_progress` table.
