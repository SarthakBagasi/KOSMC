import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { canViewVideo } from "@/lib/access";
import { getCurrentDbUser } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  const currentUser = await getCurrentDbUser();
  const limit = checkRateLimit(
    `view:${parsedId.data}:${getClientIdentifier(req, currentUser?.id)}`,
    {
      limit: 5,
      windowMs: 60_000,
    }
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "View already counted recently." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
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
      .where(eq(videos.id, parsedId.data))
      .limit(1);

    if (!video) {
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    }

    const access = canViewVideo(
      currentUser ? { id: currentUser.id, role: currentUser.role } : null,
      {
        creatorId: video.creatorId,
        status: video.status,
        isPublicGuest: video.isPublicGuest,
      }
    );
    if (!access.allowed) {
      return NextResponse.json({ error: access.reason }, { status: access.status });
    }

    const [updated] = await db
      .update(videos)
      .set({ viewsCount: sql`${videos.viewsCount} + 1` })
      .where(eq(videos.id, video.id))
      .returning({ viewsCount: videos.viewsCount });

    return NextResponse.json(
      { viewsCount: updated?.viewsCount ?? 0 },
      { headers: rateLimitHeaders(limit) }
    );
  } catch (err) {
    console.error("[api/videos/[id]/view POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to record view." },
      { status: 500 }
    );
  }
}
