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
    let clerkId: string | undefined;
    try {
      const authResult = await requireAuth();
      clerkId = authResult.userId;
    } catch {
      // allow guest checkout with name and phone number
    }

    const body = createBookingSchema.parse(await req.json());
    const booking = await bookingService.create(body, clerkId);

    return created("Slot booked successfully", booking);
  } catch (error) {
    return handleApiError(error);
  }
}

