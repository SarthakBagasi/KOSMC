import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { canViewVideo } from "@/lib/access";
import { getCurrentDbUser } from "@/lib/auth";
import {
  createSignedReadUrl,
  isBlobConfigured,
  SIGNED_PLAYBACK_TTL,
} from "@/lib/storage";
import { isValidHttpUrl } from "@/lib/utils";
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
        videoKey: videos.videoKey,
        videoUrl: videos.videoUrl,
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

    if (video.videoKey) {
      if (!isBlobConfigured()) {
        return NextResponse.json(
          { error: "Media storage is temporarily unavailable." },
          { status: 503 }
        );
      }

      const signed = await createSignedReadUrl(video.videoKey, {
        expiresIn: SIGNED_PLAYBACK_TTL,
      });

      return NextResponse.json({
        videoId: video.id,
        url: signed.url,
        expiresIn: signed.expiresIn,
        expiresAt: signed.expiresAt,
        source: "blob",
      });
    }

    if (video.videoUrl && isValidHttpUrl(video.videoUrl)) {
      return NextResponse.json({
        videoId: video.id,
        url: video.videoUrl,
        expiresIn: null,
        expiresAt: null,
        source: "external",
      });
    }

    return NextResponse.json(
      { error: "No playable media source is attached to this video." },
      { status: 404 }
    );
  } catch (err) {
    console.error("[api/videos/[id]/playback GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to resolve playback stream." },
      { status: 500 }
    );
  }
}
