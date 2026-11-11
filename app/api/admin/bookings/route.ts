import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { listBookingsQuerySchema } from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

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

