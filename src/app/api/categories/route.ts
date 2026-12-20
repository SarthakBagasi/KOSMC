import { NextResponse } from "next/server";
import { listCategories } from "@/lib/queries";

export async function GET() {
  try {
    const items = await listCategories();
    return NextResponse.json({ categories: items });
  } catch (err) {
    console.error("[api/categories] Error:", err);
    return NextResponse.json(
      { error: "Unable to load categories." },
      { status: 500 }
    );
  }
}
