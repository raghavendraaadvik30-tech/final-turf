import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAuth } from "@/server/lib/guards";
import {
  createBookingSchema,
  listBookingsQuerySchema,
} from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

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
