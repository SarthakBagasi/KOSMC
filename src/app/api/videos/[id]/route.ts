import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, videos } from "@/db/schema";
import { canManageVideo, canViewVideo } from "@/lib/access";
import { getCurrentDbUser, requireCreatorUser } from "@/lib/auth";
import {
  deleteStoredObject,
  isKeyOwnedByUser,
  resolveThumbnailUrl,
} from "@/lib/storage";
import { getVideoWithDetails } from "@/lib/queries";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/lib/rate-limit";
import {
  formatZodError,
  updateVideoSchema,
  uuidParamSchema,
} from "@/lib/validation";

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
    const video = await getVideoWithDetails(parsedId.data);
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

    return NextResponse.json({ video });
  } catch (err) {
    console.error("[api/videos/[id] GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load video." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  const authResult = await requireCreatorUser();
  if (!authResult.ok) return authResult.response;
  const user = authResult.user;

  const limit = checkRateLimit(`videos:update:${getClientIdentifier(req, user.id)}`, {
    limit: 40,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please try again shortly." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = updateVideoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodError(parsed.error), { status: 400 });
  }

  try {
    const [existing] = await db
      .select()
      .from(videos)
      .where(eq(videos.id, parsedId.data))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    }

    const manageAccess = canManageVideo(
      { id: user.id, role: user.role },
      { creatorId: existing.creatorId }
    );
    if (!manageAccess.allowed) {
      return NextResponse.json(
        { error: manageAccess.reason },
        { status: manageAccess.status }
      );
    }

    const data = parsed.data;

    if (
      (data.videoKey !== undefined && !isKeyOwnedByUser(data.videoKey, user.id)) ||
      (data.thumbnailKey !== undefined &&
        !isKeyOwnedByUser(data.thumbnailKey, user.id))
    ) {
      return NextResponse.json(
        { error: "Invalid media storage key ownership." },
        { status: 403 }
      );
    }

    if (data.categoryId !== undefined && data.categoryId !== null) {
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

    const nextVideoKey =
      data.videoKey !== undefined ? data.videoKey : existing.videoKey;
    const nextVideoUrl =
      data.videoUrl !== undefined ? data.videoUrl : existing.videoUrl;

    if (!nextVideoKey && !nextVideoUrl) {
      return NextResponse.json(
        {
          error:
            "Video must keep either an uploaded media file or a valid video URL.",
        },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(videos)
      .set({
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.durationSeconds !== undefined
          ? { durationSeconds: data.durationSeconds }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.isPublicGuest !== undefined
          ? { isPublicGuest: data.isPublicGuest }
          : {}),
        ...(data.thumbnailKey !== undefined
          ? { thumbnailKey: data.thumbnailKey }
          : {}),
        ...(data.thumbnailUrl !== undefined
          ? { thumbnailUrl: data.thumbnailUrl }
          : {}),
        ...(data.videoKey !== undefined ? { videoKey: data.videoKey } : {}),
        ...(data.videoUrl !== undefined ? { videoUrl: data.videoUrl } : {}),
        updatedAt: new Date(),
      })
      .where(eq(videos.id, existing.id))
      .returning();

    // Clean up superseded Upstash Blob objects
    if (
      data.videoKey !== undefined &&
      existing.videoKey &&
      existing.videoKey !== data.videoKey
    ) {
      await deleteStoredObject(existing.videoKey);
    }
    if (
      data.thumbnailKey !== undefined &&
      existing.thumbnailKey &&
      existing.thumbnailKey !== data.thumbnailKey
    ) {
      await deleteStoredObject(existing.thumbnailKey);
    }

    return NextResponse.json(
      {
        video: {
          ...updated,
          thumbnailUrl: await resolveThumbnailUrl(
            updated.thumbnailKey,
            updated.thumbnailUrl
          ),
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
      },
      { headers: rateLimitHeaders(limit) }
    );
  } catch (err) {
    console.error("[api/videos/[id] PATCH] Error:", err);
    return NextResponse.json(
      { error: "Unable to update video." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, context: RouteContext) {
  const authResult = await requireCreatorUser();
  if (!authResult.ok) return authResult.response;
  const user = authResult.user;

  const limit = checkRateLimit(`videos:delete:${getClientIdentifier(req, user.id)}`, {
    limit: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please try again shortly." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  try {
    const [existing] = await db
      .select()
      .from(videos)
      .where(eq(videos.id, parsedId.data))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    }

    const manageAccess = canManageVideo(
      { id: user.id, role: user.role },
      { creatorId: existing.creatorId }
    );
    if (!manageAccess.allowed) {
      return NextResponse.json(
        { error: manageAccess.reason },
        { status: manageAccess.status }
      );
    }

    await db.delete(videos).where(eq(videos.id, existing.id));

    // Delete associated Upstash Blob objects after DB record removal
    await Promise.all([
      deleteStoredObject(existing.videoKey),
      deleteStoredObject(existing.thumbnailKey),
    ]);

    return NextResponse.json(
      { deleted: true, id: existing.id },
      { headers: rateLimitHeaders(limit) }
    );
  } catch (err) {
    console.error("[api/videos/[id] DELETE] Error:", err);
    return NextResponse.json(
      { error: "Unable to delete video." },
      { status: 500 }
    );
  }
}
