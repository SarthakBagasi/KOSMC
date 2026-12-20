import { NextResponse } from "next/server";
import { requireCreatorUser } from "@/lib/auth";
import { listCreatorVideos } from "@/lib/queries";

export async function GET() {
  const authResult = await requireCreatorUser();
  if (!authResult.ok) return authResult.response;

  try {
    const data = await listCreatorVideos(authResult.user.id);
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/creator/videos GET] Error:", err);
    return NextResponse.json(
      { error: "Unable to load creator studio catalog." },
      { status: 500 }
    );
  }
}
