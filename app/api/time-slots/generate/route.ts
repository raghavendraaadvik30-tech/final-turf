import { NextRequest } from "next/server";
import { created, handleApiError } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { generateSlotsSchema } from "@/server/modules/time-slots/time-slot.schema";
import { timeSlotService } from "@/server/modules/time-slots/time-slot.service";

/**
 * @swagger
 * /api/time-slots/generate:
 *   post:
 *     summary: Batch generate 1-hour time slots for a court and date range (Admin only)
 *     tags: [Time Slots]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [court_id, start_date, end_date]
 *             properties:
 *               court_id: { type: integer, example: 1 }
 *               start_date: { type: string, format: date, example: "2026-11-15" }
 *               end_date: { type: string, format: date, example: "2026-11-22" }
 *               start_hour: { type: integer, default: 6, example: 6 }
 *               end_hour: { type: integer, default: 22, example: 22 }
 *     responses:
 *       201: { description: Slots generated successfully }
 *       403: { description: Admin access required }
 */
export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();

    const body = generateSlotsSchema.parse(await req.json());
    const result = await timeSlotService.generate(body, userId);

    return created(`Generated ${result.generated} time slots successfully`, result);
  } catch (error) {
    return handleApiError(error);
  }
}

