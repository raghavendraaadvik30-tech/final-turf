import { NextRequest } from "next/server";
import { created, handleApiError } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { generateSlotsSchema } from "@/server/modules/time-slots/time-slot.schema";
import { timeSlotService } from "@/server/modules/time-slots/time-slot.service";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();

    const body = generateSlotsSchema.parse(await req.json());
    const result = await timeSlotService.generate(body, userId);

    return created(`Generated ${result.generated} time slots successfully`, result);
  } catch (error) {
    return handleApiError(error);
  }
}

