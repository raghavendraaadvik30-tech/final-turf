import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createTimeSlotSchema,
  listTimeSlotsQuerySchema,
} from "@/server/modules/time-slots/time-slot.schema";
import { timeSlotService } from "@/server/modules/time-slots/time-slot.service";
import { timeSlotRepository } from "@/server/modules/time-slots/time-slot.repository";
import { assertCourtOwner } from "@/server/modules/courts/court.access";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();

    const query = listTimeSlotsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await timeSlotService.list(query);
    return ok("Time slots fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();

    const body = createTimeSlotSchema.parse(await req.json());
    await assertCourtOwner(body.court_id, userId);

    const slot = await timeSlotRepository.create(body);
    return created("Time slot created successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

