import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createOperatingHourSchema,
  listOperatingHoursQuerySchema,
} from "@/server/modules/operating-hours/operating-hour.schema";
import { operatingHourService } from "@/server/modules/operating-hours/operating-hour.service";

/**
 * @swagger
 * /api/operating-hours:
 *   get:
 *     summary: List operating hours (logged-in users)
 *     tags: [Operating Hours]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: turf_id, schema: { type: string, format: uuid } }
 *       - { in: query, name: day_of_week, schema: { type: integer, minimum: 0, maximum: 6 }, description: 0 = Sunday ... 6 = Saturday }
 *       - { in: query, name: is_open, schema: { type: boolean } }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [operating_hours_id, day_of_week, opening_time, closing_time, created_at, updated_at], default: day_of_week }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: asc }
 *     responses:
 *       200: { description: Operating hours fetched successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *   post:
 *     summary: Create operating hours for a day (Admin and turf owner only)
 *     tags: [Operating Hours]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [turf_id, day_of_week, opening_time, closing_time]
 *             properties:
 *               turf_id: { type: string, format: uuid }
 *               day_of_week: { type: integer, minimum: 0, maximum: 6, example: 1 }
 *               opening_time: { type: string, example: "06:00" }
 *               closing_time: { type: string, example: "23:00" }
 *               is_open: { type: boolean, default: true }
 *     responses:
 *       201: { description: Operating hours created successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf not found }
 *       409: { description: Operating hours already exist for this day }
 */
export async function GET(req: NextRequest) {
  try {
    // Any logged-in user can view operating hours (customers need them while booking)
    await requireAuth();

    // Read the URL query and validate it (defaults applied)
    const query = listOperatingHoursQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await operatingHourService.list(query);
    return ok("Operating hours fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only admins can create operating hours. userId here is the Clerk id.
    const { userId } = await requireAdmin();

    const body = createOperatingHourSchema.parse(await req.json());

    const hours = await operatingHourService.create(body, userId);
    return created("Operating hours created successfully", hours);
  } catch (error) {
    return handleApiError(error);
  }
}

