import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { comments } from "@/db/schema";
import { getCurrentDbUser } from "@/lib/auth";
import { uuidParamSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string; commentId: string }>;
}

export async function DELETE(_req: Request, context: RouteContext) {
  const { id, commentId } = await context.params;
  const parsedVideoId = uuidParamSchema.safeParse(id);
  const parsedCommentId = uuidParamSchema.safeParse(commentId);
  if (!parsedVideoId.success || !parsedCommentId.success) {
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    return NextResponse.json(
      { error: "Please sign in to delete comments." },
      { status: 401 }
    );
  }

  try {
    const [existing] = await db
      .select({ id: comments.id, userId: comments.userId })
      .from(comments)
      .where(
        and(
          eq(comments.id, parsedCommentId.data),
          eq(comments.videoId, parsedVideoId.data)
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Comment not found." }, { status: 404 });
    }

    if (existing.userId !== currentUser.id) {
      return NextResponse.json(
        { error: "You can only delete your own comments." },
        { status: 403 }
      );
    }

    await db.delete(comments).where(eq(comments.id, existing.id));

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("[api/videos/[id]/comments/[commentId] DELETE] Error:", err);
    return NextResponse.json(
      { error: "Unable to delete comment." },
      { status: 500 }
    );
  }
}
