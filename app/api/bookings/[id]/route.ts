import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAuth } from "@/server/lib/guards";
import { bookingIdSchema } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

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
