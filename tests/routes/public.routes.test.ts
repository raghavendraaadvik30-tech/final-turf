import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  query: vi.fn(),
  ensureMissingSlotsForDate: vi.fn(),
  findPublicContact: vi.fn(),
}));

vi.mock("@/server/db/pool", () => ({ pool: { query: m.query } }));
vi.mock("@/server/modules/time-slots/time-slot.repository", () => ({
  timeSlotRepository: { ensureMissingSlotsForDate: m.ensureMissingSlotsForDate },
}));
vi.mock("@/server/modules/public-contact/public-contact.repository", () => ({
  findPublicContact: m.findPublicContact,
}));

import { GET as getClosures } from "@/app/api/public/closures/route";
import { GET as getContact } from "@/app/api/public/contact/route";
import { GET as getSlots } from "@/app/api/public/slots/route";

const get = (path: string) => new NextRequest(new URL(path, "http://localhost:3000"));
const json = async (res: Response) => ({ status: res.status, body: (await res.json()) as Record<string, any>, res });

// 28 Nov 2026, 15:30 IST. Today in IST = 2026-11-28.
const NOW = new Date("2026-11-28T10:00:00Z");

const slotRow = (overrides: Record<string, unknown> = {}) => ({
  slot_id: "1",
  court_id: "10",
  court_type: "court1",
  sport_id: "1",
  sport_name: "Cricket",
  date: "2026-11-29",
  start_time: "18:00:00",
  end_time: "19:00:00",
  calculated_amount: "1200.00",
  is_blocked_by_admin: false,
  is_booked: false,
  is_conflict_unavailable: false,
  blocked_reason: null,
  court_is_available: true,
  is_past: false,
  ...overrides,
});

