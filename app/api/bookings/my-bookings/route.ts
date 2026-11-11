import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAuth } from "@/server/lib/guards";
import { listBookingsQuerySchema } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

/**
 * @swagger
 * /api/bookings/my-bookings:
 *   get:
 *     summary: List authenticated customer's own bookings
 *     tags: [Bookings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10 } }
 *       - { in: query, name: booking_status, schema: { type: string, enum: [Pending, Confirmed, Cancelled, Completed] } }
 *       - { in: query, name: payment_status, schema: { type: string, enum: [Pending, Advance Paid, Paid, Rejected, Refunded] } }
 *     responses:
 *       200:
 *         description: Customer bookings fetched successfully
 *       401:
 *         description: Unauthorized
 */
export async function GET(req: NextRequest) {
  try {
    const { userId } = await requireAuth();

    const query = listBookingsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    // Forces customer view (isAdmin = false) so only customer's bookings are returned
    const result = await bookingService.list(query, userId, false);
    return ok("My bookings fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

