import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  canAssignInitialRole,
  getRoleHomePath,
  parseClerkMetadataRole,
} from "@/lib/access";
import { isClerkConfigured, setClerkRoleOnce, syncClerkUserToDb } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
} from "@/lib/rate-limit";
import { formatZodError, onboardingSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (!isClerkConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured." },
      { status: 503 }
    );
  }

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const limit = checkRateLimit(`onboarding:${getClientIdentifier(req, userId)}`, {
    limit: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many onboarding attempts. Please try again shortly." },
      { status: 429, headers: rateLimitHeaders(limit) }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(formatZodError(parsed.error), { status: 400 });
  }

  try {
    // Authoritative check in DB first — role can NEVER be overwritten once assigned
    const [existingDbUser] = await db
      .select()
      .from(users)
      .where(eq(users.clerkId, userId))
      .limit(1);

    if (existingDbUser && !canAssignInitialRole(existingDbUser.role)) {
      return NextResponse.json(
        {
          error: "Role is already locked for this account and cannot be changed.",
          role: existingDbUser.role,
          redirectTo: getRoleHomePath(existingDbUser.role),
        },
        { status: 403 }
      );
    }

    const clerkUser = await currentUser();
    if (!clerkUser) {
      return NextResponse.json(
        { error: "Unable to resolve authenticated user profile." },
        { status: 401 }
      );
    }

    const existingClerkRole = parseClerkMetadataRole(clerkUser.publicMetadata);
    if (existingClerkRole) {
      // Metadata already locked; sync to DB if missing and reject role change attempts
      const synced = await syncClerkUserToDb({
        clerkId: clerkUser.id,
        email:
          clerkUser.emailAddresses?.[0]?.emailAddress ||
          `${clerkUser.id}@clerk.local`,
        fullName:
          parsed.data.fullName ||
          [clerkUser.firstName, clerkUser.lastName]
            .filter(Boolean)
            .join(" ")
            .trim() ||
          "KOSMC Member",
        avatarUrl: clerkUser.imageUrl || null,
        role: existingClerkRole,
      });

      if (existingClerkRole !== parsed.data.role) {
        return NextResponse.json(
          {
            error: "Role is already locked for this account.",
            role: synced.role,
            redirectTo: getRoleHomePath(synced.role),
          },
          { status: 403 }
        );
      }

      return NextResponse.json({
        user: synced,
        redirectTo: getRoleHomePath(synced.role),
      });
    }

    // Assign role in Clerk publicMetadata ONCE
    await setClerkRoleOnce(userId, parsed.data.role);

    // Mirror user record into Neon PostgreSQL
    const dbUser = await syncClerkUserToDb({
      clerkId: clerkUser.id,
      email:
        clerkUser.emailAddresses?.[0]?.emailAddress ||
        `${clerkUser.id}@clerk.local`,
      fullName:
        parsed.data.fullName ||
        [clerkUser.firstName, clerkUser.lastName]
          .filter(Boolean)
          .join(" ")
          .trim() ||
        clerkUser.username ||
        "KOSMC Member",
      avatarUrl: clerkUser.imageUrl || null,
      role: parsed.data.role,
    });

    return NextResponse.json(
      {
        user: {
          id: dbUser.id,
          fullName: dbUser.fullName,
          role: dbUser.role,
        },
        redirectTo: getRoleHomePath(dbUser.role),
      },
      { status: 201, headers: rateLimitHeaders(limit) }
    );
  } catch (err) {
    console.error("[api/onboarding] Error:", err);
    return NextResponse.json(
      { error: "Unable to complete onboarding right now." },
      { status: 500 }
    );
  }
}
