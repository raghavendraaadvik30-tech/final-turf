import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createTurfSchema,
  listTurfsQuerySchema,
} from "@/server/modules/turfs/turf.schema";
import { turfService } from "@/server/modules/turfs/turf.service";

/**
 * @swagger
 * /api/turfs:
 *   get:
 *     summary: List turfs (logged-in users)
 *     tags: [Turfs]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: search, schema: { type: string }, description: Search by location, email, or contact number }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [location, email, contact_number, created_at, updated_at], default: created_at }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: desc }
 *     responses:
 *       200: { description: Turfs fetched successfully }
 *       401: { description: Unauthorized }
 *   post:
 *     summary: Create turf (Admin only)
 *     tags: [Turfs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, contact_number, location]
 *             properties:
 *               email: { type: string, example: arena@example.com }
 *               contact_number: { type: string, example: "9876543210" }
 *               location: { type: string, example: Chitradurga }
 *     responses:
 *       201: { description: Turf created successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *       403: { description: Forbidden }
 *       404: { description: Admin user not found in users table }
 */
export async function GET(req: NextRequest) {
  try {
    // Any logged-in user can view turfs (customers need this to book)
    await requireAuth();

    // Read ?page=&limit=&search=... from the URL and validate (defaults applied)
    const query = listTurfsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await turfService.list(query);
    return ok("Turfs fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only admins can create turfs. userId here is the Clerk id.
    const { userId } = await requireAdmin();

    // Validate body. All text fields are trimmed by the schema.
    const body = createTurfSchema.parse(await req.json());

    const turf = await turfService.create(body, userId);
    return created("Turf created successfully", turf);
  } catch (error) {
    return handleApiError(error);
  }
}
