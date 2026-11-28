import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/server/db/pool", () => ({ pool: { query: m.query } }));

import { AppError, ConflictError } from "@/server/lib/errors";
import { blockedSlotRepository } from "@/server/modules/blocked-slots/blocked-slot.repository";
import { closureRepository } from "@/server/modules/closures/closure.repository";
import { priceOverrideRepository } from "@/server/modules/price-overrides/price-override.repository";
import { priceRuleRepository } from "@/server/modules/price-rules/price-rule.repository";
import { pgError } from "../helpers/pg";

const D = new Date("2026-01-01T00:00:00Z");
const ISO = "2026-01-01T00:00:00.000Z";
const TURF = "6f1c2a8e-3b7d-4c11-9a2e-5d4f6b8c9e01";

const closureRow = {
  closure_id: "1", turf_id: TURF, closure_date: "2026-12-25", closure_type: "Holiday",
  title: "Xmas", description: null, created_by: "1", created_at: D, updated_at: D,
};
const blockedRow = {
  blocked_slot_id: "4", turf_id: TURF, blocked_date: "2026-12-01", start_time: "10:00:00",
  end_time: "12:00:00", reason: "Rain", is_blocked: true, created_by: null, created_at: D, updated_at: D,
};
const ruleRow = {
  rule_id: "7", court_id: "10", court_type: "court1", sport_name: "Cricket", day_of_week: null,
  start_time: "18:00:00", price: "1500.00", created_at: D, updated_at: D,
};
const overrideRow = {
  override_id: "9", court_id: "10", court_type: "court1", sport_name: "Cricket",
  slot_date: "2026-12-25", start_time: "18:00:00", price: "2500.00", created_by: "1", updated_at: D,
};

const calls = () => m.query.mock.calls;
const sql = (i: number) => String(calls()[i][0]);
const params = (i: number) => calls()[i][1];
const lastSql = () => String(calls().at(-1)![0]);
const lastParams = () => calls().at(-1)![1];

const countAndList = (count: string, rows: unknown[]) =>
  m.query.mockImplementation(async (s: string) =>
    s.includes("COUNT(*)") ? { rows: [{ count }] } : { rows },
  );
const listCall = () => calls().find((c) => !String(c[0]).includes("COUNT(*)"))!;
const countCall = () => calls().find((c) => String(c[0]).includes("COUNT(*)"))!;

beforeEach(() => {
  vi.resetAllMocks();
});

