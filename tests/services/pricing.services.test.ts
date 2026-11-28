import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  ruleRepo: {
    create: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    update: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    bulkUpsert: vi.fn(),
  },
  overrideRepo: {
    create: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    update: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  slotRepo: {
    recalculateFutureUnbookedSlots: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    patch: vi.fn(),
    generateRangeBatch: vi.fn(),
  },
  assertCourtOwner: vi.fn(),
}));

vi.mock("@/server/modules/price-rules/price-rule.repository", () => ({
  priceRuleRepository: m.ruleRepo,
}));
vi.mock("@/server/modules/price-overrides/price-override.repository", () => ({
  priceOverrideRepository: m.overrideRepo,
}));
vi.mock("@/server/modules/time-slots/time-slot.repository", () => ({
  timeSlotRepository: m.slotRepo,
}));
vi.mock("@/server/modules/courts/court.access", () => ({ assertCourtOwner: m.assertCourtOwner }));

import { ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { priceOverrideService } from "@/server/modules/price-overrides/price-override.service";
import { priceRuleService } from "@/server/modules/price-rules/price-rule.service";
import { timeSlotService } from "@/server/modules/time-slots/time-slot.service";
import { adminUser, court } from "../helpers/fixtures";

beforeEach(() => {
  vi.resetAllMocks();
  m.assertCourtOwner.mockResolvedValue({ court, owner: adminUser });
});

// ---------------------------------------------------------------------------
describe("priceRuleService", () => {
  const rule = { rule_id: 1, court_id: 10, day_of_week: 6, start_time: "18:00", price: 1500 };

  it("create saves the rule and recalculates future unbooked slots", async () => {
    m.ruleRepo.create.mockResolvedValue(rule);
    const input = { court_id: 10, day_of_week: 6, start_time: "18:00", price: 1500 };
    expect(await priceRuleService.create(input, "clerk")).toBe(rule);
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      startTime: "18:00",
      dayOfWeek: 6,
    });
  });

  it("create with day_of_week null recalculates with dayOfWeek undefined (every day)", async () => {
    m.ruleRepo.create.mockResolvedValue(rule);
    await priceRuleService.create(
      { court_id: 10, day_of_week: null, start_time: "18:00", price: 1 },
      "clerk",
    );
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      startTime: "18:00",
      dayOfWeek: undefined,
    });
  });

  it("create day_of_week 0 (Sunday) is kept and not treated as null", async () => {
    m.ruleRepo.create.mockResolvedValue(rule);
    await priceRuleService.create(
      { court_id: 10, day_of_week: 0, start_time: "18:00", price: 1 },
      "clerk",
    );
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      startTime: "18:00",
      dayOfWeek: 0,
    });
  });

  it("create throws 404 for a missing court and writes nothing", async () => {
    m.assertCourtOwner.mockRejectedValue(new NotFoundError("Court not found"));
    await expect(
      priceRuleService.create({ court_id: 99, day_of_week: null, start_time: "18:00", price: 1 }, "c"),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(m.ruleRepo.create).not.toHaveBeenCalled();
  });

  it("getById returns the rule or 404", async () => {
    m.ruleRepo.findById.mockResolvedValueOnce(rule);
    expect(await priceRuleService.getById(1)).toBe(rule);
    m.ruleRepo.findById.mockResolvedValueOnce(null);
    await expect(priceRuleService.getById(1)).rejects.toThrow("Price rule not found");
  });

  it("list returns price_rules and pagination", async () => {
    m.ruleRepo.findAll.mockResolvedValue({ priceRules: [rule], total: 12 });
    const res = await priceRuleService.list({ page: 2, limit: 5 } as never);
    expect(res.price_rules).toEqual([rule]);
    expect(res.pagination.total_pages).toBe(3);
  });

  it("update recalculates using the new time and day", async () => {
    m.ruleRepo.findById.mockResolvedValue(rule);
    m.ruleRepo.update.mockResolvedValue({ ...rule, start_time: "19:00" });
    await priceRuleService.update(1, { day_of_week: null, start_time: "19:00", price: 5 }, "c");
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      startTime: "19:00",
      dayOfWeek: undefined,
    });
  });

  it("patch recalculates using the saved row returned by the repository", async () => {
    m.ruleRepo.findById.mockResolvedValue(rule);
    m.ruleRepo.patch.mockResolvedValue({ ...rule, price: 2000 });
    await priceRuleService.patch(1, { price: 2000 }, "c");
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      startTime: "18:00",
      dayOfWeek: 6,
    });
  });

  it.each(["update", "patch"] as const)("%s throws 404 when the rule is missing", async (method) => {
    m.ruleRepo.findById.mockResolvedValue(null);
    await expect(priceRuleService[method](1, {} as never, "c")).rejects.toBeInstanceOf(NotFoundError);
  });

  it.each(["update", "patch"] as const)("%s throws 403 for a non-owner", async (method) => {
    m.ruleRepo.findById.mockResolvedValue(rule);
    m.assertCourtOwner.mockRejectedValue(new ForbiddenError());
    await expect(priceRuleService[method](1, {} as never, "c")).rejects.toBeInstanceOf(ForbiddenError);
    expect(m.ruleRepo.update).not.toHaveBeenCalled();
    expect(m.ruleRepo.patch).not.toHaveBeenCalled();
  });

  it.each(["update", "patch"] as const)(
    "%s throws 404 when the row disappears before the write",
    async (method) => {
      m.ruleRepo.findById.mockResolvedValue(rule);
      m.ruleRepo.update.mockResolvedValue(null);
      m.ruleRepo.patch.mockResolvedValue(null);
      await expect(priceRuleService[method](1, {} as never, "c")).rejects.toThrow("Price rule not found");
      expect(m.slotRepo.recalculateFutureUnbookedSlots).not.toHaveBeenCalled();
    },
  );

  it("remove deletes and recalculates so slots fall back to the court price", async () => {
    m.ruleRepo.findById.mockResolvedValue(rule);
    m.ruleRepo.delete.mockResolvedValue(true);
    await priceRuleService.remove(1, "c");
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      startTime: "18:00",
      dayOfWeek: 6,
    });
  });

  it("remove throws 404 when nothing was deleted and does not recalculate", async () => {
    m.ruleRepo.findById.mockResolvedValue(rule);
    m.ruleRepo.delete.mockResolvedValue(false);
    await expect(priceRuleService.remove(1, "c")).rejects.toBeInstanceOf(NotFoundError);
    expect(m.slotRepo.recalculateFutureUnbookedSlots).not.toHaveBeenCalled();
  });

  it("remove throws 403 for a non-owner", async () => {
    m.ruleRepo.findById.mockResolvedValue(rule);
    m.assertCourtOwner.mockRejectedValue(new ForbiddenError());
    await expect(priceRuleService.remove(1, "c")).rejects.toBeInstanceOf(ForbiddenError);
    expect(m.ruleRepo.delete).not.toHaveBeenCalled();
  });

  describe("bulkUpsert", () => {
    it("upserts all start times and recalculates for the day", async () => {
      m.ruleRepo.bulkUpsert.mockResolvedValue(3);
      const res = await priceRuleService.bulkUpsert(
        { court_id: 10, day_of_week: 2, start_times: ["06:00", "07:00", "08:00"], price: 800 },
        "c",
      );
      expect(res).toEqual({ updated: 3 });
      expect(m.ruleRepo.bulkUpsert).toHaveBeenCalledWith(
        10,
        2,
        ["06:00", "07:00", "08:00"],
        800,
      );
      expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, { dayOfWeek: 2 });
    });

    it("recalculates for every day when day_of_week is null", async () => {
      m.ruleRepo.bulkUpsert.mockResolvedValue(1);
      await priceRuleService.bulkUpsert(
        { court_id: 10, day_of_week: null, start_times: ["06:00"], price: 1 },
        "c",
      );
      expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
        dayOfWeek: undefined,
      });
    });

    it("throws 404 for a missing court and writes nothing", async () => {
      m.assertCourtOwner.mockRejectedValue(new NotFoundError("Court not found"));
      await expect(
        priceRuleService.bulkUpsert(
          { court_id: 99, day_of_week: null, start_times: ["06:00"], price: 1 },
          "c",
        ),
      ).rejects.toBeInstanceOf(NotFoundError);
      expect(m.ruleRepo.bulkUpsert).not.toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
describe("priceOverrideService", () => {
  const override = { override_id: 1, court_id: 10, slot_date: "2026-12-25", start_time: "18:00", price: 2500 };

  it("create passes the owner's user_id and recalculates that slot", async () => {
    m.overrideRepo.create.mockResolvedValue(override);
    const input = { court_id: 10, slot_date: "2026-12-25", start_time: "18:00", price: 2500 };
    expect(await priceOverrideService.create(input, "c")).toBe(override);
    expect(m.overrideRepo.create).toHaveBeenCalledWith(input, adminUser.user_id);
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      slotDate: "2026-12-25",
      startTime: "18:00",
    });
  });

  it("create passes null when the owner could not be resolved", async () => {
    m.assertCourtOwner.mockResolvedValue({ court, owner: undefined });
    m.overrideRepo.create.mockResolvedValue(override);
    await priceOverrideService.create({ court_id: 10 } as never, "c");
    expect(m.overrideRepo.create).toHaveBeenCalledWith(expect.anything(), null);
  });

  it("getById returns the override or 404", async () => {
    m.overrideRepo.findById.mockResolvedValueOnce(override);
    expect(await priceOverrideService.getById(1)).toBe(override);
    m.overrideRepo.findById.mockResolvedValueOnce(null);
    await expect(priceOverrideService.getById(1)).rejects.toThrow("Price override not found");
  });

  it("list returns price_overrides and pagination", async () => {
    m.overrideRepo.findAll.mockResolvedValue({ priceOverrides: [override], total: 1 });
    const res = await priceOverrideService.list({ page: 1, limit: 10 } as never);
    expect(res.price_overrides).toEqual([override]);
  });

  it("update recalculates both the old and the new slot", async () => {
    m.overrideRepo.findById.mockResolvedValue(override);
    m.overrideRepo.update.mockResolvedValue({ ...override, slot_date: "2026-12-26" });
    await priceOverrideService.update(
      1,
      { slot_date: "2026-12-26", start_time: "19:00", price: 1 },
      "c",
    );
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenNthCalledWith(1, 10, {
      slotDate: "2026-12-25",
      startTime: "18:00",
    });
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenNthCalledWith(2, 10, {
      slotDate: "2026-12-26",
      startTime: "19:00",
    });
  });

  it("patch recalculates using the saved row", async () => {
    m.overrideRepo.findById.mockResolvedValue(override);
    m.overrideRepo.patch.mockResolvedValue({ ...override, price: 3000 });
    await priceOverrideService.patch(1, { price: 3000 }, "c");
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      slotDate: "2026-12-25",
      startTime: "18:00",
    });
  });

  it.each(["update", "patch"] as const)("%s throws 404 / 403 / 404-on-miss", async (method) => {
    m.overrideRepo.findById.mockResolvedValueOnce(null);
    await expect(priceOverrideService[method](1, {} as never, "c")).rejects.toBeInstanceOf(
      NotFoundError,
    );

    m.overrideRepo.findById.mockResolvedValueOnce(override);
    m.assertCourtOwner.mockRejectedValueOnce(new ForbiddenError());
    await expect(priceOverrideService[method](1, {} as never, "c")).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    m.overrideRepo.findById.mockResolvedValueOnce(override);
    m.overrideRepo.update.mockResolvedValueOnce(null);
    m.overrideRepo.patch.mockResolvedValueOnce(null);
    await expect(priceOverrideService[method](1, {} as never, "c")).rejects.toThrow(
      "Price override not found",
    );
    expect(m.slotRepo.recalculateFutureUnbookedSlots).not.toHaveBeenCalled();
  });

  it("remove deletes and recalculates, 404 when nothing deleted", async () => {
    m.overrideRepo.findById.mockResolvedValue(override);
    m.overrideRepo.delete.mockResolvedValueOnce(true);
    await priceOverrideService.remove(1, "c");
    expect(m.slotRepo.recalculateFutureUnbookedSlots).toHaveBeenCalledWith(10, {
      slotDate: "2026-12-25",
      startTime: "18:00",
    });

    m.slotRepo.recalculateFutureUnbookedSlots.mockClear();
    m.overrideRepo.delete.mockResolvedValueOnce(false);
    await expect(priceOverrideService.remove(1, "c")).rejects.toBeInstanceOf(NotFoundError);
    expect(m.slotRepo.recalculateFutureUnbookedSlots).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
describe("timeSlotService", () => {
  const slot = { slot_id: 5, court_id: 10 };

  it("getById returns the slot or 404", async () => {
    m.slotRepo.findById.mockResolvedValueOnce(slot);
    expect(await timeSlotService.getById(5)).toBe(slot);
    m.slotRepo.findById.mockResolvedValueOnce(null);
    await expect(timeSlotService.getById(5)).rejects.toThrow("Time slot not found");
  });

  it("list returns time_slots and pagination", async () => {
    m.slotRepo.findAll.mockResolvedValue({ timeSlots: [slot], total: 250 });
    const res = await timeSlotService.list({ page: 1, limit: 100 } as never);
    expect(res.time_slots).toEqual([slot]);
    expect(res.pagination.total_pages).toBe(3);
  });

  describe("patch", () => {
    it("checks court ownership and updates", async () => {
      m.slotRepo.findById.mockResolvedValue(slot);
      m.slotRepo.patch.mockResolvedValue({ ...slot, amount: 99 });
      await timeSlotService.patch(5, { amount: 99 }, "c");
      expect(m.assertCourtOwner).toHaveBeenCalledWith(10, "c");
      expect(m.slotRepo.patch).toHaveBeenCalledWith(5, { amount: 99 });
    });

    it("throws 404 for a missing slot, 403 for a non-owner, 404 when the row disappears", async () => {
      m.slotRepo.findById.mockResolvedValueOnce(null);
      await expect(timeSlotService.patch(5, { amount: 1 }, "c")).rejects.toBeInstanceOf(NotFoundError);

      m.slotRepo.findById.mockResolvedValueOnce(slot);
      m.assertCourtOwner.mockRejectedValueOnce(new ForbiddenError());
      await expect(timeSlotService.patch(5, { amount: 1 }, "c")).rejects.toBeInstanceOf(ForbiddenError);
      expect(m.slotRepo.patch).not.toHaveBeenCalled();

      m.slotRepo.findById.mockResolvedValueOnce(slot);
      m.slotRepo.patch.mockResolvedValueOnce(null);
      await expect(timeSlotService.patch(5, { amount: 1 }, "c")).rejects.toThrow("Time slot not found");
    });
  });

  describe("generate", () => {
    const base = { court_id: 10, from_date: "2026-12-01", to_date: "2026-12-07", start_hour: 6, end_hour: 22 };

    it("generates in one batch and returns the count", async () => {
      m.slotRepo.generateRangeBatch.mockResolvedValue(112);
      expect(await timeSlotService.generate(base, "c")).toEqual({ generated: 112, court_id: 10 });
      expect(m.slotRepo.generateRangeBatch).toHaveBeenCalledWith(10, "2026-12-01", "2026-12-07", 6, 22);
    });

    it("accepts a single-day range (to_date == from_date)", async () => {
      m.slotRepo.generateRangeBatch.mockResolvedValue(16);
      await expect(
        timeSlotService.generate({ ...base, to_date: "2026-12-01" }, "c"),
      ).resolves.toMatchObject({ generated: 16 });
    });

    it("rejects to_date before from_date (400)", async () => {
      await expect(
        timeSlotService.generate({ ...base, to_date: "2026-11-30" }, "c"),
      ).rejects.toMatchObject({ statusCode: 400, message: "to_date cannot be earlier than from_date" });
      expect(m.slotRepo.generateRangeBatch).not.toHaveBeenCalled();
    });

    it.each([
      [22, 22],
      [22, 6],
    ])("rejects end_hour <= start_hour (start=%i end=%i) with 400", async (start_hour, end_hour) => {
      await expect(
        timeSlotService.generate({ ...base, start_hour, end_hour }, "c"),
      ).rejects.toMatchObject({ statusCode: 400, message: "end_hour must be greater than start_hour" });
    });

    it("throws 404 for a missing court before doing anything", async () => {
      m.assertCourtOwner.mockRejectedValue(new NotFoundError("Court not found"));
      await expect(timeSlotService.generate(base, "c")).rejects.toBeInstanceOf(NotFoundError);
      expect(m.slotRepo.generateRangeBatch).not.toHaveBeenCalled();
    });
  });
});
