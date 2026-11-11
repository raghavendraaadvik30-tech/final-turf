import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import {
  bookingIdSchema,
  updateBookingStatusSchema,
} from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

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

