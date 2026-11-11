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
 *     summary: List turf sports mappings
 *     tags: [Turf Sports]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10 } }
 *       - { in: query, name: turf_id, schema: { type: integer } }
 *       - { in: query, name: sport_id, schema: { type: integer } }
 *     responses:
 *       200: { description: Turf sports fetched successfully }
 *   post:
 *     summary: Map a sport to a turf (Admin only)
 *     tags: [Turf Sports]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [turf_id, sport_id]
 *             properties:
 *               turf_id: { type: integer, example: 1 }
 *               sport_id: { type: integer, example: 2 }
 *     responses:
 *       201: { description: Turf sport mapping created successfully }
 *       403: { description: Admin access required }
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth();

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
    await requireAdmin();

    const body = createTurfSportSchema.parse(await req.json());

    const turfSport = await turfSportService.create(body);
    return created("Turf sport created successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}
