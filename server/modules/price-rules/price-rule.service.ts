import { NotFoundError } from "@/server/lib/errors";
import { assertCourtOwner } from "@/server/modules/courts/court.access";
import { timeSlotRepository } from "@/server/modules/time-slots/time-slot.repository";
import { priceRuleRepository } from "./price-rule.repository";
import type { PaginatedPriceRules, PriceRule } from "./price-rule.types";
import type {
  BulkPriceRuleInput,
  CreatePriceRuleInput,
  ListPriceRulesQuery,
  PatchPriceRuleInput,
  UpdatePriceRuleInput,
} from "./price-rule.schema";

// Service layer: business rules live here.

// Loads a rule and makes sure its court exists.
async function getOwnedPriceRule(id: number, clerkId: string): Promise<PriceRule> {
  const rule = await priceRuleService.getById(id);
  await assertCourtOwner(rule.court_id, clerkId);
  return rule;
}

export const priceRuleService = {
  // Admin must own the court. A duplicate (court, day, time) gives 409 from the DB.
  async create(input: CreatePriceRuleInput, clerkId: string): Promise<PriceRule> {
    await assertCourtOwner(input.court_id, clerkId); // 404 check
    const rule = await priceRuleRepository.create(input);

    // Update corresponding future unbooked slots
    await timeSlotRepository.recalculateFutureUnbookedSlots(input.court_id, {
      startTime: input.start_time,
      dayOfWeek: input.day_of_week ?? undefined,
    });

    return rule;
  },

  // Repository returns null when not found; service converts it to a 404 error
  async getById(id: number): Promise<PriceRule> {
    const rule = await priceRuleRepository.findById(id);
    if (!rule) throw new NotFoundError("Price rule not found");
    return rule;
  },

  // Builds the pagination info that the frontend needs
  async list(query: ListPriceRulesQuery): Promise<PaginatedPriceRules> {
    const { priceRules, total } = await priceRuleRepository.findAll(query);
    return {
      price_rules: priceRules,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },

  // PUT: replace the editable fields
  async update(
    id: number,
    input: UpdatePriceRuleInput,
    clerkId: string,
  ): Promise<PriceRule> {
    const existing = await getOwnedPriceRule(id, clerkId);

    const rule = await priceRuleRepository.update(id, input);
    if (!rule) throw new NotFoundError("Price rule not found");

    // Recalculate future unbooked slots
    await timeSlotRepository.recalculateFutureUnbookedSlots(existing.court_id, {
      startTime: input.start_time,
      dayOfWeek: input.day_of_week ?? undefined,
    });

    return rule;
  },

  // PATCH: change only the fields that were sent
  async patch(
    id: number,
    input: PatchPriceRuleInput,
    clerkId: string,
  ): Promise<PriceRule> {
    const existing = await getOwnedPriceRule(id, clerkId);

    const rule = await priceRuleRepository.patch(id, input);
    if (!rule) throw new NotFoundError("Price rule not found");

    await timeSlotRepository.recalculateFutureUnbookedSlots(existing.court_id, {
      startTime: rule.start_time,
      dayOfWeek: rule.day_of_week ?? undefined,
    });

    return rule;
  },

  async remove(id: number, clerkId: string): Promise<void> {
    const existing = await getOwnedPriceRule(id, clerkId);
    const deleted = await priceRuleRepository.delete(id);
    if (!deleted) throw new NotFoundError("Price rule not found");

    // After deleting rule, recalculate future unbooked slots so they fall back to court default
    await timeSlotRepository.recalculateFutureUnbookedSlots(existing.court_id, {
      startTime: existing.start_time,
      dayOfWeek: existing.day_of_week ?? undefined,
    });
  },

  async bulkUpsert(
    input: BulkPriceRuleInput,
    clerkId: string,
  ): Promise<{ updated: number }> {
    await assertCourtOwner(input.court_id, clerkId);
    const updated = await priceRuleRepository.bulkUpsert(
      input.court_id,
      input.day_of_week,
      input.start_times,
      input.price,
    );

    await timeSlotRepository.recalculateFutureUnbookedSlots(input.court_id, {
      dayOfWeek: input.day_of_week ?? undefined,
    });

    return { updated };
  },
};


