import { NextResponse } from "next/server";
import { getApiDocs } from "@/server/lib/swagger";

/**
 * @swagger
 * /api/docs:
 *   get:
 *     summary: Get OpenAPI 3.0 JSON specification
 *     tags: [Documentation]
 *     responses:
 *       200:
 *         description: OpenAPI 3.0 specification JSON
 */
export async function GET() {
  try {
    const spec = getApiDocs();
    return NextResponse.json(spec);
  } catch (error) {
    console.error("Failed to generate Swagger docs:", error);
    return NextResponse.json(
      { error: "Failed to generate API documentation" },
      { status: 500 }
    );
  }
}

