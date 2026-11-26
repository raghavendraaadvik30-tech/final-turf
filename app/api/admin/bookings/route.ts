import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { listBookingsQuerySchema } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

const deleteManyBookingsSchema = z.object({
  booking_ids: z
    .array(z.coerce.number().int().positive())
    .min(1, "Please provide at least one valid booking_id to delete"),
});

/**
 * @swagger
 * /api/admin/bookings:
 *   get:
 *     summary: List all bookings for admin with aggregate statistics
 *     tags: [Admin - Bookings]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 20 } }
 *       - { in: query, name: booking_status, schema: { type: string, enum: [Pending, Confirmed, Cancelled, Completed] } }
 *       - { in: query, name: payment_status, schema: { type: string, enum: [Pending, Advance Paid, Paid, Rejected, Refunded] } }
 *       - { in: query, name: booking_date, schema: { type: string, format: date } }
 *       - { in: query, name: search, schema: { type: string }, description: "Customer name, phone, UTR, or booking ID" }
 *     responses:
 *       200:
 *         description: Admin bookings and stats returned successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
export async function GET(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();

    const query = listBookingsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await bookingService.list(query, userId, true);
    return ok("Admin bookings fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * @swagger
 * /api/admin/bookings:
 *   delete:
 *     summary: Batch delete bookings by IDs (Admin only)
 *     tags: [Admin - Bookings]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [booking_ids]
 *             properties:
 *               booking_ids:
 *                 type: array
 *                 items: { type: integer }
 *     responses:
 *       200: { description: Bookings deleted successfully }
 *       400: { description: Invalid booking IDs }
 *       403: { description: Admin access required }
 */
export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin();

    const body = deleteManyBookingsSchema.parse(await req.json());
    const result = await bookingService.deleteMany(body.booking_ids);
    return ok(`Successfully deleted ${result.deleted_count} booking(s)`, result);
  } catch (error) {
    return handleApiError(error);
  }
}

