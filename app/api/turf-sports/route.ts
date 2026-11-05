import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createTurfSportSchema,
  listTurfSportsQuerySchema,
} from "@/server/modules/turf-sports/turf-sport.schema";
import { turfSportService } from "@/server/modules/turf-sports/turf-sport.service";

/**
 * @swagger
 * /api/turf-sports:
 *   get:
 *     summary: List sports offered by turfs (logged-in users)
 *     tags: [Turf Sports]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: turf_id, schema: { type: string, format: uuid } }
 *       - { in: query, name: sport_id, schema: { type: integer } }
 *       - { in: query, name: is_available, schema: { type: boolean } }
 *       - { in: query, name: search, schema: { type: string }, description: Search by sport name }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [turf_sport_id, sport_name, created_at], default: sport_name }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: asc }
 *     responses:
 *       200: { description: Turf sports fetched successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *   post:
 *     summary: Add a sport to a turf (Admin and turf owner only)
 *     tags: [Turf Sports]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [turf_id, sport_id]
 *             properties:
 *               turf_id: { type: string, format: uuid }
 *               sport_id: { type: integer, example: 1 }
 *               is_available: { type: boolean, default: true }
 *     responses:
 *       201: { description: Turf sport created successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf or sport not found }
 *       409: { description: Sport is already added to this turf }
 */
export async function GET(req: NextRequest) {
  try {
    // Any logged-in user can view turf sports (customers need them while booking)
    await requireAuth();

    // Read the URL query and validate it (defaults applied)
    const query = listTurfSportsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await turfSportService.list(query);
    return ok("Turf sports fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only admins can add sports to a turf. userId here is the Clerk id.
    const { userId } = await requireAdmin();

    const body = createTurfSportSchema.parse(await req.json());

    const turfSport = await turfSportService.create(body, userId);
    return created("Turf sport created successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}

