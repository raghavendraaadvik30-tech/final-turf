import { requireAuth } from "@/server/lib/guards";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const { userId } = await requireAuth();
    return NextResponse.json({ userId });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
