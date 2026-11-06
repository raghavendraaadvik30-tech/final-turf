import { NotFoundError } from "@/server/lib/errors";
import { assertCourtOwner } from "@/server/modules/courts/court.access";
import { timeSlotRepository } from "@/server/modules/time-slots/time-slot.repository";
import { priceOverrideRepository } from "./price-override.repository";
import type { PaginatedPriceOverrides, PriceOverride } from "./price-override.types";
import type {
  CreatePriceOverrideInput,
  ListPriceOverridesQuery,
  PatchPriceOverrideInput,
  UpdatePriceOverrideInput,
} from "./price-override.schema";

async function getOwnedPriceOverride(
  id: number,
  clerkId: string,
): Promise<PriceOverride> {
  const override = await priceOverrideService.getById(id);
  await assertCourtOwner(override.court_id, clerkId);
  return override;
}

export const priceOverrideService = {
  async create(
    input: CreatePriceOverrideInput,
    clerkId: string,
  ): Promise<PriceOverride> {
    const { owner } = await assertCourtOwner(input.court_id, clerkId);

    const override = await priceOverrideRepository.create(
      input,
      owner?.user_id ?? null,
    );

    // Update corresponding future unbooked slot in court_time_slots
    await timeSlotRepository.recalculateFutureUnbookedSlots(input.court_id, {
      slotDate: input.slot_date,
      startTime: input.start_time,
    });

    return override;
  },

  async getById(id: number): Promise<PriceOverride> {
    const override = await priceOverrideRepository.findById(id);
    if (!override) throw new NotFoundError("Price override not found");
    return override;
  },

  async list(query: ListPriceOverridesQuery): Promise<PaginatedPriceOverrides> {
    const { priceOverrides, total } = await priceOverrideRepository.findAll(query);
    return {
      price_overrides: priceOverrides,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },

  async update(
    id: number,
    input: UpdatePriceOverrideInput,
    clerkId: string,
  ): Promise<PriceOverride> {
    const existing = await getOwnedPriceOverride(id, clerkId);

    const updated = await priceOverrideRepository.update(id, input);
    if (!updated) throw new NotFoundError("Price override not found");

    // Recalculate future unbooked slots for both the old slot and new slot
    await timeSlotRepository.recalculateFutureUnbookedSlots(existing.court_id, {
      slotDate: existing.slot_date,
      startTime: existing.start_time,
    });
    await timeSlotRepository.recalculateFutureUnbookedSlots(existing.court_id, {
      slotDate: input.slot_date,
      startTime: input.start_time,
    });

    return updated;
  },

  async patch(
    id: number,
    input: PatchPriceOverrideInput,
    clerkId: string,
  ): Promise<PriceOverride> {
    const existing = await getOwnedPriceOverride(id, clerkId);

    const patched = await priceOverrideRepository.patch(id, input);
    if (!patched) throw new NotFoundError("Price override not found");

    await timeSlotRepository.recalculateFutureUnbookedSlots(existing.court_id, {
      slotDate: patched.slot_date,
      startTime: patched.start_time,
    });

    return patched;
  },

  async remove(id: number, clerkId: string): Promise<void> {
    const existing = await getOwnedPriceOverride(id, clerkId);
    const deleted = await priceOverrideRepository.delete(id);
    if (!deleted) throw new NotFoundError("Price override not found");

    // After deleting override, future unbooked slots revert to weekly rule or court base price
    await timeSlotRepository.recalculateFutureUnbookedSlots(existing.court_id, {
      slotDate: existing.slot_date,
      startTime: existing.start_time,
    });
  },
};

