import { describe, expect, it } from "vitest";
import {
  createTimeSlotSchema,
  generateSlotsSchema,
  listTimeSlotsQuerySchema,
  patchTimeSlotSchema,
  timeSlotIdSchema,
} from "@/server/modules/time-slots/time-slot.schema";

describe("createTimeSlotSchema", () => {
  const valid = {
    court_id: 1,
    slot_date: "2026-12-01",
    start_time: "06:00",
    end_time: "07:00",
    amount: 500,
  };

  it("accepts a valid slot and defaults is_available to true", () => {
    expect(createTimeSlotSchema.parse(valid).is_available).toBe(true);
  });

  it("rejects end_time equal to or before start_time", () => {
    expect(createTimeSlotSchema.safeParse({ ...valid, end_time: "06:00" }).success).toBe(false);
    expect(createTimeSlotSchema.safeParse({ ...valid, end_time: "05:00" }).success).toBe(false);
  });

  it("accepts blocked_reason as null or text", () => {
    expect(createTimeSlotSchema.safeParse({ ...valid, blocked_reason: null }).success).toBe(true);
    expect(createTimeSlotSchema.safeParse({ ...valid, blocked_reason: "Rain" }).success).toBe(true);
  });

  it("rejects bad date, time and amount", () => {
    expect(createTimeSlotSchema.safeParse({ ...valid, slot_date: "2026/12/01" }).success).toBe(false);
    expect(createTimeSlotSchema.safeParse({ ...valid, start_time: "25:00" }).success).toBe(false);
    expect(createTimeSlotSchema.safeParse({ ...valid, amount: -1 }).success).toBe(false);
    expect(createTimeSlotSchema.safeParse({ ...valid, amount: 1.005 }).success).toBe(false);
  });
});

describe("patchTimeSlotSchema", () => {
  it("accepts amount, is_available, blocked_reason", () => {
    expect(patchTimeSlotSchema.safeParse({ amount: 100 }).success).toBe(true);
    expect(patchTimeSlotSchema.safeParse({ is_available: false }).success).toBe(true);
    expect(patchTimeSlotSchema.safeParse({ blocked_reason: null }).success).toBe(true);
  });

  it("rejects an empty body and unknown keys", () => {
    expect(patchTimeSlotSchema.safeParse({}).success).toBe(false);
    expect(patchTimeSlotSchema.safeParse({ court_id: 3 }).success).toBe(false);
  });
});

describe("generateSlotsSchema", () => {
  const valid = { court_id: 1, from_date: "2026-12-01", to_date: "2026-12-07" };

  it("applies default hours 6 -> 22", () => {
    expect(generateSlotsSchema.parse(valid)).toMatchObject({ start_hour: 6, end_hour: 22 });
  });

  it("coerces hour strings", () => {
    expect(generateSlotsSchema.parse({ ...valid, start_hour: "8", end_hour: "20" })).toMatchObject({
      start_hour: 8,
      end_hour: 20,
    });
  });

  it("limits start_hour to 0..23 and end_hour to 1..24", () => {
    expect(generateSlotsSchema.safeParse({ ...valid, start_hour: 24 }).success).toBe(false);
    expect(generateSlotsSchema.safeParse({ ...valid, start_hour: -1 }).success).toBe(false);
    expect(generateSlotsSchema.safeParse({ ...valid, end_hour: 0 }).success).toBe(false);
    expect(generateSlotsSchema.safeParse({ ...valid, end_hour: 25 }).success).toBe(false);
    expect(generateSlotsSchema.safeParse({ ...valid, start_hour: 0, end_hour: 24 }).success).toBe(true);
  });
});

describe("listTimeSlotsQuerySchema", () => {
  it("defaults limit to 100 and allows up to 200", () => {
    expect(listTimeSlotsQuerySchema.parse({}).limit).toBe(100);
    expect(listTimeSlotsQuerySchema.safeParse({ limit: "200" }).success).toBe(true);
    expect(listTimeSlotsQuerySchema.safeParse({ limit: "201" }).success).toBe(false);
  });

  it("parses is_available and validates dates and sort", () => {
    expect(listTimeSlotsQuerySchema.parse({ is_available: "true" }).is_available).toBe(true);
    expect(listTimeSlotsQuerySchema.safeParse({ slot_date: "1/1/2026" }).success).toBe(false);
    expect(listTimeSlotsQuerySchema.safeParse({ sort_by: "court_id" }).success).toBe(false);
  });
});

describe("timeSlotIdSchema", () => {
  it("validates ids", () => {
    expect(timeSlotIdSchema.parse("12")).toBe(12);
    expect(timeSlotIdSchema.safeParse("-2").success).toBe(false);
  });
});
