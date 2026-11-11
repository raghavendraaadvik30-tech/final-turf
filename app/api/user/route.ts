import { requireAuth } from "@/server/lib/guards";
import { NextResponse } from "next/server";

/**
 * @swagger
 * /api/user:
 *   get:
 *     summary: Get currently authenticated user ID
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200: { description: Authenticated user ID }
 *       401: { description: Unauthorized }
 */
export async function GET() {
  try {
    const { userId } = await requireAuth();
    return NextResponse.json({ userId });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
