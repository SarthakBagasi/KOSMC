# KOSMC Stream — System Architecture

This document describes the end-to-end architecture, authentication & authorization flow, media upload/delivery pipeline, and database schema for **KOSMC Stream**.

Live deployment: **[https://kosmc-flax.vercel.app](https://kosmc-flax.vercel.app)**

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
  subgraph Client["Client (Browser / Mobile)"]
    UI["Next.js App Router UI\n(React 19 + TailwindCSS v4 + Lenis)"]
    Player["Custom HTML5 Player\n(16:9 Stage + Ambilight)"]
    UploadHook["Upstash Blob\nuseUpload Hook"]
  end

  subgraph Vercel["Vercel Serverless & Edge"]
    MW["src/middleware.ts\n(clerkMiddleware RBAC Gate)"]
    RSC["Server Components\n(/, /browse, /watch, /creator, /watchlist, /profile)"]
    API["Route Handlers\n(/api/videos, /api/uploads, /api/profile,\n/api/watchlist, /api/onboarding,\n/api/creators/[id]/subscribe, /api/webhooks/clerk)"]
  end

  subgraph Services["Managed Cloud Services"]
    Clerk["Clerk Auth\n(Sessions, Cookies, publicMetadata.role,\nSvix Webhooks)"]
    Neon[("Neon PostgreSQL\n(Drizzle ORM · Serverless Driver)")]
    Blob["Upstash Blob\n(Private Object Bucket)"]
  end

  UI -->|"HTTPS Requests"| MW
  MW -->|"Session Verify"| Clerk
  MW --> RSC
  MW --> API
  RSC -->|"Parameterized Queries"| Neon
  RSC -->|"Sign Thumbnail Read URLs (10m)"| Blob
  API -->|"auth() + DB Role & Ownership"| Clerk
  API -->|"Parameterized Queries"| Neon
  UploadHook -->|"1. Request Upload Token"| API
  API -->|"2. Scoped Path & Constraints"| Blob
  UploadHook -->|"3. Direct Browser PUT / Multipart"| Blob
  Player -->|"GET /api/videos/[id]/playback"| API
  API -->|"Signed Read URL (10m)"| Blob
  Player -->|"Direct Stream (HTTP 206)"| Blob
  Clerk -->|"Svix-Signed User Webhooks"| API
```

### Key Boundaries
- **Edge (`src/middleware.ts`)**: Blocks unauthenticated access to `/creator(.*)`, `/watchlist(.*)`, `/profile(.*)`, and `/onboarding`, and redirects non-creator users away from `/creator(.*)` immediately.
- **Server / API Layer (`src/app/api/**`)**: Never trusts client-provided roles, user IDs, or filenames. Every protected route calls `await auth()`, reads the authoritative role from Neon PostgreSQL, and verifies resource ownership (`video.creatorId === dbUser.id` or `comment.userId === dbUser.id`).
- **Private Media Plane (`Upstash Blob`)**: Bucket is **private**. Direct uploads use server-generated UUID paths scoped to `${dbUser.id}/${uuid}.${ext}`, and playback/artwork URLs are signed for `10m` max after authorization checks pass.

---

## 2. Authentication & Multi-Layer RBAC Flow

```mermaid
sequenceDiagram
  actor U as User
  participant B as Browser
  participant MW as Edge Middleware
  participant API as Next.js API
  participant C as Clerk
  participant DB as Neon PostgreSQL

  U->>B: Choose "Join as Creator" or "Join as Audience"
  B->>C: Register via /sign-up?role=<role>
  C-->>B: Session cookie + redirect to /onboarding?role=<role>
  B->>API: POST /api/onboarding { role, fullName }
  API->>DB: Check existing user by clerkId
  alt Role already locked
    API-->>B: 403 Forbidden (role cannot be changed)
  else First onboarding
    API->>C: setClerkRoleOnce(userId, role)
    API->>DB: Insert user row (authoritative role)
    API-->>B: 201 Created { redirectTo }
  end

  Note over B,DB: Subsequent Protected Request (e.g. Create / Edit Video)
  B->>MW: Request /creator or POST /api/videos
  MW->>C: Validate session cookie
  MW-->>API: Forward request
  API->>C: await auth()
  API->>DB: Fetch user role + video creatorId
  API-->>B: 401 (Guest) / 403 (Wrong role or non-owner) / 200 (Authorized)
```

### Permission Matrix
| Capability | Guest | Audience | Creator |
| --- | :---: | :---: | :---: |
| View `/`, public `/browse`, creator channels | Yes | Yes | Yes |
| Play published `isPublicGuest = true` videos | Yes | Yes | Yes |
| Play published members-only videos | No (`401`) | Yes | Yes |
| Save/manage personal Watchlist | No (modal / `401`) | Yes | Yes |
| Like videos, subscribe, post/delete own comments | No (modal / `401`) | Yes | Yes |
| Edit own profile (`fullName`, `bio`; `role` read-only) | No | Yes | Yes |
| Access `/creator`, upload/manage **own** videos | No | No (`403`) | Yes |
| Edit/delete **another creator's** video | No | No (`403`) | No (`403`) |

---

## 3. Media Upload & Signed Playback Flow

```mermaid
sequenceDiagram
  actor C as Creator
  actor V as Viewer (Guest / Audience / Creator)
  participant UI as VideoForm / WatchPlayer
  participant UP as POST /api/uploads
  participant PB as GET /api/videos/[id]/playback
  participant DB as Neon PostgreSQL
  participant BL as Upstash Blob (Private)

  Note over C,BL: Direct Upload Flow
  C->>UI: Drop MP4/WebM (<=25 MB) or Thumbnail (<=5 MB)
  UI->>UI: Auto-detect duration + validate MIME/size
  UI->>UP: Request presigned upload via useUpload()
  UP->>DB: Verify Clerk auth + authoritative role === 'creator'
  UP-->>UI: Server-scoped path (${dbUser.id}/${uuid}.${ext})
  UI->>BL: Direct PUT (auto multipart >16 MB) with progress/cancel/retry
  BL-->>UI: Uploaded object path
  UI->>DB: POST /api/videos { videoKey, thumbnailKey, ... }

  Note over V,BL: Authorized Playback Flow
  V->>UI: Open /watch/[id]
  UI->>PB: GET /api/videos/[id]/playback
  PB->>DB: Read video visibility & viewer role
  alt Draft & non-owner OR members-only & guest
    PB-->>UI: 401 / 403 JSON error
  else Allowed & stored in Upstash Blob
    PB->>BL: signedReadUrl(videoKey, { expiresIn: '10m' })
    PB-->>UI: { url, expiresIn, source: 'blob' }
    UI->>BL: Stream MP4 (HTTP 206 Range requests)
  else Allowed & external demo URL
    PB-->>UI: { url, source: 'external' }
  end
```

> **Note on thumbnails**: `resolveThumbnailUrl()` in `src/lib/storage.ts` always re-signs `thumbnailKey` fresh on every server render and ignores any accidental `.r2.cloudflarestorage.com/` URL stored in `thumbnail_url`, preventing expired artwork bugs.

---

## 4. Database Schema (ER Diagram)

```mermaid
erDiagram
  users {
    uuid id PK
    text clerk_id UK "Unique Clerk user ID"
    text full_name
    text email UK
    user_role role "creator | audience (immutable)"
    text bio
    text avatar_url "nullable"
    timestamptz created_at
  }

  categories {
    serial id PK
    text name UK
    text slug UK
  }

  videos {
    uuid id PK
    uuid creator_id FK "-> users.id (CASCADE)"
    integer category_id FK "-> categories.id (SET NULL)"
    text title
    text description
    text thumbnail_key "Private Blob key (nullable)"
    text thumbnail_url "External demo fallback (nullable)"
    text video_key "Private Blob key (nullable)"
    text video_url "External demo fallback (nullable)"
    integer duration_seconds
    video_status status "draft | published"
    boolean is_public_guest
    integer views_count
    timestamptz created_at
    timestamptz updated_at
  }

  watchlist {
    uuid user_id PK, FK "-> users.id (CASCADE)"
    uuid video_id PK, FK "-> videos.id (CASCADE)"
    timestamptz created_at
  }

  video_likes {
    uuid user_id PK, FK "-> users.id (CASCADE)"
    uuid video_id PK, FK "-> videos.id (CASCADE)"
    timestamptz created_at
  }

  subscriptions {
    uuid subscriber_id PK, FK "-> users.id (CASCADE)"
    uuid creator_id PK, FK "-> users.id (CASCADE)"
    timestamptz created_at
  }

  comments {
    uuid id PK
    uuid video_id FK "-> videos.id (CASCADE)"
    uuid user_id FK "-> users.id (CASCADE)"
    text body
    timestamptz created_at
  }

  users ||--o{ videos : "creates"
  categories ||--o{ videos : "categorizes"
  users ||--o{ watchlist : "saves"
  videos ||--o{ watchlist : "saved_in"
  users ||--o{ video_likes : "likes"
  videos ||--o{ video_likes : "liked_by"
  users ||--o{ subscriptions : "subscribes"
  users ||--o{ subscriptions : "subscribed_by"
  videos ||--o{ comments : "has"
  users ||--o{ comments : "authors"
```

### Indexes
- `videos`: `videos_creator_id_idx`, `videos_category_id_idx`, `videos_status_idx`
- `video_likes`: composite PK `(user_id, video_id)` + `video_likes_video_id_idx`
- `subscriptions`: composite PK `(subscriber_id, creator_id)` + `subscriptions_creator_id_idx`
- `comments`: `comments_video_id_idx`
- `watchlist`: composite PK `(user_id, video_id)`
