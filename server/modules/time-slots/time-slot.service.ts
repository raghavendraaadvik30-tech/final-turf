import { NotFoundError } from "@/server/lib/errors";
import { assertCourtOwner } from "@/server/modules/courts/court.access";
import { timeSlotRepository } from "./time-slot.repository";
import type { PaginatedTimeSlots, TimeSlot } from "./time-slot.types";
import type {
  GenerateSlotsInput,
  ListTimeSlotsQuery,
  PatchTimeSlotInput,
} from "./time-slot.schema";

const pad = (n: number) => String(n).padStart(2, "0");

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

  // Generates slots for a court and date range using the strict 4-level pricing hierarchy
  async generate(
    input: GenerateSlotsInput,
    clerkId: string,
  ): Promise<{ generated: number; court_id: number }> {
    await assertCourtOwner(input.court_id, clerkId);

    const start = new Date(`${input.from_date}T12:00:00`);
    const end = new Date(`${input.to_date}T12:00:00`);
    if (end < start) {
      throw new Error("to_date cannot be earlier than from_date");
    }

    let generatedCount = 0;
    const current = new Date(start);

    while (current <= end) {
      const year = current.getFullYear();
      const month = pad(current.getMonth() + 1);
      const day = pad(current.getDate());
      const dateStr = `${year}-${month}-${day}`;

      for (let h = input.start_hour; h < input.end_hour; h++) {
        const startTime = `${pad(h)}:00`;
        const endTime = `${pad(h + 1)}:00`;

        // Calculate price strictly by priority:
        // 1. Date override -> 2. Weekly day rule -> 3. Weekly everyday rule -> 4. Court default
        const calculatedPrice = await timeSlotRepository.calculatePrice(
          input.court_id,
          dateStr,
          startTime,
        );

        await timeSlotRepository.upsertGeneratedSlot(
          input.court_id,
          dateStr,
          startTime,
          endTime,
          calculatedPrice,
        );
        generatedCount++;
      }

      current.setDate(current.getDate() + 1);
    }

    return { generated: generatedCount, court_id: input.court_id };
  },
};

