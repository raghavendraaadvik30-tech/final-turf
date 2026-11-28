import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/server/db/pool", () => ({ pool: { query: m.query } }));

import { ConflictError } from "@/server/lib/errors";
import { dashboardRepository } from "@/server/modules/dashboard/dashboard.repository";
import { timeSlotRepository } from "@/server/modules/time-slots/time-slot.repository";
import { pgError } from "../helpers/pg";

const D = new Date("2026-01-01T00:00:00Z");

const slotRow = (overrides: Record<string, unknown> = {}) => ({
  slot_id: "5",
  court_id: "10",
  court_type: "court1",
  sport_id: "1",
  sport_name: "Cricket",
  slot_date: "2026-12-01",
  start_time: "06:00:00",
  end_time: "07:00:00",
  amount: "500.00",
  is_available: true,
  blocked_reason: null,
  is_booked: false,
  is_conflict_unavailable: false,
  created_at: D,
  updated_at: D,
  ...overrides,
});

const sqlAt = (i: number) => String(m.query.mock.calls[i][0]);
const paramsAt = (i: number) => m.query.mock.calls[i][1];
const lastSql = () => String(m.query.mock.calls.at(-1)![0]);
const lastParams = () => m.query.mock.calls.at(-1)![1];

beforeEach(() => {
  vi.resetAllMocks();
});

