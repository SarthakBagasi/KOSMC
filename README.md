# KOSMC Stream

A responsive, cinematic dark-mode OTT video streaming platform built with **Next.js 15 (App Router)**, **TypeScript**, **TailwindCSS v4**, **Zod**, **Neon PostgreSQL + Drizzle ORM**, **Clerk Authentication & RBAC (Core 3)**, **Upstash Blob** (`@upstash/blob` + `@upstash/blob/react`), and **Lenis**.

- **Live Deployment:** [https://kosmc-flax.vercel.app](https://kosmc-flax.vercel.app)
- **Repository:** [https://github.com/SarthakBagasi/KOSMC](https://github.com/SarthakBagasi/KOSMC)
- **Architecture & ER Diagrams:** [`docs/architecture.md`](docs/architecture.md)
- **Engineering Decisions & Trade-Offs:** [`docs/engineering-decisions.md`](docs/engineering-decisions.md)
- **Presentation Deck (10 Slides):** [`docs/presentation.md`](docs/presentation.md)

---

## Demo Credentials (Live Evaluation)

> Clerk is running in **Development mode** for this evaluation. If prompted for a verification code on a new browser/device, enter **`424242`**.

| Role | Email | Password |
| --- | --- | --- |
| **Creator** | `creator+clerk_test@example.com` | `kosmccreator2026` |
| **Audience** | `audience+clerk_test@example.com` | `kosmcviewer2026` |
| **Guest** | *(no login required — click **Continue as Guest** on `/`)* | — |

You can also register fresh accounts via `/sign-up?role=creator` or `/sign-up?role=audience`.

---

## Features

Three unified experiences in a single responsive application (`#0B0D10` obsidian backdrop, `#14171C` elevated surfaces, `#3B82F6` ambient blue accent):

1. **Landing Page (`/`)**:
   - Cinematic crossfading backdrop slider, three entry cards (**Creator**, **Audience**, **Guest**), **Now Streaming** horizontal shelf, interactive **Three experiences, one platform** showcase, and role access comparison cards.
2. **Creator Studio (`/creator`, `/creator/videos/new`, `/creator/videos/[id]/edit`)**:
   - Unboxed live analytics strip (**Total Views**, **Subscribers**, **Likes**, **Videos**, **Live**, **Drafts**).
   - Drag-and-drop direct-to-Upstash-Blob uploads with auto-duration detection, live progress, cancel/retry, instant local thumbnail preview, and collapsible external MP4 URL fallback.
   - Live 16:9 catalog card preview, Draft/Published toggle, Guest vs. Members-Only visibility switch, search/sort/grid-or-list view, and delete confirmation modal with stored object cleanup.
3. **Audience & Guest Experience (`/browse`, `/watch/[id]`, `/creators/[id]`, `/watchlist`, `/profile`)**:
   - **Browse**: Full-bleed hero carousel, **Continue Watching** shelf (auto-resumes at `?t=<seconds>`), **Top Picks Today** ranked rail, **All Originals** grid with genre filter chips, sorting, and live debounced `Ctrl+K` navbar search.
   - **Watch**: Vertical scroll-snap feed (`100dvh`-safe on mobile), custom 16:9 cinema player with blurred ambient pillarbox backdrop for portrait clips, hover timeline scrub, keyboard shortcuts (`Space`, `M`, `F`), **Like**, **Save**, **Comments** floating drawer (post/delete/sort), **Subscribe**, and **Share** controls.
   - **Creator Channels (`/creators/[id]`)**: Seamless ambient channel header, live Subscribe button with count, share link, and sortable/filterable releases grid.
   - **Watchlist (`/watchlist`)**: Personal screening queue with genre chips, **Grid / Queue List** toggle, and quick remove.
   - **Profile (`/profile`)**: Edit `fullName` and `bio` (`role` is strictly read-only) plus themed Clerk **Account & Security** modal.
   - **Smooth Scrolling**: Global **Lenis** smooth scroll (automatically paused on `/watch/*` to preserve crisp scroll-snap playback).

---

## Security & Multi-Layer RBAC

- **Authentication**: Clerk (`@clerk/nextjs` v7 / Core 3) manages sessions, cookies, registration, login, and logout.
- **Immutable Role Lock**: `role` (`'creator' | 'audience'`) is stored in Clerk `publicMetadata.role` and mirrored into Neon `users.role`. It is assigned **once** during `/onboarding` (`/api/onboarding`) and rejected (`403`) on any attempt to overwrite or escalate via API payloads (`profileUpdateSchema` uses `.strict()`).
- **Webhook + Fallback Sync**: Verified Clerk webhook at `POST /api/webhooks/clerk` (`svix`) syncs `user.created`, `user.updated`, and `user.deleted`. A safe fallback sync runs on first authenticated request for local dev / fresh accounts.
- **Defense in Depth**:
  1. `src/middleware.ts` (`clerkMiddleware`) protects `/creator(.*)`, `/watchlist(.*)`, `/profile(.*)`, and `/onboarding`.
  2. Every API handler verifies `await auth()`, reads the authoritative role from Neon PostgreSQL, and enforces ownership (`video.creatorId === dbUser.id`, `comment.userId === dbUser.id`), returning clean `401` / `403` JSON responses.
  3. Upstash Blob upload handler (`src/lib/uploads.ts` → `/api/uploads`) verifies creator role, enforces MIME/size limits (`25 MB` video, `5 MB` thumbnail), and generates safe UUID paths scoped to `${dbUser.id}/${uuid}.${ext}`.
  4. Bucket is **private** — videos and uploaded thumbnails are served only via short-lived signed read URLs (`expiresIn: '10m'`). `resolveThumbnailUrl()` always re-signs `thumbnailKey` fresh.
  5. Security headers in `next.config.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
  6. Parameterized Drizzle ORM queries (SQLi-safe), React auto-escaping (XSS-safe), Zod input validation, and rate limiting on `/api/uploads`, `/api/onboarding`, and mutation routes.

See [`docs/architecture.md`](docs/architecture.md) and [`docs/engineering-decisions.md`](docs/engineering-decisions.md) for diagrams, trade-offs, and scaling details.

---

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template and fill in credentials
cp .env.example .env.local

# 3. Push schema (or apply SQL migrations in drizzle/0000_*.sql and drizzle/0001_engagement_tables.sql)
npm run db:push

# 4. Seed 5 categories, 2 creators, 1 audience user, and 8 demo videos
npm run db:seed

# 5. Start development server
npm run dev
```

Visit `http://localhost:3000`.

### Environment Variables (`.env.example`)

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string (`?sslmode=require`) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key (`pk_test_...` / `pk_live_...`) |
| `CLERK_SECRET_KEY` | Clerk secret key (`sk_test_...` / `sk_live_...`) |
| `CLERK_WEBHOOK_SECRET` | Svix signing secret from Clerk Dashboard → Webhooks (`whsec_...`) |
| `UPSTASH_BLOB_TOKEN` | Upstash Blob access token for your **private** bucket |

---

## Database Migrations & Seed

- `drizzle/0000_warm_the_hand.sql`: core tables (`users`, `categories`, `videos`, `watchlist`).
- `drizzle/0001_engagement_tables.sql`: engagement tables (`video_likes`, `subscriptions`, `comments`).
- `npm run db:seed` idempotently inserts 5 categories, 3 demo DB mirror users, and 8 demo videos (5 public guest, 1 members-only, 2 private drafts) using verified HTTP-206 sample MP4 streams and 16:9 Unsplash stills.

---

## Testing & Verification Commands

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit tests (RBAC, rate-limit, storage, Zod validation)
npm run build       # Production Next.js build
npm run test:e2e    # Playwright E2E tests (see playwright.config.ts)
```

---

## Deploying to Vercel

1. Import `SarthakBagasi/KOSMC` into [vercel.com/new](https://vercel.com/new).
2. Add all environment variables from `.env.example`.
3. Ensure both SQL migrations (`0000_warm_the_hand.sql`, `0001_engagement_tables.sql`) are applied to Neon and run `npm run db:seed`.
4. Configure Clerk allowed origins / redirect URLs and webhook endpoint `https://<your-domain>.vercel.app/api/webhooks/clerk`.

---

## Known Limitations

- **In-Memory Rate Limiter**: Fixed-window `Map` (`src/lib/rate-limit.ts`) resets across serverless cold starts; swap to Upstash Redis at scale.
- **Signed URL Window**: Upstash Blob caps signed read URLs at `10m` (600s).
- **No Adaptive Transcoding**: Streams raw MP4/WebM without HLS/DASH transcoding; migrate to Mux or Cloudflare Stream at high egress scale.
- **Continue Watching Storage**: Stored in `localStorage` for instant MVP resume (always paired with live server-signed thumbnails).
- **Clerk Development Instance**: Currently deployed with Clerk Development keys (`+clerk_test` / `424242` for convenient evaluator access). Switch to a Clerk Production instance for public launch.

---

## Third-Party Services & AI Disclosure

- **Managed Services**: [Vercel](https://vercel.com) (hosting), [Neon](https://neon.tech) (serverless PostgreSQL), [Clerk](https://clerk.com) (authentication), [Upstash Blob](https://upstash.com) (private object storage).
- **Sample Media**: Public demo MP4 streams from `vjs.zencdn.net`, `media.w3.org`, `test-videos.co.uk`, `interactive-examples.mdn.mozilla.net`, and `w3schools.com`; artwork from Unsplash.
- **AI-Assisted Development**: Built with significant AI coding assistance (architecture scaffolding, UI refinement, migration scripts, unit tests, and documentation). All architecture decisions, flows, security checks, and deployment configuration were reviewed, tested, and verified end to end.
