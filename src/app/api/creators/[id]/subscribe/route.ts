import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { subscriptions, users } from "@/db/schema";
import { getCurrentDbUser } from "@/lib/auth";
import { uuidParamSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid creator ID." }, { status: 400 });
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    return NextResponse.json(
      { error: "Please sign in to subscribe to creators." },
      { status: 401 }
    );
  }

  if (currentUser.id === parsedId.data) {
    return NextResponse.json(
      { error: "You cannot subscribe to your own channel." },
      { status: 400 }
    );
  }

  try {
    const [creator] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, parsedId.data))
      .limit(1);

    if (!creator) {
      return NextResponse.json({ error: "Creator not found." }, { status: 404 });
    }

    const existing = await db
      .select({ subscriberId: subscriptions.subscriberId })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.creatorId, creator.id),
          eq(subscriptions.subscriberId, currentUser.id)
        )
      )
      .limit(1);

    let subscribed: boolean;
    if (existing.length > 0) {
      await db
        .delete(subscriptions)
        .where(
          and(
            eq(subscriptions.creatorId, creator.id),
            eq(subscriptions.subscriberId, currentUser.id)
          )
        );
      subscribed = false;
    } else {
      await db
        .insert(subscriptions)
        .values({ subscriberId: currentUser.id, creatorId: creator.id })
        .onConflictDoNothing();
      subscribed = true;
    }

    const [subsRes] = await db
      .select({ value: count() })
      .from(subscriptions)
      .where(eq(subscriptions.creatorId, creator.id));

    return NextResponse.json({
      subscribed,
      subscribersCount: Number(subsRes?.value ?? 0),
    });
  } catch (err) {
    console.error("[api/creators/[id]/subscribe POST] Error:", err);
    return NextResponse.json(
      { error: "Unable to update subscription." },
      { status: 500 }
    );
  }
}
