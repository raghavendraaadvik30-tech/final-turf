

import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAuth } from "@/server/lib/guards";
import {
  bookingIdSchema,
  cancelBookingSchema,
} from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/bookings/{id}/cancel:
 *   patch:
 *     summary: Cancel a booking (releases slot)
 *     tags: [Bookings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               cancel_reason: { type: string, example: "Schedule conflict" }
 *     responses:
 *       200:
 *         description: Booking cancelled successfully
 *       400:
 *         description: Cannot cancel completed booking
 *       403:
 *         description: Forbidden - Not your booking
 *       404:
 *         description: Booking not found
 */
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId, isAdmin } = await requireAuth();
    const id = bookingIdSchema.parse((await params).id);
    const body = cancelBookingSchema.parse(await req.json().catch(() => ({})));

    const booking = await bookingService.cancel(id, body.cancel_reason, userId, isAdmin);
    return ok("Booking cancelled successfully", booking);
  } catch (error) {
    return handleApiError(error);
  }
}
