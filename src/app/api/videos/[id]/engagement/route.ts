import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { comments, subscriptions, videoLikes, videos } from "@/db/schema";
import { canViewVideo } from "@/lib/access";
import { getCurrentDbUser } from "@/lib/auth";
import { uuidParamSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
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

    const currentUser = await getCurrentDbUser();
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

    const [
      likesRes,
      subsRes,
      commentsRes,
      userLikeRes,
      userSubRes,
    ] = await Promise.all([
      db
        .select({ value: count() })
        .from(videoLikes)
        .where(eq(videoLikes.videoId, video.id)),
      db
        .select({ value: count() })
        .from(subscriptions)
        .where(eq(subscriptions.creatorId, video.creatorId)),
      db
        .select({ value: count() })
        .from(comments)
        .where(eq(comments.videoId, video.id)),
      currentUser
        ? db
            .select({ userId: videoLikes.userId })
            .from(videoLikes)
            .where(
              and(
                eq(videoLikes.videoId, video.id),
                eq(videoLikes.userId, currentUser.id)
              )
            )
            .limit(1)
        : Promise.resolve([]),
      currentUser
        ? db
            .select({ subscriberId: subscriptions.subscriberId })
            .from(subscriptions)
            .where(
              and(
                eq(subscriptions.creatorId, video.creatorId),
                eq(subscriptions.subscriberId, currentUser.id)
              )
            )
            .limit(1)
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      likesCount: Number(likesRes[0]?.value ?? 0),
      liked: userLikeRes.length > 0,
      subscribersCount: Number(subsRes[0]?.value ?? 0),
      subscribed: userSubRes.length > 0,
      commentsCount: Number(commentsRes[0]?.value ?? 0),
      isOwnVideo: Boolean(currentUser && currentUser.id === video.creatorId),
    });
  } catch (err) {
    console.error("[api/videos/[id]/engagement GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load video engagement." },
      { status: 500 }
    );
  }
}
