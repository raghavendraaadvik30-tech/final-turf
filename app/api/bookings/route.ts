import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAuth } from "@/server/lib/guards";
import {
  createBookingSchema,
  listBookingsQuerySchema,
} from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

/**
 * @swagger
 * /api/bookings:
 *   get:
 *     summary: List customer bookings (or all if admin)
 *     tags: [Bookings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: booking_status, schema: { type: string, enum: [Pending, Confirmed, Cancelled, Completed] } }
 *       - { in: query, name: payment_status, schema: { type: string, enum: [Pending, Advance Paid, Paid, Rejected, Refunded] } }
 *       - { in: query, name: booking_date, schema: { type: string, format: date }, description: YYYY-MM-DD }
 *       - { in: query, name: search, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Bookings fetched successfully
 *       401:
 *         description: Unauthorized
 *   post:
 *     summary: Create new booking (Advance 25%, Full 100%, or Pay at Turf)
 *     tags: [Bookings]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [slot_id, user_name, phone_number, payment_type]
 *             properties:
 *               slot_id: { type: integer, example: 204 }
 *               user_name: { type: string, example: "John Doe" }
 *               phone_number: { type: string, example: "9876543210" }
 *               payment_type: { type: string, enum: [advance, full, pay_at_turf], example: "advance" }
 *               utr_number: { type: string, pattern: '^[0-9]{12}$', example: "123456789012", description: "Required for advance and full UPI payments" }
 *     responses:
 *       201:
 *         description: Booking submitted successfully
 *       400:
 *         description: Validation failed (e.g. invalid UTR or missing slot)
 *       409:
 *         description: Slot already booked or duplicate UTR number
 */
export async function GET(req: NextRequest) {
  try {
    const { userId, isAdmin } = await requireAuth();

    const query = listBookingsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await bookingService.list(query, userId, isAdmin);
    return ok("Bookings fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Authenticate customer via Clerk
    const { userId } = await requireAuth();

    const body = createBookingSchema.parse(await req.json());
    const booking = await bookingService.create(body, userId);

    return created("Booking submitted successfully. Pending UTR verification by admin.", booking);
  } catch (error) {
    return handleApiError(error);
  }
}
