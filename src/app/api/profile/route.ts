import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAuthenticatedUser } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/lib/rate-limit";
import { formatZodError, profileUpdateSchema } from "@/lib/validation";

export async function GET() {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;
  const u = authResult.user;

  return NextResponse.json({
    user: {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      bio: u.bio,
      avatarUrl: u.avatarUrl,
      createdAt: u.createdAt.toISOString(),
    },
  });
}

export async function PATCH(req: Request) {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult.response;
  const user = authResult.user;

  const limit = checkRateLimit(`profile:${getClientIdentifier(req, user.id)}`, {
    limit: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many profile updates. Please try again shortly." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  // Strictly validates ONLY `fullName` and `bio` — rejects `role` tampering
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodError(parsed.error), { status: 400 });
  }

  try {
    const [updated] = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        bio: parsed.data.bio,
      })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json(
      {
        user: {
          id: updated.id,
          fullName: updated.fullName,
          email: updated.email,
          role: updated.role,
          bio: updated.bio,
          avatarUrl: updated.avatarUrl,
          createdAt: updated.createdAt.toISOString(),
        },
      },
      { headers: rateLimitHeaders(limit) }
    );
  } catch (err) {
    console.error("[api/profile PATCH] Error:", err);
    return NextResponse.json(
      { error: "Unable to update profile." },
      { status: 500 }
    );
  }
}
