import { describe, expect, it } from "vitest";
import {
  blockedSlotIdSchema,
  createBlockedSlotSchema,
  listBlockedSlotsQuerySchema,
  patchBlockedSlotSchema,
  updateBlockedSlotSchema,
} from "@/server/modules/blocked-slots/blocked-slot.schema";

const TURF = "6f1c2a8e-3b7d-4c11-9a2e-5d4f6b8c9e01";
const valid = {
  turf_id: TURF,
  blocked_date: "2026-12-01",
  start_time: "10:00",
  end_time: "12:00",
};

describe("createBlockedSlotSchema", () => {
  it("accepts a valid slot; reason defaults to null and is_blocked to true", () => {
    const parsed = createBlockedSlotSchema.parse(valid);
    expect(parsed.reason).toBeNull();
    expect(parsed.is_blocked).toBe(true);
  });

  it("turns an empty or whitespace reason into null", () => {
    expect(createBlockedSlotSchema.parse({ ...valid, reason: "   " }).reason).toBeNull();
    expect(createBlockedSlotSchema.parse({ ...valid, reason: null }).reason).toBeNull();
  });

  it("trims the reason", () => {
    expect(createBlockedSlotSchema.parse({ ...valid, reason: "  Rain  " }).reason).toBe("Rain");
  });

  it("rejects a reason over 5000 characters", () => {
    expect(
      createBlockedSlotSchema.safeParse({ ...valid, reason: "x".repeat(5001) }).success,
    ).toBe(false);
  });

  it("rejects an invalid turf id", () => {
    expect(createBlockedSlotSchema.safeParse({ ...valid, turf_id: "123" }).success).toBe(false);
  });

  it.each(["2026-02-30", "2026-13-01", "01-12-2026", "tomorrow"])(
    "rejects invalid date %s",
    (blocked_date) => {
      expect(createBlockedSlotSchema.safeParse({ ...valid, blocked_date }).success).toBe(false);
    },
  );

  it.each(["24:00", "9:00", "10:60", "ab:cd", "10-00"])("rejects invalid time %s", (start_time) => {
    expect(createBlockedSlotSchema.safeParse({ ...valid, start_time }).success).toBe(false);
  });

  it.each(["00:00", "23:59"])("accepts boundary time %s", (end_time) => {
    const res = createBlockedSlotSchema.safeParse({ ...valid, start_time: "00:00", end_time });
    // 00:00 -> 00:00 is not after start, so only 23:59 passes
    expect(res.success).toBe(end_time === "23:59");
  });

  it("rejects end_time equal to start_time", () => {
    const res = createBlockedSlotSchema.safeParse({ ...valid, end_time: "10:00" });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].path).toEqual(["end_time"]);
  });

  it("rejects end_time before start_time", () => {
    expect(createBlockedSlotSchema.safeParse({ ...valid, end_time: "09:00" }).success).toBe(false);
  });

  it("rejects a non-boolean is_blocked", () => {
    expect(createBlockedSlotSchema.safeParse({ ...valid, is_blocked: "yes" }).success).toBe(false);
  });
});

describe("updateBlockedSlotSchema", () => {
  const body = { blocked_date: "2026-12-01", start_time: "10:00", end_time: "11:00" };

  it("accepts a full replacement body", () => {
    const parsed = updateBlockedSlotSchema.parse(body);
    expect(parsed.reason).toBeNull();
    expect(parsed.is_blocked).toBe(true);
  });

  it("rejects turf_id (a slot can never move to another turf)", () => {
    expect(updateBlockedSlotSchema.safeParse({ ...body, turf_id: TURF }).success).toBe(false);
  });

  it("requires date and times", () => {
    expect(updateBlockedSlotSchema.safeParse({ start_time: "10:00", end_time: "11:00" }).success).toBe(
      false,
    );
  });

  it("rejects end before start", () => {
    expect(updateBlockedSlotSchema.safeParse({ ...body, end_time: "09:00" }).success).toBe(false);
  });
});

describe("patchBlockedSlotSchema", () => {
  it("accepts one field", () => {
    expect(patchBlockedSlotSchema.safeParse({ is_blocked: false }).success).toBe(true);
  });

  it("accepts reason: null (clears the reason)", () => {
    expect(patchBlockedSlotSchema.parse({ reason: null }).reason).toBeNull();
  });

  it("rejects an empty body", () => {
    expect(patchBlockedSlotSchema.safeParse({}).success).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(patchBlockedSlotSchema.safeParse({ turf_id: TURF }).success).toBe(false);
  });
});

describe("blockedSlotIdSchema", () => {
  it("coerces and validates", () => {
    expect(blockedSlotIdSchema.parse("3")).toBe(3);
    expect(blockedSlotIdSchema.safeParse("-1").success).toBe(false);
    expect(blockedSlotIdSchema.safeParse("1.2").success).toBe(false);
  });
});

describe("listBlockedSlotsQuerySchema", () => {
  it("applies defaults", () => {
    expect(listBlockedSlotsQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 10,
      search: "",
      sort_by: "blocked_date",
      order: "asc",
    });
  });

  it("converts is_blocked 'false' to boolean false (not true)", () => {
    expect(listBlockedSlotsQuerySchema.parse({ is_blocked: "false" }).is_blocked).toBe(false);
  });

  it("rejects from_date after to_date", () => {
    const res = listBlockedSlotsQuerySchema.safeParse({
      from_date: "2026-12-10",
      to_date: "2026-12-01",
    });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].path).toEqual(["to_date"]);
  });

  it("accepts equal from_date and to_date", () => {
    expect(
      listBlockedSlotsQuerySchema.safeParse({ from_date: "2026-12-01", to_date: "2026-12-01" })
        .success,
    ).toBe(true);
  });

  it("rejects limit 0 and limit 101", () => {
    expect(listBlockedSlotsQuerySchema.safeParse({ limit: "0" }).success).toBe(false);
    expect(listBlockedSlotsQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
  });

  it("rejects a non-whitelisted sort column (SQL injection guard)", () => {
    expect(
      listBlockedSlotsQuerySchema.safeParse({ sort_by: "reason; DROP TABLE users" }).success,
    ).toBe(false);
  });
});
