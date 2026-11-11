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
 *     summary: List turf courts
 *     tags: [Courts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10 } }
 *       - { in: query, name: sport_id, schema: { type: integer } }
 *       - { in: query, name: court_type, schema: { type: string, enum: [court1, court2, combined] } }
 *       - { in: query, name: is_available, schema: { type: boolean } }
 *     responses:
 *       200:
 *         description: Courts fetched successfully
 *       401:
 *         description: Unauthorized
 *   post:
 *     summary: Create new turf court (Admin only)
 *     tags: [Courts]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sport_id, court_type, amount]
 *             properties:
 *               sport_id: { type: integer, example: 2 }
 *               court_type: { type: string, enum: [court1, court2, combined], example: "combined" }
 *               amount: { type: number, example: 800 }
 *               is_available: { type: boolean, default: true }
 *     responses:
 *       201:
 *         description: Court created successfully
 *       400:
 *         description: Validation failed
 *       403:
 *         description: Forbidden - Admin access required
 *       409:
 *         description: Court with sport and court_type already exists
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth();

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
    await requireAdmin();

    const body = createCourtSchema.parse(await req.json());

    const court = await courtService.create(body);
    return created("Court created successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}
