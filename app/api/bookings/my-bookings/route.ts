import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAuth } from "@/server/lib/guards";
import { listBookingsQuerySchema } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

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

