import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, videos } from "@/db/schema";
import { getCurrentDbUser, requireCreatorUser } from "@/lib/auth";
import { isKeyOwnedByUser, resolveThumbnailUrl } from "@/lib/storage";
import { listBrowseVideos } from "@/lib/queries";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/lib/rate-limit";
import {
  browseQuerySchema,
  createVideoSchema,
  formatZodError,
} from "@/lib/validation";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = browseQuerySchema.safeParse({
    q: url.searchParams.get("q") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
    offset: url.searchParams.get("offset") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(formatZodError(parsed.error), { status: 400 });
  }

  try {
    const currentUser = await getCurrentDbUser();
    const items = await listBrowseVideos({
      isAuthenticated: Boolean(currentUser),
      q: parsed.data.q,
      categorySlug: parsed.data.category,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });

    return NextResponse.json({ videos: items });
  } catch (err) {
    console.error("[api/videos GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load videos." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authResult = await requireCreatorUser();
  if (!authResult.ok) return authResult.response;
  const user = authResult.user;

  const limit = checkRateLimit(`videos:create:${getClientIdentifier(req, user.id)}`, {
    limit: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait before creating another video." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createVideoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodError(parsed.error), { status: 400 });
  }

  const data = parsed.data;

  // Enforce strict per-user prefix ownership on any supplied R2 keys
  if (
    !isKeyOwnedByUser(data.videoKey, user.id) ||
    !isKeyOwnedByUser(data.thumbnailKey, user.id)
  ) {
    return NextResponse.json(
      { error: "Invalid media storage key ownership." },
      { status: 403 }
    );
  }

  try {
    if (data.categoryId !== null) {
      const [cat] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, data.categoryId))
        .limit(1);
      if (!cat) {
        return NextResponse.json(
          { error: "Selected category does not exist." },
          { status: 400 }
        );
      }
    }

    const [created] = await db
      .insert(videos)
      .values({
        ...(data.id ? { id: data.id } : {}),
        creatorId: user.id,
        categoryId: data.categoryId,
        title: data.title,
        description: data.description,
        thumbnailKey: data.thumbnailKey,
        thumbnailUrl: data.thumbnailUrl,
        videoKey: data.videoKey,
        videoUrl: data.videoUrl,
        durationSeconds: data.durationSeconds,
        status: data.status,
        isPublicGuest: data.isPublicGuest,
      })
      .returning();

    return NextResponse.json(
      {
        video: {
          ...created,
          thumbnailUrl: await resolveThumbnailUrl(
            created.thumbnailKey,
            created.thumbnailUrl
          ),
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201, headers: rateLimitHeaders(limit) }
    );
  } catch (err) {
    console.error("[api/videos POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to create video." },
      { status: 500 }
    );
  }
}