describe("timeSlotRepository", () => {
  describe("mapping", () => {
    it("converts strings to numbers, trims times to HH:MM and coerces flags", async () => {
      m.query.mockResolvedValue({ rows: [slotRow({ is_booked: 1, is_conflict_unavailable: null })] });
      expect(await timeSlotRepository.findById(5)).toMatchObject({
        slot_id: 5,
        court_id: 10,
        sport_id: 1,
        start_time: "06:00",
        end_time: "07:00",
        amount: 500,
        is_booked: true,
        is_conflict_unavailable: false,
      });
    });

    it("findById returns null when missing", async () => {
      m.query.mockResolvedValue({ rows: [] });
      expect(await timeSlotRepository.findById(5)).toBeNull();
    });

    it("findByCourtDateAndTime passes parameters in order", async () => {
      m.query.mockResolvedValue({ rows: [slotRow()] });
      await timeSlotRepository.findByCourtDateAndTime(10, "2026-12-01", "06:00");
      expect(lastParams()).toEqual([10, "2026-12-01", "06:00"]);
    });
  });

  describe("calculatePrice", () => {
    it("returns the calculated price", async () => {
      m.query.mockResolvedValue({ rows: [{ calculated_price: "1500.00" }] });
      expect(await timeSlotRepository.calculatePrice(10, "2026-12-25", "18:00")).toBe(1500);
      expect(lastParams()).toEqual([10, "2026-12-25", "18:00"]);
    });

    it("resolves override first, then day rule, then every-day rule, then 0", async () => {
      m.query.mockResolvedValue({ rows: [{ calculated_price: "0" }] });
      await timeSlotRepository.calculatePrice(10, "2026-12-25", "18:00");
      const s = lastSql();
      const order = [s.indexOf("slot_price_overrides"), s.indexOf("pr.day_of_week = EXTRACT"), s.indexOf("pr.day_of_week IS NULL")];
      expect(order.every((i) => i >= 0)).toBe(true);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    it("returns 0 when there is no row", async () => {
      m.query.mockResolvedValue({ rows: [] });
      expect(await timeSlotRepository.calculatePrice(10, "2026-12-25", "18:00")).toBe(0);
    });
  });

  describe("create", () => {
    const input = { court_id: 10, slot_date: "2026-12-01", start_time: "06:00", end_time: "07:00", amount: 500 };

    it("inserts with defaults (available, no reason) and reads back", async () => {
      m.query.mockResolvedValueOnce({ rows: [{ slot_id: "5" }] }).mockResolvedValueOnce({ rows: [slotRow()] });
      await timeSlotRepository.create(input as never);
      expect(paramsAt(0)).toEqual([10, "2026-12-01", "06:00", "07:00", 500, true, null]);
    });

    it("honours explicit is_available=false and blocked_reason", async () => {
      m.query.mockResolvedValueOnce({ rows: [{ slot_id: "5" }] }).mockResolvedValueOnce({ rows: [slotRow()] });
      await timeSlotRepository.create({ ...input, is_available: false, blocked_reason: "Rain" } as never);
      expect(paramsAt(0)).toEqual([10, "2026-12-01", "06:00", "07:00", 500, false, "Rain"]);
    });

    it("maps a duplicate (court, date, time) to 409", async () => {
      m.query.mockRejectedValue(pgError("23505"));
      await expect(timeSlotRepository.create(input as never)).rejects.toThrow(
        new ConflictError("Time slot already exists for this court, date and time"),
      );
    });

    it("rethrows other errors and fails if the row cannot be read back", async () => {
      m.query.mockRejectedValueOnce(new Error("x"));
      await expect(timeSlotRepository.create(input as never)).rejects.toThrow("x");
      m.query.mockResolvedValueOnce({ rows: [{ slot_id: "5" }] }).mockResolvedValueOnce({ rows: [] });
      await expect(timeSlotRepository.create(input as never)).rejects.toThrow("Time slot not found after insert");
    });
  });

  describe("findAll", () => {
    const countAndList = (count: string, rows: unknown[]) =>
      m.query.mockImplementation(async (s: string) => (s.includes("COUNT(*)") ? { rows: [{ count }] } : { rows }));

    it("applies every filter with ordered placeholders", async () => {
      countAndList("1", [slotRow()]);
      const res = await timeSlotRepository.findAll({
        page: 2, limit: 50, court_id: 10, sport_id: 1, slot_date: "2026-12-01",
        from_date: "2026-12-01", to_date: "2026-12-31", is_available: true,
        sort_by: "amount", order: "desc",
      });
      expect(res.total).toBe(1);
      const count = m.query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;
      expect(count[1]).toEqual([10, 1, "2026-12-01", "2026-12-01", "2026-12-31", true]);
      const list = m.query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
      expect(String(list[0])).toContain("ORDER BY ts.slot_date ASC, ts.amount DESC, ts.slot_id ASC");
      expect(list[1]).toEqual([10, 1, "2026-12-01", "2026-12-01", "2026-12-31", true, 50, 50]);
    });

    it("has no WHERE without filters", async () => {
      countAndList("0", []);
      await timeSlotRepository.findAll({ page: 1, limit: 100, sort_by: "start_time", order: "asc" });
      expect(String(m.query.mock.calls[0][0])).not.toContain("WHERE");
    });

    it("keeps is_available=false as a filter (not dropped as falsy)", async () => {
      countAndList("0", []);
      await timeSlotRepository.findAll({ page: 1, limit: 100, is_available: false, sort_by: "start_time", order: "asc" });
      const count = m.query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;
      expect(count[1]).toEqual([false]);
    });
  });

  describe("patch", () => {
    const withBookings = (n: number) => m.query.mockResolvedValueOnce({ rows: [{ count: String(n) }] });

    it("409 when changing the price of a booked slot", async () => {
      withBookings(1);
      await expect(timeSlotRepository.patch(5, { amount: 100 })).rejects.toThrow(
        "Cannot modify price of an already booked slot",
      );
      expect(m.query).toHaveBeenCalledTimes(1);
    });

    it("409 when blocking a booked slot", async () => {
      withBookings(1);
      await expect(timeSlotRepository.patch(5, { is_available: false })).rejects.toThrow(
        "Cannot block an already booked slot",
      );
    });

    it("allows setting is_available=true or a blocked_reason on a booked slot", async () => {
      withBookings(1);
      m.query.mockResolvedValueOnce({ rows: [{ slot_id: "5" }] }).mockResolvedValueOnce({ rows: [slotRow()] });
      await expect(timeSlotRepository.patch(5, { is_available: true })).resolves.toBeDefined();
    });

    it("updates only the sent columns on an unbooked slot (amount 0 and false are kept)", async () => {
      withBookings(0);
      m.query.mockResolvedValueOnce({ rows: [{ slot_id: "5" }] }).mockResolvedValueOnce({ rows: [slotRow()] });
      await timeSlotRepository.patch(5, { amount: 0, is_available: false, blocked_reason: null });
      expect(sqlAt(1)).toContain("amount = $1, is_available = $2, blocked_reason = $3");
      expect(sqlAt(1)).toContain("WHERE slot_id = $4");
      expect(paramsAt(1)).toEqual([0, false, null, 5]);
    });

    it("returns the current slot when there is nothing to change", async () => {
      withBookings(0);
      m.query.mockResolvedValueOnce({ rows: [slotRow()] });
      await timeSlotRepository.patch(5, {});
      expect(lastSql()).not.toContain("UPDATE");
    });

    it("returns null when the slot does not exist", async () => {
      withBookings(0);
      m.query.mockResolvedValueOnce({ rows: [] });
      expect(await timeSlotRepository.patch(5, { amount: 1 })).toBeNull();
    });
  });

  describe("recalculateFutureUnbookedSlots", () => {
    it("only touches future slots without active bookings", async () => {
      m.query.mockResolvedValue({ rowCount: 4 });
      expect(await timeSlotRepository.recalculateFutureUnbookedSlots(10)).toBe(4);
      expect(lastSql()).toContain("(NOW() AT TIME ZONE 'Asia/Kolkata')::DATE");
      expect(lastSql()).toContain("b.booking_status <> 'Cancelled'");
      expect(lastParams()).toEqual([10]);
    });

    it("adds date, time and weekday filters as numbered parameters", async () => {
      m.query.mockResolvedValue({ rowCount: 1 });
      await timeSlotRepository.recalculateFutureUnbookedSlots(10, { slotDate: "2026-12-25", startTime: "18:00", dayOfWeek: 5 });
      expect(lastParams()).toEqual([10, "2026-12-25", "18:00", 5]);
      expect(lastSql()).toContain("ts.slot_date = $2::DATE");
      expect(lastSql()).toContain("ts.start_time = $3::TIME");
      expect(lastSql()).toContain("EXTRACT(DOW FROM ts.slot_date)::SMALLINT = $4");
    });

    it("filters by Sunday (dayOfWeek 0), which is falsy", async () => {
      m.query.mockResolvedValue({ rowCount: 1 });
      await timeSlotRepository.recalculateFutureUnbookedSlots(10, { dayOfWeek: 0 });
      expect(lastParams()).toEqual([10, 0]);
    });

    it("uses override > day rule > every-day rule > 0, in that order", async () => {
      m.query.mockResolvedValue({ rowCount: 0 });
      await timeSlotRepository.recalculateFutureUnbookedSlots(10);
      const s = lastSql();
      const order = [s.indexOf("slot_price_overrides"), s.indexOf("pr.day_of_week = EXTRACT"), s.indexOf("pr.day_of_week IS NULL")];
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(order.every((i) => i >= 0)).toBe(true);
    });

    it("returns 0 when rowCount is null", async () => {
      m.query.mockResolvedValue({ rowCount: null });
      expect(await timeSlotRepository.recalculateFutureUnbookedSlots(10)).toBe(0);
    });
  });

  describe("upsertGeneratedSlot", () => {
    it("never overwrites the price of a booked slot", async () => {
      m.query.mockResolvedValueOnce({ rows: [{ slot_id: "5" }] }).mockResolvedValueOnce({ rows: [slotRow()] });
      await timeSlotRepository.upsertGeneratedSlot(10, "2026-12-01", "06:00", "07:00", 500);
      expect(sqlAt(0)).toContain("ON CONFLICT (court_id, slot_date, start_time)");
      expect(sqlAt(0)).toContain("THEN court_time_slots.amount");
      expect(paramsAt(0)).toEqual([10, "2026-12-01", "06:00", "07:00", 500]);
    });

    it("throws when the slot cannot be read back", async () => {
      m.query.mockResolvedValueOnce({ rows: [{ slot_id: "5" }] }).mockResolvedValueOnce({ rows: [] });
      await expect(timeSlotRepository.upsertGeneratedSlot(10, "d", "s", "e", 1)).rejects.toThrow("Slot not found after upsert");
    });
  });

  describe("ensureMissingSlotsForDate", () => {
    it("does nothing for an empty court list", async () => {
      await timeSlotRepository.ensureMissingSlotsForDate([], "2026-12-01");
      expect(m.query).not.toHaveBeenCalled();
    });

    it("creates 06:00-22:00 slots only for courts that have none, without overwriting", async () => {
      m.query.mockResolvedValue({ rows: [] });
      await timeSlotRepository.ensureMissingSlotsForDate([10, 11], "2026-12-01");
      expect(lastSql()).toContain("generate_series(6, 21)");
      expect(lastSql()).toContain("WHERE NOT EXISTS");
      expect(lastSql()).toContain("ON CONFLICT (court_id, slot_date, start_time) DO NOTHING");
      expect(lastParams()).toEqual([[10, 11], "2026-12-01"]);
    });
  });

  describe("generateRangeBatch", () => {
    it("generates in one statement and returns the row count", async () => {
      m.query.mockResolvedValue({ rowCount: 112 });
      expect(await timeSlotRepository.generateRangeBatch(10, "2026-12-01", "2026-12-07", 6, 22)).toBe(112);
      expect(m.query).toHaveBeenCalledTimes(1);
      expect(lastParams()).toEqual([10, "2026-12-01", "2026-12-07", 6, 22]);
    });

    it("keeps the price of booked slots on re-generation", async () => {
      m.query.mockResolvedValue({ rowCount: 0 });
      await timeSlotRepository.generateRangeBatch(10, "2026-12-01", "2026-12-07", 6, 22);
      expect(lastSql()).toContain("THEN court_time_slots.amount");
      expect(lastSql()).toContain("b.booking_status <> 'Cancelled'");
    });

    it("returns 0 when rowCount is null", async () => {
      m.query.mockResolvedValue({ rowCount: null });
      expect(await timeSlotRepository.generateRangeBatch(10, "a", "b", 6, 22)).toBe(0);
    });
  });
});

describe("dashboardRepository", () => {
  it("getTotalUsers returns a number (and 0 for no row)", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ total_users: "42" }] });
    expect(await dashboardRepository.getTotalUsers()).toBe(42);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await dashboardRepository.getTotalUsers()).toBe(0);
  });

  it("getKpis excludes cancelled bookings and uses the date range", async () => {
    m.query.mockResolvedValue({
      rows: [{ total_bookings: "7", booked_time_slots: "6", total_revenue: "8400.5", pending_payments: "1200" }],
    });
    expect(await dashboardRepository.getKpis("2026-12-01", "2026-12-07")).toEqual({
      total_bookings: 7,
      booked_time_slots: 6,
      total_revenue: 8400.5,
      pending_payments: 1200,
    });
    expect(lastSql()).toContain("booking_status <> 'Cancelled'");
    expect(lastParams()).toEqual(["2026-12-01", "2026-12-07"]);
  });

  it("getKpis returns zeros when there is no row", async () => {
    m.query.mockResolvedValue({ rows: [] });
    expect(await dashboardRepository.getKpis("a", "b")).toEqual({
      total_bookings: 0,
      booked_time_slots: 0,
      total_revenue: 0,
      pending_payments: 0,
    });
  });

  it("getDailyBookings and getSportsBookings return the rows and exclude cancelled bookings", async () => {
    const daily = [{ booking_date: "2026-12-01", sport_name: "cricket", booking_count: 2 }];
    m.query.mockResolvedValueOnce({ rows: daily });
    expect(await dashboardRepository.getDailyBookings("2026-12-01", "2026-12-07")).toBe(daily);
    expect(lastSql()).toContain("b.booking_status <> 'Cancelled'");

    const sports = [{ sport_id: "1", sport_name: "Cricket", booking_count: 2 }];
    m.query.mockResolvedValueOnce({ rows: sports });
    expect(await dashboardRepository.getSportsBookings("2026-12-01", "2026-12-07")).toBe(sports);
    // LEFT JOIN so sports without bookings still appear with a count of 0
    expect(lastSql()).toContain("LEFT JOIN bookings b");
    expect(lastParams()).toEqual(["2026-12-01", "2026-12-07"]);
  });
});
