import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import {
  bookingIdSchema,
  collectPaymentSchema,
} from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/admin/bookings/{id}/collect-payment:
 *   patch:
 *     summary: Collect balance payment at venue (Pay at Turf or Advance remaining)
 *     tags: [Admin - Bookings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount_received]
 *             properties:
 *               amount_received: { type: number, example: 600 }
 *     responses:
 *       200:
 *         description: Payment collected and booking updated to Paid
 *       400:
 *         description: Invalid amount or booking cancelled
 *       403:
 *         description: Forbidden - Admin access required
 *       404:
 *         description: Booking not found
 */
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = bookingIdSchema.parse((await params).id);
    const body = await req.json().catch(() => ({}));
    const input = collectPaymentSchema.parse(body);

    const updated = await bookingService.collectPayment(
      id,
      input.amount_received,
    );
    return ok("Payment collected successfully", updated);
  } catch (error) {
    return handleApiError(error);
  }
}

