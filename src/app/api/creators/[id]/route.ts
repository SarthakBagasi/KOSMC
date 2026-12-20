import { NextResponse } from "next/server";
import { getCurrentDbUser } from "@/lib/auth";
import { getPublicCreatorProfile } from "@/lib/queries";
import { uuidParamSchema } from "@/lib/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid creator ID." }, { status: 400 });
  }

  try {
    const currentUser = await getCurrentDbUser();
    const profile = await getPublicCreatorProfile(
      parsedId.data,
      Boolean(currentUser)
    );
    if (!profile) {
      return NextResponse.json({ error: "Creator not found." }, { status: 404 });
    }
    return NextResponse.json(profile);
  } catch (err) {
    console.error("[api/creators/[id] GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load creator profile." },
      { status: 500 }
    );
  }
}
