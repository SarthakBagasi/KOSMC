import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { comments, users, videos } from "@/db/schema";
import { canViewVideo } from "@/lib/access";
import { getCurrentDbUser } from "@/lib/auth";
import {
  createCommentSchema,
  formatZodError,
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

    const rows = await db
      .select({
        id: comments.id,
        body: comments.body,
        createdAt: comments.createdAt,
        userId: comments.userId,
        authorName: users.fullName,
        authorAvatarUrl: users.avatarUrl,
        authorRole: users.role,
      })
      .from(comments)
      .innerJoin(users, eq(comments.userId, users.id))
      .where(eq(comments.videoId, video.id))
      .orderBy(desc(comments.createdAt))
      .limit(100);

    return NextResponse.json({
      comments: rows.map((r) => ({
        id: r.id,
        body: r.body,
        createdAt: r.createdAt.toISOString(),
        userId: r.userId,
        authorName: r.authorName,
        authorAvatarUrl: r.authorAvatarUrl,
        authorRole: r.authorRole,
        isOwner: Boolean(currentUser && currentUser.id === r.userId),
      })),
    });
  } catch (err) {
    console.error("[api/videos/[id]/comments GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load comments." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    return NextResponse.json(
      { error: "Please sign in to post a comment." },
      { status: 401 }
    );
  }

  let bodyJson: unknown;
  try {
    bodyJson = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsedBody = createCommentSchema.safeParse(bodyJson);
  if (!parsedBody.success) {
    return NextResponse.json(formatZodError(parsedBody.error), { status: 400 });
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

    const [created] = await db
      .insert(comments)
      .values({
        videoId: video.id,
        userId: currentUser.id,
        body: parsedBody.data.body,
      })
      .returning();

    return NextResponse.json(
      {
        comment: {
          id: created.id,
          body: created.body,
          createdAt: created.createdAt.toISOString(),
          userId: currentUser.id,
          authorName: currentUser.fullName,
          authorAvatarUrl: currentUser.avatarUrl,
          authorRole: currentUser.role,
          isOwner: true,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/videos/[id]/comments POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to post comment." },
      { status: 500 }
    );
  }
}
