import { AppError, NotFoundError } from "@/server/lib/errors";
import { assertCourtOwner } from "@/server/modules/courts/court.access";
import { timeSlotRepository } from "./time-slot.repository";
import type { PaginatedTimeSlots, TimeSlot } from "./time-slot.types";
import type {
  GenerateSlotsInput,
  ListTimeSlotsQuery,
  PatchTimeSlotInput,
} from "./time-slot.schema";

export const timeSlotService = {
  async getById(id: number): Promise<TimeSlot> {
    const slot = await timeSlotRepository.findById(id);
    if (!slot) throw new NotFoundError("Time slot not found");
    return slot;
  },

  async list(query: ListTimeSlotsQuery): Promise<PaginatedTimeSlots> {
    const { timeSlots, total } = await timeSlotRepository.findAll(query);
    return {
      time_slots: timeSlots,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },

  async patch(
    id: number,
    input: PatchTimeSlotInput,
    clerkId: string,
  ): Promise<TimeSlot> {
    const slot = await timeSlotService.getById(id);
    await assertCourtOwner(slot.court_id, clerkId);

    const updated = await timeSlotRepository.patch(id, input);
    if (!updated) throw new NotFoundError("Time slot not found");
    return updated;
  },

  // Generates slots for a court and date range in one batch SQL statement
  async generate(
    input: GenerateSlotsInput,
    clerkId: string,
  ): Promise<{ generated: number; court_id: number }> {
    await assertCourtOwner(input.court_id, clerkId);

    if (input.to_date < input.from_date) {
      throw new AppError("to_date cannot be earlier than from_date", 400);
    }
    if (input.end_hour <= input.start_hour) {
      throw new AppError("end_hour must be greater than start_hour", 400);
    }

    const generated = await timeSlotRepository.generateRangeBatch(
      input.court_id,
      input.from_date,
      input.to_date,
      input.start_hour,
      input.end_hour,
    );

    return { generated, court_id: input.court_id };
  },
};

