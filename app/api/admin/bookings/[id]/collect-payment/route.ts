import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import {
  bookingIdSchema,
  collectPaymentSchema,
} from "@/server/modules/bookings/booking.schema";
import { bookingService } from "@/server/modules/bookings/booking.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = bookingIdSchema.parse((await params).id);
    const body = await req.json().catch(() => ({}));
    const input = collectPaymentSchema.parse(body);

    const updated = await bookingService.collectPayment(
      id,
      input.amount_received,
    );
    return ok("Payment collected successfully", updated);
  } catch (error) {
    return handleApiError(error);
  }
}

