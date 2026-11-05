import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  operatingHourIdSchema,
  patchOperatingHourSchema,
  updateOperatingHourSchema,
} from "@/server/modules/operating-hours/operating-hour.schema";
import { operatingHourService } from "@/server/modules/operating-hours/operating-hour.service";

// In Next.js 15/16, route params come as a Promise, so we await them
type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/operating-hours/{id}:
 *   get:
 *     summary: Get operating hours by ID (logged-in users)
 *     tags: [Operating Hours]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Operating hours fetched successfully }
 *       400: { description: Invalid operating hours id }
 *       404: { description: Operating hours not found }
 *   put:
 *     summary: Replace operating hours (Admin and turf owner only)
 *     tags: [Operating Hours]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [day_of_week, opening_time, closing_time]
 *             properties:
 *               day_of_week: { type: integer, minimum: 0, maximum: 6 }
 *               opening_time: { type: string, example: "06:00" }
 *               closing_time: { type: string, example: "23:00" }
 *               is_open: { type: boolean, default: true }
 *     responses:
 *       200: { description: Operating hours updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Operating hours not found }
 *       409: { description: Operating hours already exist for this day }
 *   patch:
 *     summary: Partially update operating hours (Admin and turf owner only)
 *     tags: [Operating Hours]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               day_of_week: { type: integer, minimum: 0, maximum: 6 }
 *               opening_time: { type: string, example: "07:00" }
 *               closing_time: { type: string, example: "22:00" }
 *               is_open: { type: boolean, example: false }
 *     responses:
 *       200: { description: Operating hours updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Operating hours not found }
 *       409: { description: Operating hours already exist for this day }
 *   delete:
 *     summary: Delete operating hours (Admin and turf owner only)
 *     tags: [Operating Hours]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Operating hours deleted successfully }
 *       403: { description: You do not own this turf }
 *       404: { description: Operating hours not found }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = operatingHourIdSchema.parse((await params).id); // "abc" -> 400 error
    const hours = await operatingHourService.getById(id); // 404 if missing
    return ok("Operating hours fetched successfully", hours);
  } catch (error) {
    return handleApiError(error);
  }
}

// PUT = full replace. day_of_week, opening_time and closing_time are required.
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = operatingHourIdSchema.parse((await params).id);
    const body = updateOperatingHourSchema.parse(await req.json());
    const hours = await operatingHourService.update(id, body, userId); // owner check inside
    return ok("Operating hours updated successfully", hours);
  } catch (error) {
    return handleApiError(error);
  }
}

// PATCH = partial update. Only the sent fields are validated and changed.
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = operatingHourIdSchema.parse((await params).id);
    const body = patchOperatingHourSchema.parse(await req.json());
    const hours = await operatingHourService.patch(id, body, userId); // owner check inside
    return ok("Operating hours updated successfully", hours);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = operatingHourIdSchema.parse((await params).id);
    await operatingHourService.remove(id, userId); // owner check inside
    return ok("Operating hours deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