// ---------------------------------------------------------------------------
describe("closureRepository", () => {
  const create = { turf_id: TURF, closure_date: "2026-12-25", closure_type: "Holiday" as const, title: "Xmas", description: null };

  it("create saves created_by and maps the row", async () => {
    m.query.mockResolvedValue({ rows: [closureRow] });
    const res = await closureRepository.create(create, 1);
    expect(res).toMatchObject({ closure_id: 1, created_by: 1, created_at: ISO });
    expect(lastParams()).toEqual([TURF, "2026-12-25", "Holiday", "Xmas", null, 1]);
  });

  it("create maps a duplicate date to 409; update and patch do too", async () => {
    const msg = "This turf already has a closure on this date";
    m.query.mockRejectedValue(pgError("23505"));
    await expect(closureRepository.create(create, 1)).rejects.toThrow(msg);
    await expect(closureRepository.update(1, create)).rejects.toThrow(msg);
    await expect(closureRepository.patch(1, { title: "x" })).rejects.toThrow(msg);
  });

  it("rethrows other errors", async () => {
    m.query.mockRejectedValue(new Error("x"));
    await expect(closureRepository.create(create, 1)).rejects.toThrow("x");
  });

  it("findById returns the closure or null", async () => {
    m.query.mockResolvedValueOnce({ rows: [closureRow] });
    expect((await closureRepository.findById(1))?.closure_id).toBe(1);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await closureRepository.findById(1)).toBeNull();
  });

  it("maps a null created_by to null", async () => {
    m.query.mockResolvedValue({ rows: [{ ...closureRow, created_by: null }] });
    expect((await closureRepository.findById(1))?.created_by).toBeNull();
  });

  it("findAll builds WHERE from every filter with ordered placeholders", async () => {
    countAndList("1", [closureRow]);
    await closureRepository.findAll({
      page: 2, limit: 5, turf_id: TURF, closure_type: "Holiday", search: "xm",
      from_date: "2026-12-01", to_date: "2026-12-31", sort_by: "title", order: "desc",
    });
    expect(countCall()[1]).toEqual([TURF, "Holiday", "%xm%", "2026-12-01", "2026-12-31"]);
    const s = String(listCall()[0]);
    expect(s).toContain("turf_id = $1");
    expect(s).toContain("closure_type = $2");
    expect(s).toContain("title ILIKE $3");
    expect(s).toContain("closure_date >= $4");
    expect(s).toContain("closure_date <= $5");
    expect(s).toContain("LIMIT $6 OFFSET $7");
    expect(listCall()[1]).toEqual([TURF, "Holiday", "%xm%", "2026-12-01", "2026-12-31", 5, 5]);
    expect(s).toContain("ORDER BY turf_closures.title DESC");
  });

  it("findAll without filters has no WHERE and ignores an empty search", async () => {
    countAndList("0", []);
    await closureRepository.findAll({ page: 1, limit: 10, search: "", sort_by: "closure_date", order: "asc" });
    expect(String(listCall()[0])).not.toContain("WHERE");
    expect(listCall()[1]).toEqual([10, 0]);
  });

  it("update returns the row or null", async () => {
    m.query.mockResolvedValueOnce({ rows: [closureRow] });
    expect((await closureRepository.update(1, { closure_date: "2026-12-25", closure_type: "Holiday", title: "X", description: null }))?.closure_id).toBe(1);
    expect(lastParams()).toEqual(["2026-12-25", "Holiday", "X", null, 1]);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await closureRepository.update(1, { closure_date: "2026-12-25", closure_type: "Holiday", title: "X", description: null })).toBeNull();
  });

  it("patch sets description to null (clearing it) and keeps column order stable", async () => {
    m.query.mockResolvedValue({ rows: [closureRow] });
    await closureRepository.patch(1, { description: null, title: "T" });
    expect(lastSql()).toMatch(/SET .*title = \$\d, description = \$\d, updated_at = CURRENT_TIMESTAMP|SET .*description = \$\d.*title/s);
    expect(lastParams()).toContain(null);
    expect(lastParams()).toContain("T");
    expect((lastParams() as unknown[]).at(-1)).toBe(1);
  });

  it("patch with no fields only reads", async () => {
    m.query.mockResolvedValue({ rows: [closureRow] });
    await closureRepository.patch(1, {});
    expect(lastSql()).not.toContain("UPDATE");
  });

  it("delete returns a boolean", async () => {
    m.query.mockResolvedValueOnce({ rowCount: 1 });
    expect(await closureRepository.delete(1)).toBe(true);
    m.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await closureRepository.delete(1)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe("blockedSlotRepository", () => {
  const create = { turf_id: TURF, blocked_date: "2026-12-01", start_time: "10:00", end_time: "12:00", reason: "Rain", is_blocked: true };

  it("create maps times to HH:MM", async () => {
    m.query.mockResolvedValue({ rows: [blockedRow] });
    const res = await blockedSlotRepository.create(create, 1);
    expect(res).toMatchObject({ blocked_slot_id: 4, start_time: "10:00", end_time: "12:00", created_by: null });
    expect(lastParams()).toEqual([TURF, "2026-12-01", "10:00", "12:00", "Rain", true, 1]);
  });

  it("maps the CHECK violation (23514) to a 400 on create, update and patch", async () => {
    m.query.mockRejectedValue(pgError("23514"));
    for (const call of [
      () => blockedSlotRepository.create(create, 1),
      () => blockedSlotRepository.update(1, { blocked_date: "2026-12-01", start_time: "12:00", end_time: "10:00", reason: null, is_blocked: true }),
      () => blockedSlotRepository.patch(1, { end_time: "09:00" }),
    ]) {
      await expect(call()).rejects.toMatchObject({ statusCode: 400, message: "end_time must be after start_time" });
      await expect(call()).rejects.toBeInstanceOf(AppError);
    }
  });

  it("rethrows other write errors", async () => {
    m.query.mockRejectedValue(new Error("x"));
    await expect(blockedSlotRepository.create(create, 1)).rejects.toThrow("x");
  });

  it("findById returns the slot or null", async () => {
    m.query.mockResolvedValueOnce({ rows: [blockedRow] });
    expect((await blockedSlotRepository.findById(4))?.blocked_slot_id).toBe(4);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await blockedSlotRepository.findById(4)).toBeNull();
  });

  describe("existsOverlap", () => {
    it("uses a strict overlap test and passes parameters in order", async () => {
      m.query.mockResolvedValue({ rows: [{ "?column?": 1 }] });
      expect(
        await blockedSlotRepository.existsOverlap({ turfId: TURF, blockedDate: "2026-12-01", startTime: "10:00", endTime: "12:00" }),
      ).toBe(true);
      expect(lastSql()).toContain("start_time < $4");
      expect(lastSql()).toContain("end_time > $3");
      expect(lastSql()).toContain("is_blocked = TRUE");
      expect(lastParams()).toEqual([TURF, "2026-12-01", "10:00", "12:00", null]);
    });

    it("excludes the given id (so a slot never clashes with itself)", async () => {
      m.query.mockResolvedValue({ rows: [] });
      expect(
        await blockedSlotRepository.existsOverlap({ turfId: TURF, blockedDate: "2026-12-01", startTime: "10:00", endTime: "12:00", excludeId: 4 }),
      ).toBe(false);
      expect(lastParams()).toEqual([TURF, "2026-12-01", "10:00", "12:00", 4]);
    });
  });

  it("findAll builds WHERE from every filter", async () => {
    countAndList("1", [blockedRow]);
    await blockedSlotRepository.findAll({
      page: 1, limit: 10, turf_id: TURF, is_blocked: false, search: "ra",
      from_date: "2026-12-01", to_date: "2026-12-31", sort_by: "start_time", order: "asc",
    });
    expect(countCall()[1]).toEqual([TURF, false, "%ra%", "2026-12-01", "2026-12-31"]);
    const s = String(listCall()[0]);
    expect(s).toContain("is_blocked = $2");
    expect(s).toContain("reason ILIKE $3");
    expect(s).toContain("LIMIT $6 OFFSET $7");
  });

  it("update sets all fields and returns null for a missing row", async () => {
    m.query.mockResolvedValueOnce({ rows: [blockedRow] });
    await blockedSlotRepository.update(4, { blocked_date: "2026-12-01", start_time: "10:00", end_time: "12:00", reason: null, is_blocked: false });
    expect(lastParams()).toEqual(["2026-12-01", "10:00", "12:00", null, false, 4]);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await blockedSlotRepository.update(4, { blocked_date: "2026-12-01", start_time: "10:00", end_time: "12:00", reason: null, is_blocked: true })).toBeNull();
  });

  it("patch keeps is_blocked=false and reason=null as real values", async () => {
    m.query.mockResolvedValue({ rows: [blockedRow] });
    await blockedSlotRepository.patch(4, { is_blocked: false, reason: null });
    expect(lastParams()).toContain(false);
    expect(lastParams()).toContain(null);
    expect((lastParams() as unknown[]).at(-1)).toBe(4);
  });

  it("patch with no fields only reads; missing row gives null", async () => {
    m.query.mockResolvedValueOnce({ rows: [blockedRow] });
    await blockedSlotRepository.patch(4, {});
    expect(lastSql()).not.toContain("UPDATE");
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await blockedSlotRepository.patch(4, { reason: "x" })).toBeNull();
  });

  it("delete returns a boolean", async () => {
    m.query.mockResolvedValueOnce({ rowCount: 1 });
    expect(await blockedSlotRepository.delete(4)).toBe(true);
    m.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await blockedSlotRepository.delete(4)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe("priceRuleRepository", () => {
  it("create inserts then reads back; maps day_of_week null to 'Every day'", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ rule_id: "7" }] }).mockResolvedValueOnce({ rows: [ruleRow] });
    const rule = await priceRuleRepository.create({ court_id: 10, day_of_week: null, start_time: "18:00", price: 1500 });
    expect(rule).toMatchObject({ rule_id: 7, day_name: "Every day", start_time: "18:00", price: 1500 });
    expect(params(0)).toEqual([10, null, "18:00", 1500]);
  });

  it.each([
    [0, "Sunday"],
    [3, "Wednesday"],
    [6, "Saturday"],
  ])("maps day_of_week %i to %s", async (day, name) => {
    m.query.mockResolvedValue({ rows: [{ ...ruleRow, day_of_week: day }] });
    expect((await priceRuleRepository.findById(7))?.day_name).toBe(name);
  });

  it("maps duplicates to 409 on create, update and patch", async () => {
    m.query.mockRejectedValue(pgError("23505"));
    const msg = /already|exists|duplicate/i;
    await expect(priceRuleRepository.create({ court_id: 1, day_of_week: null, start_time: "18:00", price: 1 })).rejects.toThrow(msg);
    await expect(priceRuleRepository.update(1, { day_of_week: null, start_time: "18:00", price: 1 })).rejects.toBeInstanceOf(ConflictError);
    await expect(priceRuleRepository.patch(1, { price: 1 })).rejects.toBeInstanceOf(ConflictError);
  });

  it("create throws if the rule cannot be read back", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ rule_id: "7" }] }).mockResolvedValueOnce({ rows: [] });
    await expect(priceRuleRepository.create({ court_id: 10, day_of_week: null, start_time: "18:00", price: 1 })).rejects.toThrow(
      "Price rule not found after insert",
    );
  });

  it("findAll filters and sorts; 'every day' rules sort first when ascending", async () => {
    countAndList("1", [ruleRow]);
    await priceRuleRepository.findAll({ page: 1, limit: 10, court_id: 10, sport_id: 1, day_of_week: 0, sort_by: "day_of_week", order: "asc" });
    expect(countCall()[1]).toEqual([10, 1, 0]);
    expect(String(listCall()[0])).toContain("ASC NULLS FIRST");
  });

  it("findAll sorts every-day rules last when descending", async () => {
    countAndList("0", []);
    await priceRuleRepository.findAll({ page: 1, limit: 10, sort_by: "price", order: "desc" });
    expect(String(listCall()[0])).toContain("DESC NULLS LAST");
  });

  it("update and patch return the re-read rule, or null when the row is missing", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ rule_id: "7" }] }).mockResolvedValueOnce({ rows: [ruleRow] });
    expect((await priceRuleRepository.update(7, { day_of_week: 2, start_time: "18:00", price: 5 }))?.rule_id).toBe(7);
    expect(params(0)).toEqual([2, "18:00", 5, 7]);

    m.query.mockReset();
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await priceRuleRepository.update(7, { day_of_week: 2, start_time: "18:00", price: 5 })).toBeNull();
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await priceRuleRepository.patch(7, { price: 5 })).toBeNull();
  });

  it("patch keeps day_of_week null ('every day') and day 0 (Sunday) as real values", async () => {
    m.query
      .mockResolvedValueOnce({ rows: [{ rule_id: "7" }] })
      .mockResolvedValueOnce({ rows: [ruleRow] });
    await priceRuleRepository.patch(7, { day_of_week: null });
    expect(params(0)).toEqual([null, 7]);

    m.query.mockReset();
    m.query
      .mockResolvedValueOnce({ rows: [{ rule_id: "7" }] })
      .mockResolvedValueOnce({ rows: [ruleRow] });
    await priceRuleRepository.patch(7, { day_of_week: 0, price: 0 });
    expect(params(0)).toEqual([0, 0, 7]);
  });

  it("patch with no fields only reads", async () => {
    m.query.mockResolvedValue({ rows: [ruleRow] });
    await priceRuleRepository.patch(7, {});
    expect(lastSql()).not.toContain("UPDATE");
  });

  it("delete returns a boolean", async () => {
    m.query.mockResolvedValueOnce({ rowCount: 1 });
    expect(await priceRuleRepository.delete(7)).toBe(true);
    m.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await priceRuleRepository.delete(7)).toBe(false);
  });

  describe("bulkUpsert", () => {
    it("upserts all times in one statement and returns the row count", async () => {
      m.query.mockResolvedValue({ rowCount: 3 });
      expect(await priceRuleRepository.bulkUpsert(10, 2, ["06:00", "07:00", "08:00"], 800)).toBe(3);
      expect(m.query).toHaveBeenCalledTimes(1);
      expect(lastSql()).toContain("ON CONFLICT (court_id, COALESCE(day_of_week, -1), start_time)");
      expect(lastParams()).toEqual([10, 2, ["06:00", "07:00", "08:00"], 800]);
    });

    it("does nothing for an empty list", async () => {
      expect(await priceRuleRepository.bulkUpsert(10, null, [], 1)).toBe(0);
      expect(m.query).not.toHaveBeenCalled();
    });

    it("returns 0 when rowCount is null", async () => {
      m.query.mockResolvedValue({ rowCount: null });
      expect(await priceRuleRepository.bulkUpsert(10, null, ["06:00"], 1)).toBe(0);
    });
  });
});

