import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { videoLikes, videos } from "@/db/schema";
import { canViewVideo } from "@/lib/access";
import { getCurrentDbUser } from "@/lib/auth";
import { uuidParamSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    return NextResponse.json(
      { error: "Please sign in to like videos." },
      { status: 401 }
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
      { id: currentUser.id, role: currentUser.role },
      {
        creatorId: video.creatorId,
        status: video.status,
        isPublicGuest: video.isPublicGuest,
      }
    );

    if (!access.allowed) {
      return NextResponse.json({ error: access.reason }, { status: access.status });
    }

    const existing = await db
      .select({ userId: videoLikes.userId })
      .from(videoLikes)
      .where(
        and(
          eq(videoLikes.videoId, video.id),
          eq(videoLikes.userId, currentUser.id)
        )
      )
      .limit(1);

    let liked: boolean;
    if (existing.length > 0) {
      await db
        .delete(videoLikes)
        .where(
          and(
            eq(videoLikes.videoId, video.id),
            eq(videoLikes.userId, currentUser.id)
          )
        );
      liked = false;
    } else {
      await db
        .insert(videoLikes)
        .values({ userId: currentUser.id, videoId: video.id })
        .onConflictDoNothing();
      liked = true;
    }

    const [likesRes] = await db
      .select({ value: count() })
      .from(videoLikes)
      .where(eq(videoLikes.videoId, video.id));

    return NextResponse.json({
      liked,
      likesCount: Number(likesRes?.value ?? 0),
    });
  } catch (err) {
    console.error("[api/videos/[id]/like POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to update like status." },
      { status: 500 }
    );
  }
}
