import { auth, currentUser, clerkClient } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users, type User } from "@/db/schema";
import type { UserRole } from "@/types";
import { canCreateVideo, parseClerkMetadataRole } from "./access";

export class AuthError extends Error {
  status: 401 | 403;
  constructor(status: 401 | 403, message: string) {
    super(message);
    this.status = status;
  }
}

export function isClerkConfigured(): boolean {
  const pk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const sk = process.env.CLERK_SECRET_KEY;
  return Boolean(
    pk &&
      sk &&
      !pk.includes("replace_me") &&
      !sk.includes("replace_me")
  );
}

/**
 * Looks up the authoritative user row in Neon PostgreSQL for the current Clerk session.
 * If the webhook hasn't arrived yet (e.g., local dev), safely syncs from Clerk once.
 * Note: Never overwrites an existing DB role.
 */
export async function getCurrentDbUser(): Promise<User | null> {
  if (!isClerkConfigured()) return null;

  let userId: string | null = null;
  try {
    const session = await auth();
    userId = session.userId;
  } catch {
    return null;
  }

  if (!userId) return null;

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, userId))
    .limit(1);

  if (existing) return existing;

  // Fallback sync for local dev before webhook delivery
  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const metadataRole = parseClerkMetadataRole(clerkUser.publicMetadata);
  if (!metadataRole) {
    // User has not completed role selection on /onboarding yet
    return null;
  }

  return syncClerkUserToDb({
    clerkId: clerkUser.id,
    email:
      clerkUser.emailAddresses?.[0]?.emailAddress ||
      `${clerkUser.id}@clerk.local`,
    fullName:
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
      clerkUser.username ||
      "KOSMC Member",
    avatarUrl: clerkUser.imageUrl || null,
    role: metadataRole,
  });
}

/**
 * Idempotent upsert used by Clerk webhook and first-request fallback sync.
 * Critically, on conflict it NEVER overwrites an existing `role`.
 */
export async function syncClerkUserToDb(params: {
  clerkId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: UserRole;
}): Promise<User> {
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, params.clerkId))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(users)
      .set({
        email: params.email || existing.email,
        fullName: existing.fullName || params.fullName,
        avatarUrl: params.avatarUrl ?? existing.avatarUrl,
      })
      .where(eq(users.id, existing.id))
      .returning();
    return updated;
  }

  const [inserted] = await db
    .insert(users)
    .values({
      clerkId: params.clerkId,
      email: params.email,
      fullName: params.fullName,
      avatarUrl: params.avatarUrl,
      role: params.role,
      bio: "",
    })
    .onConflictDoNothing({ target: users.clerkId })
    .returning();

  if (inserted) return inserted;

  const [resolved] = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, params.clerkId))
    .limit(1);

  if (!resolved) {
    throw new Error("Unable to sync user record.");
  }
  return resolved;
}

/**
 * Sets Clerk `publicMetadata.role` once (when unassigned).
 */
export async function setClerkRoleOnce(clerkId: string, role: UserRole): Promise<void> {
  const client = await clerkClient();
  const user = await client.users.getUser(clerkId);
  const existing = parseClerkMetadataRole(user.publicMetadata);
  if (existing) {
    throw new AuthError(403, "Role has already been assigned and cannot be changed.");
  }
  await client.users.updateUserMetadata(clerkId, {
    publicMetadata: {
      ...(user.publicMetadata ?? {}),
      role,
    },
  });
}

export async function requireAuthenticatedUser(): Promise<
  { ok: true; user: User } | { ok: false; response: NextResponse }
> {
  if (!isClerkConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication service is not configured." },
        { status: 503 }
      ),
    };
  }

  const { userId } = await auth();
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  const dbUser = await getCurrentDbUser();
  if (!dbUser) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Complete onboarding to select your account role." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: dbUser };
}

export async function requireCreatorUser(): Promise<
  { ok: true; user: User } | { ok: false; response: NextResponse }
> {
  const authResult = await requireAuthenticatedUser();
  if (!authResult.ok) return authResult;

  const access = canCreateVideo({
    id: authResult.user.id,
    role: authResult.user.role,
  });

  if (!access.allowed) {
    return {
      ok: false,
      response: NextResponse.json({ error: access.reason }, { status: access.status }),
    };
  }

  return authResult;
}
