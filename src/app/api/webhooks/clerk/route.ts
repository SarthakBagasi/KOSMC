import { Webhook } from "svix";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { parseClerkMetadataRole } from "@/lib/access";
import { syncClerkUserToDb } from "@/lib/auth";

interface ClerkWebhookUserData {
  id: string;
  email_addresses?: Array<{ id: string; email_address: string }>;
  primary_email_address_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  image_url?: string | null;
  public_metadata?: Record<string, unknown>;
}

interface ClerkWebhookEvent {
  type: string;
  data: ClerkWebhookUserData;
}

export async function POST(req: Request) {
  const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
  if (!webhookSecret || webhookSecret.includes("replace_me")) {
    return NextResponse.json(
      { error: "Webhook secret is not configured." },
      { status: 500 }
    );
  }

  const headerPayload = await headers();
  const svixId = headerPayload.get("svix-id");
  const svixTimestamp = headerPayload.get("svix-timestamp");
  const svixSignature = headerPayload.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json(
      { error: "Missing Svix signature headers." },
      { status: 400 }
    );
  }

  const payload = await req.text();
  const wh = new Webhook(webhookSecret);

  let event: ClerkWebhookEvent;
  try {
    event = wh.verify(payload, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as ClerkWebhookEvent;
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 }
    );
  }

  try {
    const data = event.data;

    if (event.type === "user.created" || event.type === "user.updated") {
      const primaryEmail =
        data.email_addresses?.find(
          (e) => e.id === data.primary_email_address_id
        )?.email_address ??
        data.email_addresses?.[0]?.email_address ??
        `${data.id}@clerk.local`;

      const fullName =
        [data.first_name, data.last_name].filter(Boolean).join(" ").trim() ||
        data.username ||
        "KOSMC Member";

      const roleFromMetadata = parseClerkMetadataRole(data.public_metadata);

      // On user.created, only insert if a role was already assigned in Clerk metadata;
      // otherwise /onboarding will assign the role once and create the DB record.
      if (roleFromMetadata) {
        await syncClerkUserToDb({
          clerkId: data.id,
          email: primaryEmail,
          fullName,
          avatarUrl: data.image_url ?? null,
          role: roleFromMetadata,
        });
      } else if (event.type === "user.updated") {
        // Safely update profile fields if the user already exists (never touch role)
        await db
          .update(users)
          .set({
            email: primaryEmail,
            avatarUrl: data.image_url ?? null,
          })
          .where(eq(users.clerkId, data.id));
      }
    }

    if (event.type === "user.deleted" && data.id) {
      await db.delete(users).where(eq(users.clerkId, data.id));
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[webhook/clerk] Processing error:", err);
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
