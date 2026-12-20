import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { watchlist } from "@/db/schema";
import { requireAuthenticatedUser } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/lib/rate-limit";
import { uuidParamSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ videoId: string }>;
}

export async function DELETE(req: Request, context: RouteContext) {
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

  const { videoId } = await context.params;
  const parsedId = uuidParamSchema.safeParse(videoId);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  try {
    await db
      .delete(watchlist)
      .where(
        and(eq(watchlist.userId, user.id), eq(watchlist.videoId, parsedId.data))
      );

    return NextResponse.json(
      { saved: false, videoId: parsedId.data },
      { headers: rateLimitHeaders(limit) }
    );
  } catch (err) {
    console.error("[api/watchlist/[videoId] DELETE] Error:", err);
    return NextResponse.json(
      { error: "Unable to remove video from watchlist." },
      { status: 500 }
    );
  }
}
