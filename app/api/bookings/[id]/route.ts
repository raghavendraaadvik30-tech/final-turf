import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAuth } from "@/server/lib/guards";
import { bookingIdSchema } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/bookings/{id}:
 *   get:
 *     summary: Get booking details by ID
 *     tags: [Bookings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Numeric booking ID
 *     responses:
 *       200:
 *         description: Booking fetched successfully
 *       403:
 *         description: Forbidden - Not your booking
 *       404:
 *         description: Booking not found
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId, isAdmin } = await requireAuth();
    const id = bookingIdSchema.parse((await params).id);
    const booking = await bookingService.getById(id, userId, isAdmin);
    return ok("Booking fetched successfully", booking);
  } catch (error) {
    return handleApiError(error);
  }
}
