import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { bookingIdSchema } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/admin/bookings/{id}/accept:
 *   patch:
 *     summary: Accept and verify a pending customer booking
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
 *         description: Booking confirmed and payment status updated to Paid or Advance Paid
 *       403:
 *         description: Forbidden - Admin access required
 *       404:
 *         description: Booking not found
 */
export async function PATCH(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = bookingIdSchema.parse((await params).id);
    const updated = await bookingService.accept(id);
    return ok("Booking accepted successfully", updated);
  } catch (error) {
    return handleApiError(error);
  }
}