// ---------------------------------------------------------------------------
describe("priceOverrideRepository", () => {
  const input = { court_id: 10, slot_date: "2026-12-25", start_time: "18:00", price: 2500 };

  it("create stores created_by (or null) and maps the row", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ override_id: "9" }] }).mockResolvedValueOnce({ rows: [overrideRow] });
    expect(await priceOverrideRepository.create(input, 1)).toMatchObject({ override_id: 9, start_time: "18:00", price: 2500 });
    expect(params(0)).toEqual([10, "2026-12-25", "18:00", 2500, 1]);

    m.query.mockReset();
    m.query.mockResolvedValueOnce({ rows: [{ override_id: "9" }] }).mockResolvedValueOnce({ rows: [overrideRow] });
    await priceOverrideRepository.create(input);
    expect(params(0)).toEqual([10, "2026-12-25", "18:00", 2500, null]);
  });

  it("maps duplicates to 409 on create, update and patch", async () => {
    m.query.mockRejectedValue(pgError("23505"));
    const msg = "A price override already exists for this court, date and start time";
    await expect(priceOverrideRepository.create(input, 1)).rejects.toThrow(msg);
    await expect(priceOverrideRepository.update(1, { slot_date: "2026-12-25", start_time: "18:00", price: 1 })).rejects.toThrow(msg);
    await expect(priceOverrideRepository.patch(1, { price: 1 })).rejects.toThrow(msg);
  });

  it("findById / findByCourtDateAndTime return the override or null", async () => {
    m.query.mockResolvedValueOnce({ rows: [overrideRow] });
    expect((await priceOverrideRepository.findById(9))?.override_id).toBe(9);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await priceOverrideRepository.findByCourtDateAndTime(10, "2026-12-25", "18:00")).toBeNull();
    expect(lastParams()).toEqual([10, "2026-12-25", "18:00"]);
  });

  it("maps a null created_by to null", async () => {
    m.query.mockResolvedValue({ rows: [{ ...overrideRow, created_by: null }] });
    expect((await priceOverrideRepository.findById(9))?.created_by).toBeNull();
  });

  it("findAll applies every filter", async () => {
    countAndList("1", [overrideRow]);
    await priceOverrideRepository.findAll({
      page: 1, limit: 10, court_id: 10, sport_id: 1, slot_date: "2026-12-25",
      from_date: "2026-12-01", to_date: "2026-12-31", sort_by: "price", order: "desc",
    });
    expect(countCall()[1]).toEqual([10, 1, "2026-12-25", "2026-12-01", "2026-12-31"]);
    expect(String(listCall()[0])).toContain("LIMIT $6 OFFSET $7");
  });

  it("update and patch return the re-read override, or null when missing", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ override_id: "9" }] }).mockResolvedValueOnce({ rows: [overrideRow] });
    expect((await priceOverrideRepository.update(9, { slot_date: "2026-12-25", start_time: "18:00", price: 1 }))?.override_id).toBe(9);

    m.query.mockReset();
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await priceOverrideRepository.update(9, { slot_date: "2026-12-25", start_time: "18:00", price: 1 })).toBeNull();
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await priceOverrideRepository.patch(9, { price: 1 })).toBeNull();
  });

  it("patch builds placeholders for sent fields only (price 0 is kept)", async () => {
    m.query
      .mockResolvedValueOnce({ rows: [{ override_id: "9" }] })
      .mockResolvedValueOnce({ rows: [overrideRow] });
    await priceOverrideRepository.patch(9, { price: 0 });
    expect(params(0)).toEqual([0, 9]);
  });

  it("patch with no fields only reads", async () => {
    m.query.mockResolvedValue({ rows: [overrideRow] });
    await priceOverrideRepository.patch(9, {});
    expect(lastSql()).not.toContain("UPDATE");
  });

  it("delete returns a boolean", async () => {
    m.query.mockResolvedValueOnce({ rowCount: 1 });
    expect(await priceOverrideRepository.delete(9)).toBe(true);
    m.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await priceOverrideRepository.delete(9)).toBe(false);
  });
});
