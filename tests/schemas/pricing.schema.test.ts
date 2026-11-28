import { describe, expect, it } from "vitest";
import {
  bulkPriceRuleSchema,
  createPriceRuleSchema,
  listPriceRulesQuerySchema,
  patchPriceRuleSchema,
  priceRuleIdSchema,
  updatePriceRuleSchema,
} from "@/server/modules/price-rules/price-rule.schema";
import {
  createPriceOverrideSchema,
  listPriceOverridesQuerySchema,
  patchPriceOverrideSchema,
  priceOverrideIdSchema,
  updatePriceOverrideSchema,
} from "@/server/modules/price-overrides/price-override.schema";

describe("createPriceRuleSchema", () => {
  const valid = { court_id: 1, day_of_week: 6, start_time: "18:00", price: 1500 };

  it("accepts a valid rule", () => {
    expect(createPriceRuleSchema.parse(valid)).toEqual(valid);
  });

  it("turns a missing day_of_week into null (every day)", () => {
    expect(createPriceRuleSchema.parse({ ...valid, day_of_week: undefined }).day_of_week).toBeNull();
  });

  it("accepts day_of_week null", () => {
    expect(createPriceRuleSchema.parse({ ...valid, day_of_week: null }).day_of_week).toBeNull();
  });

  it.each([0, 6])("accepts day_of_week boundary %i", (day_of_week) => {
    expect(createPriceRuleSchema.safeParse({ ...valid, day_of_week }).success).toBe(true);
  });

  it.each([-1, 7, 1.5])("rejects day_of_week %s", (day_of_week) => {
    expect(createPriceRuleSchema.safeParse({ ...valid, day_of_week }).success).toBe(false);
  });

  it.each(["18:30", "6:00", "24:00", "abc"])("rejects start_time %s (must be HH:00)", (start_time) => {
    expect(createPriceRuleSchema.safeParse({ ...valid, start_time }).success).toBe(false);
  });

  it.each([-1, 100_000_000, 10.555])("rejects price %s", (price) => {
    expect(createPriceRuleSchema.safeParse({ ...valid, price }).success).toBe(false);
  });

  it.each([0, 99_999_999.99, 10.5])("accepts price %s", (price) => {
    expect(createPriceRuleSchema.safeParse({ ...valid, price }).success).toBe(true);
  });

  it("rejects a string price", () => {
    expect(createPriceRuleSchema.safeParse({ ...valid, price: "100" }).success).toBe(false);
  });
});

describe("updatePriceRuleSchema / patchPriceRuleSchema", () => {
  it("update rejects court_id (a rule cannot move to another court)", () => {
    expect(
      updatePriceRuleSchema.safeParse({ court_id: 2, start_time: "18:00", price: 100 }).success,
    ).toBe(false);
  });

  it("update accepts a body without day_of_week", () => {
    expect(
      updatePriceRuleSchema.parse({ start_time: "18:00", price: 100 }).day_of_week,
    ).toBeNull();
  });

  it("patch accepts day_of_week: null", () => {
    expect(patchPriceRuleSchema.parse({ day_of_week: null }).day_of_week).toBeNull();
  });

  it("patch rejects an empty body", () => {
    expect(patchPriceRuleSchema.safeParse({}).success).toBe(false);
  });
});

describe("bulkPriceRuleSchema", () => {
  const valid = { court_id: 1, start_times: ["06:00", "07:00"], price: 800 };

  it("accepts a valid bulk body", () => {
    expect(bulkPriceRuleSchema.parse(valid).day_of_week).toBeNull();
  });

  it("rejects an empty start_times array", () => {
    expect(bulkPriceRuleSchema.safeParse({ ...valid, start_times: [] }).success).toBe(false);
  });

  it("accepts exactly 24 start times and rejects 25", () => {
    const hours = (n: number) =>
      Array.from({ length: n }, (_, i) => `${String(i % 24).padStart(2, "0")}:00`);
    expect(bulkPriceRuleSchema.safeParse({ ...valid, start_times: hours(24) }).success).toBe(true);
    expect(bulkPriceRuleSchema.safeParse({ ...valid, start_times: hours(25) }).success).toBe(false);
  });

  it("rejects an off-the-hour entry", () => {
    expect(bulkPriceRuleSchema.safeParse({ ...valid, start_times: ["06:15"] }).success).toBe(false);
  });
});

describe("listPriceRulesQuerySchema / priceRuleIdSchema", () => {
  it("applies defaults", () => {
    expect(listPriceRulesQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 10,
      sort_by: "start_time",
      order: "asc",
    });
  });

  it("limits day_of_week to 0..6", () => {
    expect(listPriceRulesQuerySchema.safeParse({ day_of_week: "7" }).success).toBe(false);
    expect(listPriceRulesQuerySchema.parse({ day_of_week: "0" }).day_of_week).toBe(0);
  });

  it("validates the id", () => {
    expect(priceRuleIdSchema.parse("4")).toBe(4);
    expect(priceRuleIdSchema.safeParse("x").success).toBe(false);
  });
});

describe("price override schemas", () => {
  const valid = { court_id: 1, slot_date: "2026-12-25", start_time: "18:00", price: 2000 };

  it("create accepts a valid override", () => {
    expect(createPriceOverrideSchema.safeParse(valid).success).toBe(true);
  });

  it("create rejects a bad date format and off-hour time", () => {
    expect(createPriceOverrideSchema.safeParse({ ...valid, slot_date: "25-12-2026" }).success).toBe(
      false,
    );
    expect(createPriceOverrideSchema.safeParse({ ...valid, start_time: "18:30" }).success).toBe(
      false,
    );
  });

  it("create rejects negative price and >2 decimals", () => {
    expect(createPriceOverrideSchema.safeParse({ ...valid, price: -5 }).success).toBe(false);
    expect(createPriceOverrideSchema.safeParse({ ...valid, price: 1.234 }).success).toBe(false);
  });

  it("update rejects court_id", () => {
    expect(
      updatePriceOverrideSchema.safeParse({
        court_id: 1,
        slot_date: "2026-12-25",
        start_time: "18:00",
        price: 1,
      }).success,
    ).toBe(false);
  });

  it("patch needs at least one field", () => {
    expect(patchPriceOverrideSchema.safeParse({}).success).toBe(false);
    expect(patchPriceOverrideSchema.safeParse({ price: 10 }).success).toBe(true);
  });

  it("list applies defaults and validates date filters", () => {
    expect(listPriceOverridesQuerySchema.parse({})).toMatchObject({
      sort_by: "slot_date",
      order: "asc",
    });
    expect(listPriceOverridesQuerySchema.safeParse({ from_date: "bad" }).success).toBe(false);
  });

  it("validates the id", () => {
    expect(priceOverrideIdSchema.parse("8")).toBe(8);
    expect(priceOverrideIdSchema.safeParse("0").success).toBe(false);
  });
});
