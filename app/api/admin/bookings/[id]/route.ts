import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { bookingIdSchema } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/admin/bookings/{id}:
 *   get:
 *     summary: Get complete booking details for admin
 *     tags: [Admin - Bookings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Booking fetched successfully
 *       403:
 *         description: Forbidden - Admin access required
 *       404:
 *         description: Booking not found
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = bookingIdSchema.parse((await params).id);
    const booking = await bookingService.getById(id, userId, true);
    return ok("Booking fetched successfully", booking);
  } catch (error) {
    return handleApiError(error);
  }
}

