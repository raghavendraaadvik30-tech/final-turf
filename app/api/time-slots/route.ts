import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createTimeSlotSchema,
  listTimeSlotsQuerySchema,
} from "@/server/modules/time-slots/time-slot.schema";
import { timeSlotService } from "@/server/modules/time-slots/time-slot.service";
import { timeSlotRepository } from "@/server/modules/time-slots/time-slot.repository";
import { assertCourtOwner } from "@/server/modules/courts/court.access";

/**
 * @swagger
 * /api/time-slots:
 *   get:
 *     summary: List court time slots
 *     tags: [Time Slots]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 20 } }
 *       - { in: query, name: court_id, schema: { type: integer } }
 *       - { in: query, name: slot_date, schema: { type: string, format: date } }
 *       - { in: query, name: is_available, schema: { type: boolean } }
 *     responses:
 *       200: { description: Time slots fetched successfully }
 *   post:
 *     summary: Create manual time slot (Admin only)
 *     tags: [Time Slots]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [court_id, slot_date, start_time, end_time, amount]
 *             properties:
 *               court_id: { type: integer }
 *               slot_date: { type: string, format: date }
 *               start_time: { type: string, example: "06:00:00" }
 *               end_time: { type: string, example: "07:00:00" }
 *               amount: { type: number, example: 800 }
 *     responses:
 *       201: { description: Slot created successfully }
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth();

    const query = listTimeSlotsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await timeSlotService.list(query);
    return ok("Time slots fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();

    const body = createTimeSlotSchema.parse(await req.json());
    await assertCourtOwner(body.court_id, userId);

    const slot = await timeSlotRepository.create(body);
    return created("Time slot created successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

