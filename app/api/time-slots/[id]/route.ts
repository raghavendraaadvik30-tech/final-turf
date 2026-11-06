import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  patchTimeSlotSchema,
  timeSlotIdSchema,
} from "@/server/modules/time-slots/time-slot.schema";
import { timeSlotService } from "@/server/modules/time-slots/time-slot.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = timeSlotIdSchema.parse((await params).id);
    const slot = await timeSlotService.getById(id);
    return ok("Time slot fetched successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = timeSlotIdSchema.parse((await params).id);
    const body = patchTimeSlotSchema.parse(await req.json());
    const slot = await timeSlotService.patch(id, body, userId);
    return ok("Time slot updated successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

