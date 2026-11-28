import { describe, expect, it } from "vitest";
import {
  courtIdSchema,
  createCourtSchema,
  listCourtsQuerySchema,
  patchCourtSchema,
  updateCourtSchema,
} from "@/server/modules/courts/court.schema";

describe("createCourtSchema", () => {
  it("accepts a valid court and defaults is_available to true", () => {
    const parsed = createCourtSchema.parse({
      sport_id: 1,
      court_type: "court1",
      amount: 1200,
    });
    expect(parsed.is_available).toBe(true);
  });

  it.each(["court1", "court2", "combined"])("accepts court_type %s", (court_type) => {
    expect(
      createCourtSchema.safeParse({ sport_id: 1, court_type, amount: 100 }).success,
    ).toBe(true);
  });

  it("rejects an unknown court_type", () => {
    expect(
      createCourtSchema.safeParse({ sport_id: 1, court_type: "court3", amount: 100 }).success,
    ).toBe(false);
  });

  it("rejects a negative amount", () => {
    expect(
      createCourtSchema.safeParse({ sport_id: 1, court_type: "court1", amount: -1 }).success,
    ).toBe(false);
  });

  it("rejects an amount with more than 2 decimal places", () => {
    expect(
      createCourtSchema.safeParse({ sport_id: 1, court_type: "court1", amount: 10.999 }).success,
    ).toBe(false);
  });

  it("accepts an amount with exactly 2 decimal places", () => {
    expect(
      createCourtSchema.safeParse({ sport_id: 1, court_type: "court1", amount: 10.99 }).success,
    ).toBe(true);
  });

  it("rejects a non-positive sport_id", () => {
    expect(
      createCourtSchema.safeParse({ sport_id: 0, court_type: "court1", amount: 100 }).success,
    ).toBe(false);
  });
});

describe("updateCourtSchema", () => {
  it("rejects unknown keys (strictObject)", () => {
    expect(
      updateCourtSchema.safeParse({
        sport_id: 1,
        court_type: "court1",
        amount: 100,
        extra: true,
      }).success,
    ).toBe(false);
  });
});

describe("patchCourtSchema", () => {
  it("accepts a single field", () => {
    expect(patchCourtSchema.safeParse({ amount: 999 }).success).toBe(true);
  });

  it("rejects an empty body", () => {
    expect(patchCourtSchema.safeParse({}).success).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(patchCourtSchema.safeParse({ color: "red" }).success).toBe(false);
  });
});

describe("courtIdSchema", () => {
  it("coerces a numeric string", () => {
    expect(courtIdSchema.parse("7")).toBe(7);
  });

  it("rejects a non-numeric id", () => {
    expect(courtIdSchema.safeParse("abc").success).toBe(false);
  });
});

describe("listCourtsQuerySchema", () => {
  it("applies defaults", () => {
    expect(listCourtsQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 10,
      sort_by: "created_at",
      order: "desc",
    });
  });

  it("parses is_available 'false' into boolean false", () => {
    expect(listCourtsQuerySchema.parse({ is_available: "false" }).is_available).toBe(false);
  });

  it("parses is_available 'true' into boolean true", () => {
    expect(listCourtsQuerySchema.parse({ is_available: "true" }).is_available).toBe(true);
  });

  it("rejects is_available values other than true/false", () => {
    expect(listCourtsQuerySchema.safeParse({ is_available: "maybe" }).success).toBe(false);
  });
});
