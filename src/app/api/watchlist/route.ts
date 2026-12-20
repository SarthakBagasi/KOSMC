import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { videos, watchlist } from "@/db/schema";
import { canViewVideo } from "@/lib/access";
import { requireAuthenticatedUser } from "@/lib/auth";
import { listUserWatchlist } from "@/lib/queries";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/lib/rate-limit";
import { formatZodError, watchlistToggleSchema } from "@/lib/validation";

export async function GET() {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;

  try {
    const items = await listUserWatchlist(authResult.user.id);
    return NextResponse.json({ videos: items });
  } catch (err) {
    console.error("[api/watchlist GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load watchlist." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;
  const user = authResult.user;

  const limit = checkRateLimit(`watchlist:${getClientIdentifier(req, user.id)}`, {
    limit: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many watchlist updates. Please slow down." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = watchlistToggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodError(parsed.error), { status: 400 });
  }

  try {
    const [video] = await db
      .select({
        id: videos.id,
        creatorId: videos.creatorId,
        status: videos.status,
        isPublicGuest: videos.isPublicGuest,
      })
      .from(videos)
      .where(eq(videos.id, parsed.data.videoId))
      .limit(1);

    if (!video || video.status !== "published") {
      return NextResponse.json(
        { error: "Video not found or unavailable." },
        { status: 404 }
      );
    }

    const access = canViewVideo(
      { id: user.id, role: user.role },
      {
        creatorId: video.creatorId,
        status: video.status,
        isPublicGuest: video.isPublicGuest,
      }
    );
    if (!access.allowed) {
      return NextResponse.json({ error: access.reason }, { status: access.status });
    }

    await db
      .insert(watchlist)
      .values({ userId: user.id, videoId: video.id })
      .onConflictDoNothing();

    return NextResponse.json(
      { saved: true, videoId: video.id },
      { status: 201, headers: rateLimitHeaders(limit) }
    );
  } catch (err) {
    console.error("[api/watchlist POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to save video to watchlist." },
      { status: 500 }
    );
  }
}
