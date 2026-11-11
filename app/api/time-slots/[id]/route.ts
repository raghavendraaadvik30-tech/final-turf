import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  patchTimeSlotSchema,
  timeSlotIdSchema,
} from "@/server/modules/time-slots/time-slot.schema";
import { timeSlotService } from "@/server/modules/time-slots/time-slot.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/time-slots/{id}:
 *   get:
 *     summary: Get time slot by ID
 *     tags: [Time Slots]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Time slot fetched successfully }
 *       404: { description: Time slot not found }
 *   patch:
 *     summary: Partially update time slot (price, availability, block) (Admin only)
 *     tags: [Time Slots]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount: { type: number, example: 850 }
 *               is_available: { type: boolean, example: false }
 *               blocked_reason: { type: string, example: "Rain delay" }
 *     responses:
 *       200: { description: Time slot updated successfully }
 *       403: { description: Admin access required }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = timeSlotIdSchema.parse((await params).id);
    const slot = await timeSlotService.getById(id);
    return ok("Time slot fetched successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = timeSlotIdSchema.parse((await params).id);
    const body = patchTimeSlotSchema.parse(await req.json());
    const slot = await timeSlotService.patch(id, body, userId);
    return ok("Time slot updated successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

