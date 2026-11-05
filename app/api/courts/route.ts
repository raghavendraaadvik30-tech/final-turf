import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createCourtSchema,
  listCourtsQuerySchema,
} from "@/server/modules/courts/court.schema";
import { courtService } from "@/server/modules/courts/court.service";

/**
 * @swagger
 * /api/courts:
 *   get:
 *     summary: List courts (logged-in users)
 *     tags: [Courts]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: turf_id, schema: { type: string, format: uuid } }
 *       - { in: query, name: sport_id, schema: { type: integer } }
 *       - { in: query, name: court_type, schema: { type: string, enum: [single, double, both] } }
 *       - { in: query, name: is_available, schema: { type: boolean } }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [court_id, sport_name, court_type, amount, created_at, updated_at], default: created_at }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: desc }
 *     responses:
 *       200: { description: Courts fetched successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *   post:
 *     summary: Create court (Admin and turf owner only)
 *     tags: [Courts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [turf_id, sport_id, court_type, amount]
 *             properties:
 *               turf_id: { type: string, format: uuid }
 *               sport_id: { type: integer, example: 1 }
 *               court_type: { type: string, enum: [single, double, both], example: single }
 *               amount: { type: number, example: 200 }
 *               is_available: { type: boolean, default: true }
 *     responses:
 *       201: { description: Court created successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf or sport not found }
 *       409: { description: Court already exists for this turf, sport and type }
 */
export async function GET(req: NextRequest) {
  try {
    // Any logged-in user can view courts (customers need prices while booking)
    await requireAuth();

    // Read the URL query and validate it (defaults applied)
    const query = listCourtsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await courtService.list(query);
    return ok("Courts fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only admins can create courts. userId here is the Clerk id.
    const { userId } = await requireAdmin();

    const body = createCourtSchema.parse(await req.json());

    const court = await courtService.create(body, userId);
    return created("Court created successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