// Routes the three SQL statements of /api/public/slots
function mockSlotsDb(opts: { closure?: unknown[]; courts?: unknown[]; slots?: unknown[] } = {}) {
  m.query.mockImplementation(async (sql: string) => {
    if (sql.includes("FROM turf_closures")) return { rows: opts.closure ?? [] };
    if (sql.includes("FROM turf_courts")) return { rows: opts.courts ?? [{ court_id: "10" }] };
    if (sql.includes("FROM court_time_slots ts")) return { rows: opts.slots ?? [slotRow()] };
    return { rows: [] };
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.setSystemTime(NOW);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/public/slots", () => {
  describe("date handling", () => {
    it("defaults to today in IST", async () => {
      mockSlotsDb();
      const { body } = await json(await getSlots(get("/api/public/slots")));
      expect(body.data.date).toBe("2026-11-28");
    });

    it("uses the IST date near midnight UTC (20:00 UTC = next day in IST)", async () => {
      vi.setSystemTime(new Date("2026-11-28T20:00:00Z"));
      mockSlotsDb();
      const { body } = await json(await getSlots(get("/api/public/slots")));
      expect(body.data.date).toBe("2026-11-29");
    });

    it("accepts `date` and `slot_date`, with `date` taking priority", async () => {
      mockSlotsDb();
      expect((await json(await getSlots(get("/api/public/slots?slot_date=2026-12-02")))).body.data.date).toBe("2026-12-02");
      expect((await json(await getSlots(get("/api/public/slots?date=2026-12-03&slot_date=2026-12-02")))).body.data.date).toBe("2026-12-03");
    });

    it("rejects a malformed date with 400", async () => {
      const { status, body } = await json(await getSlots(get("/api/public/slots?date=28-11-2026")));
      expect(status).toBe(400);
      expect(body.message).toBe("Validation failed");
    });

    it("rejects an impossible date (2026-02-30) with 400 'Invalid date'", async () => {
      const { status, body } = await json(await getSlots(get("/api/public/slots?date=2026-02-30")));
      expect(status).toBe(400);
      expect(body).toEqual({ success: false, message: "Invalid date" });
    });

    it("returns no slots for a past date and does not touch the database", async () => {
      const { status, body } = await json(await getSlots(get("/api/public/slots?date=2026-11-27")));
      expect(status).toBe(200);
      expect(body.message).toBe("Date is outside the booking window");
      expect(body.data.slots).toEqual([]);
      expect(m.query).not.toHaveBeenCalled();
      expect(m.ensureMissingSlotsForDate).not.toHaveBeenCalled();
    });

    it("allows exactly 60 days ahead and rejects day 61 (no slot generation for arbitrary dates)", async () => {
      mockSlotsDb();
      const last = await json(await getSlots(get("/api/public/slots?date=2027-01-27")));
      expect(last.body.message).toBe("Available slots fetched successfully");

      const tooFar = await json(await getSlots(get("/api/public/slots?date=2027-01-28")));
      expect(tooFar.body.message).toBe("Date is outside the booking window");
      expect(tooFar.body.data.slots).toEqual([]);
    });

    it("sends Cache-Control: no-store on every successful response", async () => {
      mockSlotsDb();
      expect((await getSlots(get("/api/public/slots"))).headers.get("cache-control")).toBe("no-store");
      expect((await getSlots(get("/api/public/slots?date=2020-01-01"))).headers.get("cache-control")).toBe("no-store");
    });
  });

  describe("closures and courts", () => {
    it("reports a closed date with the closure title and returns no slots", async () => {
      mockSlotsDb({ closure: [{ title: "Diwali", closure_type: "Holiday" }] });
      const { body } = await json(await getSlots(get("/api/public/slots")));
      expect(body.message).toBe("Turf is closed on this date");
      expect(body.data).toMatchObject({ is_closed: true, closure_reason: "Diwali", slots: [] });
      expect(m.ensureMissingSlotsForDate).not.toHaveBeenCalled();
    });

    it("falls back to closure_type, then 'Closed by Admin', for the reason", async () => {
      mockSlotsDb({ closure: [{ title: "", closure_type: "Maintenance" }] });
      expect((await json(await getSlots(get("/api/public/slots")))).body.data.closure_reason).toBe("Maintenance");
      mockSlotsDb({ closure: [{ title: "", closure_type: "" }] });
      expect((await json(await getSlots(get("/api/public/slots")))).body.data.closure_reason).toBe("Closed by Admin");
    });

    it("returns an empty list when there are no courts", async () => {
      mockSlotsDb({ courts: [] });
      const { body } = await json(await getSlots(get("/api/public/slots")));
      expect(body.data.slots).toEqual([]);
      expect(m.ensureMissingSlotsForDate).not.toHaveBeenCalled();
    });

    it("looks up one court for court_id, courts of a sport for sport_id, otherwise all courts", async () => {
      mockSlotsDb();
      await getSlots(get("/api/public/slots?court_id=7"));
      let sql = m.query.mock.calls.map((c) => String(c[0])).find((s) => s.includes("FROM turf_courts"))!;
      expect(sql).toContain("WHERE court_id = $1");

      m.query.mockClear();
      await getSlots(get("/api/public/slots?sport_id=2"));
      sql = m.query.mock.calls.map((c) => String(c[0])).find((s) => s.includes("FROM turf_courts"))!;
      expect(sql).toContain("WHERE sport_id = $1");

      m.query.mockClear();
      await getSlots(get("/api/public/slots"));
      sql = m.query.mock.calls.map((c) => String(c[0])).find((s) => s.includes("FROM turf_courts"))!;
      expect(sql).not.toContain("WHERE");
      expect(sql).toContain("LIMIT 50");
    });

    it("creates missing slots for the found courts and date before reading", async () => {
      mockSlotsDb({ courts: [{ court_id: "10" }, { court_id: "11" }] });
      await getSlots(get("/api/public/slots"));
      expect(m.ensureMissingSlotsForDate).toHaveBeenCalledWith([10, 11], "2026-11-28");
    });

    it("rejects non-numeric court_id / sport_id with 400", async () => {
      expect((await getSlots(get("/api/public/slots?court_id=abc"))).status).toBe(400);
      expect((await getSlots(get("/api/public/slots?sport_id=-1"))).status).toBe(400);
    });
  });

  describe("slot mapping", () => {
    const fetchOne = async (overrides: Record<string, unknown>) => {
      mockSlotsDb({ slots: [slotRow(overrides)] });
      const { body } = await json(await getSlots(get("/api/public/slots?date=2026-11-29")));
      return body.data.slots[0] as Record<string, any>;
    };

    it("maps a bookable slot (numbers, HH:MM times, price)", async () => {
      expect(await fetchOne({})).toEqual({
        slot_id: 1,
        court_id: 10,
        court_type: "court1",
        sport_id: 1,
        sport_name: "Cricket",
        date: "2026-11-29",
        start_time: "18:00",
        end_time: "19:00",
        amount: 1200,
        is_available: true,
        is_past: false,
        is_booked: false,
        is_conflict_unavailable: false,
        is_blocked: false,
        blocked_reason: null,
      });
    });

    it.each([
      ["is_past", { is_past: true }],
      ["booked", { is_booked: true }],
      ["conflict with another court", { is_conflict_unavailable: true }],
      ["blocked by admin", { is_blocked_by_admin: true, blocked_reason: "Rain" }],
      ["court not available", { court_is_available: false }],
    ])("is not available when %s", async (_name, overrides) => {
      const slot = await fetchOne(overrides);
      expect(slot.is_available).toBe(false);
    });

    it("flags is_blocked when the court itself is unavailable", async () => {
      expect((await fetchOne({ court_is_available: false })).is_blocked).toBe(true);
    });

    it.each([null, "0", 0, "0.00"])("is unbookable with amount null when the price is %j", async (calculated_amount) => {
      const slot = await fetchOne({ calculated_amount });
      expect(slot.amount).toBeNull();
      expect(slot.is_available).toBe(false);
    });

    it("keeps the blocked_reason", async () => {
      expect((await fetchOne({ is_blocked_by_admin: true, blocked_reason: "Rain" })).blocked_reason).toBe("Rain");
    });

    it("passes court ids as a single array parameter (no string interpolation)", async () => {
      mockSlotsDb({ courts: [{ court_id: "10" }, { court_id: "11" }] });
      await getSlots(get("/api/public/slots?date=2026-11-29"));
      const call = m.query.mock.calls.find((c) => String(c[0]).includes("FROM court_time_slots ts"))!;
      expect(call[1]).toEqual(["2026-11-29", [10, 11]]);
    });
  });

  it("returns 500 without details when the database fails", async () => {
    m.query.mockRejectedValue(new Error("password=secret"));
    const { status, body } = await json(await getSlots(get("/api/public/slots")));
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("secret");
  });
});

describe("GET /api/public/closures", () => {
  it("returns all closures when no turf_id is given", async () => {
    m.query.mockResolvedValue({
      rows: [{ closure_id: "3", closure_date: "2026-12-25", closure_type: "Holiday", title: "Xmas", description: null }],
    });
    const { status, body } = await json(await getClosures(get("/api/public/closures")));
    expect(status).toBe(200);
    expect(body.data.closures).toEqual([
      { closure_id: 3, closure_date: "2026-12-25", closure_type: "Holiday", title: "Xmas", description: null },
    ]);
    expect(String(m.query.mock.calls[0][0])).not.toContain("WHERE");
    expect(m.query.mock.calls[0][1]).toEqual([]);
  });

  it("filters by turf_id using a bound parameter", async () => {
    m.query.mockResolvedValue({ rows: [] });
    await getClosures(get("/api/public/closures?turf_id=abc'%20OR%201=1"));
    expect(String(m.query.mock.calls[0][0])).toContain("WHERE turf_id = $1");
    expect(m.query.mock.calls[0][1]).toEqual(["abc' OR 1=1"]);
  });

  it("maps database errors through the central handler", async () => {
    m.query.mockRejectedValue(Object.assign(new Error("bad uuid"), { code: "22P02" }));
    expect((await getClosures(get("/api/public/closures?turf_id=x"))).status).toBe(400);
  });
});

describe("GET /api/public/contact", () => {
  it("returns the first turf's contact details", async () => {
    const contact = { email: "a@b.in", contact_number: "9876543210", location: "Pune" };
    m.findPublicContact.mockResolvedValue(contact);
    const { status, body } = await json(await getContact());
    expect(status).toBe(200);
    expect(body).toEqual({ success: true, data: contact });
  });

  it("returns data null when no turf exists", async () => {
    m.findPublicContact.mockResolvedValue(null);
    expect((await json(await getContact())).body).toEqual({ success: true, data: null });
  });

  it("returns 500 with a generic message on failure", async () => {
    m.findPublicContact.mockRejectedValue(new Error("db"));
    const { status, body } = await json(await getContact());
    expect(status).toBe(500);
    expect(body).toEqual({ success: false, message: "Failed to load contact details" });
  });
});
