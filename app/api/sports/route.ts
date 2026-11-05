import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createSportSchema,
  listSportsQuerySchema,
} from "@/server/modules/sports/sport.schema";
import { sportService } from "@/server/modules/sports/sport.service";

/**
 * @swagger
 * /api/sports:
 *   get:
 *     summary: List sports (logged-in users)
 *     tags: [Sports]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: search, schema: { type: string }, description: Search by sport name }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [sport_id, sport_name, created_at], default: sport_name }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: asc }
 *     responses:
 *       200: { description: Sports fetched successfully }
 *       401: { description: Unauthorized }
 *   post:
 *     summary: Create sport (Admin only)
 *     tags: [Sports]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sport_name]
 *             properties:
 *               sport_name: { type: string, example: Badminton }
 *     responses:
 *       201: { description: Sport created successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *       403: { description: Forbidden }
 *       409: { description: Sport name already exists }
 */
export async function GET(req: NextRequest) {
  try {
    // Any logged-in user can view sports (customers need this while booking)
    await requireAuth();

    // Read ?page=&limit=&search=... from the URL and validate (defaults applied)
    const query = listSportsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await sportService.list(query);
    return ok("Sports fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only admins can add sports
    await requireAdmin();

    // Validate body. sport_name is trimmed automatically by the schema.
    const body = createSportSchema.parse(await req.json());

    const sport = await sportService.create(body);
    return created("Sport created successfully", sport);
  } catch (error) {
    return handleApiError(error);
  }
}

