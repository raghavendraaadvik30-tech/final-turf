import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/server/db/pool", () => ({ pool: { query: m.query } }));

import { blockSlots, unblockSlots } from "@/server/modules/time-slots/slot-sync";

beforeEach(() => {
  vi.resetAllMocks();
  m.query.mockResolvedValue({ rows: [] });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const sqlOf = () => String(m.query.mock.calls[0][0]);
const paramsOf = () => m.query.mock.calls[0][1];

describe("blockSlots", () => {
  it("blocks a whole date with [reason, date] and no time window", async () => {
    await blockSlots("Holiday", "2026-12-25");
    expect(paramsOf()).toEqual(["Holiday", "2026-12-25"]);
    expect(sqlOf()).toContain("is_available = FALSE");
    expect(sqlOf()).toContain("blocked_reason = $1");
    expect(sqlOf()).not.toContain("start_time <");
  });

  it("limits the update to a time window using an overlap test", async () => {
    await blockSlots("Rain", "2026-12-01", "10:00", "12:00");
    expect(paramsOf()).toEqual(["Rain", "2026-12-01", "10:00", "12:00"]);
    expect(sqlOf()).toContain("start_time < $4::TIME AND end_time > $3::TIME");
  });

  it("never touches slots that have an active (non-cancelled) booking", async () => {
    await blockSlots("Holiday", "2026-12-25");
    expect(sqlOf()).toContain("b.booking_status <> 'Cancelled'");
    expect(sqlOf()).toContain("NOT EXISTS");
  });

  it("treats a half-specified window (only start) as a whole-day block", async () => {
    await blockSlots("x", "2026-12-01", "10:00");
    expect(paramsOf()).toEqual(["x", "2026-12-01"]);
  });

  it("swallows database errors and logs them", async () => {
    m.query.mockRejectedValue(new Error("db down"));
    await expect(blockSlots("x", "2026-12-01")).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith("[slot-sync] blockSlots failed:", expect.any(Error));
  });
});

describe("unblockSlots", () => {
  it("restores a whole date with [date]", async () => {
    await unblockSlots("2026-12-25");
    expect(paramsOf()).toEqual(["2026-12-25"]);
    expect(sqlOf()).toContain("is_available = TRUE");
    expect(sqlOf()).toContain("blocked_reason = NULL");
  });

  it("limits the update to a time window", async () => {
    await unblockSlots("2026-12-01", "10:00", "12:00");
    expect(paramsOf()).toEqual(["2026-12-01", "10:00", "12:00"]);
    expect(sqlOf()).toContain("start_time < $3::TIME AND end_time > $2::TIME");
  });

  it("only restores slots that were blocked, and never booked ones", async () => {
    await unblockSlots("2026-12-25");
    expect(sqlOf()).toContain("blocked_reason IS NOT NULL");
    expect(sqlOf()).toContain("b.booking_status <> 'Cancelled'");
  });

  it("keeps slots blocked when another closure or active blocked slot still covers them", async () => {
    await unblockSlots("2026-12-25");
    expect(sqlOf()).toContain("FROM turf_closures tc");
    expect(sqlOf()).toContain("FROM turf_blocked_slots tbs");
    expect(sqlOf()).toContain("tbs.is_blocked = TRUE");
    expect(sqlOf()).toContain("tbs.start_time < court_time_slots.end_time");
  });

  it("swallows database errors and logs them", async () => {
    m.query.mockRejectedValue(new Error("db down"));
    await expect(unblockSlots("2026-12-01")).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith("[slot-sync] unblockSlots failed:", expect.any(Error));
  });
});
