import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import {
  bookingIdSchema,
  updateBookingStatusSchema,
} from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/admin/bookings/{id}/status:
 *   patch:
 *     summary: Update booking status (Confirmed, Cancelled, Completed, Pending)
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
 *             required: [booking_status]
 *             properties:
 *               booking_status:
 *                 type: string
 *                 enum: [Pending, Confirmed, Cancelled, Completed]
 *                 example: Completed
 *     responses:
 *       200:
 *         description: Booking status updated successfully
 *       403:
 *         description: Forbidden - Admin access required
 *       404:
 *         description: Booking not found
 */
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = bookingIdSchema.parse((await params).id);
    const body = updateBookingStatusSchema.parse(await req.json());

    const booking = await bookingService.updateStatus(id, body.booking_status);
    return ok("Booking status updated successfully", booking);
  } catch (error) {
    return handleApiError(error);
  }
}

