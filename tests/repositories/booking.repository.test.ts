import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ connect: vi.fn(), query: vi.fn() }));
vi.mock("@/server/db/pool", () => ({ pool: { connect: m.connect, query: m.query } }));

import { AppError, ConflictError, NotFoundError } from "@/server/lib/errors";
import { bookingRepository } from "@/server/modules/bookings/booking.repository";
import { callsMatching, makeClient, pgError, statements, type PgRule } from "../helpers/pg";

// ---- test data -------------------------------------------------------------

const slotRow = (overrides: Record<string, unknown> = {}) => ({
  slot_id: "500",
  court_id: "10",
  slot_date: "2026-12-01",
  start_time: "18:00:00",
  end_time: "19:00:00",
  amount: "1200.00",
  is_available: true,
  court_is_available: true,
  is_past: false,
  court_type: "court1",
  sport_id: "1",
  ...overrides,
});

const bookingRow = (overrides: Record<string, unknown> = {}) => ({
  booking_id: "100",
  slot_id: "500",
  court_id: "10",
  court_name: "Court 1",
  court_type: "court1",
  sport_name: "Cricket",
  user_id: "2",
  user_name: "Ravi",
  phone_number: "9876543210",
  booking_date: "2026-12-01",
  start_time: "18:00:00",
  end_time: "19:00:00",
  total_amount: "1200.00",
  amount_paid: "0.00",
  payment_type: "full",
  payment_status: "Pending",
  booking_status: "Pending",
  utr_number: "123456789012",
  payment_rejection_reason: null,
  cancelled_at: null,
  cancel_reason: null,
  created_at: new Date("2026-11-28T10:00:00Z"),
  updated_at: new Date("2026-11-28T10:00:00Z"),
  ...overrides,
});

const input = {
  slot_id: 500,
  user_name: "  Ravi  ",
  phone_number: " 9876543210 ",
  payment_type: "full" as const,
  utr_number: " 123456789012 ",
};

// Rules for a booking that succeeds. Tests override single rules via `with`.
function createRules(extra: PgRule[] = []): PgRule[] {
  return [
    ...extra,
    { match: "SELECT TO_CHAR(slot_date", result: { rows: [{ slot_date: "2026-12-01", start_time: "18:00:00" }] } },
    { match: "FOR UPDATE OF ts", result: { rows: [slotRow()] } },
    { match: "FROM turf_closures", result: { rows: [] } },
    { match: "FROM turf_blocked_slots", result: { rows: [] } },
    { match: "SELECT b.booking_id, c.court_type", result: { rows: [] } },
    { match: "WHERE utr_number", result: { rows: [] } },
    { match: "INSERT INTO bookings", result: { rows: [{ booking_id: "100" }] } },
  ];
}

function useClient(rules: PgRule[]) {
  const client = makeClient(rules);
  m.connect.mockResolvedValue(client);
  return client;
}

beforeEach(() => {
  vi.resetAllMocks();
  m.query.mockResolvedValue({ rows: [bookingRow()] }); // findById after COMMIT
});

// ---- createWithTransaction -------------------------------------------------

describe("createWithTransaction", () => {
  it("creates a Pending booking with amount_paid 0 and marks the slot unavailable", async () => {
    const client = useClient(createRules());
    const booking = await bookingRepository.createWithTransaction(input, 2);

    expect(booking).toMatchObject({
      booking_id: 100,
      court_id: 10,
      start_time: "18:00",
      end_time: "19:00",
      total_amount: 1200,
      balance_amount: 1200,
    });

    const [, params] = callsMatching(client, "INSERT INTO bookings")[0];
    expect(params).toEqual([
      500, 10, 2, "Ravi", "9876543210", "2026-12-01", "18:00:00", "19:00:00",
      1200, 0, "full", "Pending", "Pending", "123456789012",
    ]);
    expect(callsMatching(client, "UPDATE court_time_slots")).toHaveLength(1);

    const sql = statements(client);
    expect(sql[0]).toBe("BEGIN");
    expect(sql).toContain("COMMIT");
    expect(sql).not.toContain("ROLLBACK");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("serializes concurrent bookings with an advisory lock on date and time", async () => {
    const client = useClient(createRules());
    await bookingRepository.createWithTransaction(input, 2);
    const [, params] = callsMatching(client, "pg_advisory_xact_lock")[0];
    expect(params).toEqual(["2026-12-01", "18:00:00"]);
  });

  it("stores user_id null for a guest booking", async () => {
    const client = useClient(createRules());
    await bookingRepository.createWithTransaction(input);
    const [, params] = callsMatching(client, "INSERT INTO bookings")[0];
    expect((params as unknown[])[2]).toBeNull();
  });

  it("falls back to 'full' payment when payment_type is missing", async () => {
    const client = useClient(createRules());
    await bookingRepository.createWithTransaction(
      { ...input, payment_type: undefined } as never,
      2,
    );
    const [, params] = callsMatching(client, "INSERT INTO bookings")[0];
    expect((params as unknown[])[10]).toBe("full");
  });

  describe("slot validation", () => {
    it("404 when the slot does not exist (metadata lookup)", async () => {
      const client = useClient([{ match: "SELECT TO_CHAR(slot_date", result: { rows: [] } }]);
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toBeInstanceOf(NotFoundError);
      expect(statements(client)).toContain("ROLLBACK");
      expect(client.release).toHaveBeenCalledTimes(1);
    });

    it("404 when the slot disappears before the row lock", async () => {
      useClient(createRules([{ match: "FOR UPDATE OF ts", result: { rows: [] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toBeInstanceOf(NotFoundError);
    });

    it("409 when the slot start time has already passed", async () => {
      useClient(createRules([{ match: "FOR UPDATE OF ts", result: { rows: [slotRow({ is_past: true })] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This time slot has already started or passed and cannot be booked",
      );
    });

    it("409 when the court is not available", async () => {
      useClient(createRules([{ match: "FOR UPDATE OF ts", result: { rows: [slotRow({ court_is_available: false })] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This court is currently not available for booking",
      );
    });

    it("409 when the slot is blocked or already taken", async () => {
      useClient(createRules([{ match: "FOR UPDATE OF ts", result: { rows: [slotRow({ is_available: false })] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This time slot is blocked or unavailable for booking",
      );
    });

    it("409 when the whole date is closed, including the closure title", async () => {
      useClient(createRules([{ match: "FROM turf_closures", result: { rows: [{ title: "Diwali" }] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This date is blocked (Diwali) and cannot be booked",
      );
    });

    it("uses 'Closed by Admin' when the closure has no title", async () => {
      useClient(createRules([{ match: "FROM turf_closures", result: { rows: [{ title: "" }] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This date is blocked (Closed by Admin) and cannot be booked",
      );
    });

    it("409 when an admin blocked slot covers the time, including the reason", async () => {
      useClient(createRules([{ match: "FROM turf_blocked_slots", result: { rows: [{ reason: "Rain" }] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This slot is blocked by admin (Rain)",
      );
    });

    it("uses 'Maintenance' when the blocked slot has no reason", async () => {
      useClient(createRules([{ match: "FROM turf_blocked_slots", result: { rows: [{ reason: null }] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This slot is blocked by admin (Maintenance)",
      );
    });

    it("checks the blocked-slot overlap with the slot's own start and end time", async () => {
      const client = useClient(createRules());
      await bookingRepository.createWithTransaction(input, 2);
      const [, params] = callsMatching(client, "FROM turf_blocked_slots")[0];
      expect(params).toEqual(["2026-12-01", "18:00:00", "19:00:00"]);
    });
  });

  describe("court conflict rules (Court 1 + Court 2 = Combined)", () => {
    const active = (...types: string[]) => ({
      match: "SELECT b.booking_id, c.court_type",
      result: {
        rows: types.map((court_type, i) => ({
          booking_id: String(i + 1),
          court_type,
          sport_id: "1",
          sport_name: "Cricket",
        })),
      },
    });
    const forCourt = (court_type: string) => ({
      match: "FOR UPDATE OF ts",
      result: { rows: [slotRow({ court_type })] },
    });

    it.each([
      ["combined", ["combined"], "This slot has already been booked by another customer"],
      ["combined", ["court1"], "This Combined Court slot cannot be booked because Court 1 is already booked"],
      ["combined", ["court2"], "This Combined Court slot cannot be booked because Court 2 is already booked"],
      ["court1", ["combined"], "This slot cannot be booked because the Combined Court is already booked"],
      ["court1", ["court1"], "This time slot for Court 1 has already been booked by another customer"],
      ["court2", ["combined"], "This slot cannot be booked because the Combined Court is already booked"],
      ["court2", ["court2"], "This time slot for Court 2 has already been booked by another customer"],
    ])("%s is rejected when %j is already booked", async (court_type, existing, message) => {
      const client = useClient(createRules([forCourt(court_type), active(...existing)]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(message);
      expect(callsMatching(client, "INSERT INTO bookings")).toHaveLength(0);
      expect(statements(client)).toContain("ROLLBACK");
    });

    it.each([
      ["court1", ["court2"]],
      ["court2", ["court1"]],
      ["court1", []],
      ["court2", []],
      ["combined", []],
    ])("%s is allowed when %j is already booked", async (court_type, existing) => {
      useClient(createRules([forCourt(court_type), active(...existing)]));
      await expect(bookingRepository.createWithTransaction(input, 2)).resolves.toBeDefined();
    });
  });

  describe("payment validation", () => {
    it.each(["advance", "full"] as const)("400 when UTR is missing for %s", async (payment_type) => {
      useClient(createRules());
      await expect(
        bookingRepository.createWithTransaction({ ...input, payment_type, utr_number: undefined }, 2),
      ).rejects.toMatchObject({ statusCode: 400, message: "12-digit UTR is required for UPI payments" });
    });

    it("400 when UTR is only whitespace", async () => {
      useClient(createRules());
      await expect(
        bookingRepository.createWithTransaction({ ...input, utr_number: "   " }, 2),
      ).rejects.toBeInstanceOf(AppError);
    });

    it("409 when the UTR was already used", async () => {
      useClient(createRules([{ match: "WHERE utr_number", result: { rows: [{ booking_id: "7" }] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This UTR number has already been used for another booking",
      );
    });

    it("looks up the trimmed UTR", async () => {
      const client = useClient(createRules());
      await bookingRepository.createWithTransaction(input, 2);
      expect(callsMatching(client, "WHERE utr_number")[0][1]).toEqual(["123456789012"]);
    });

    it("pay_at_turf needs no UTR, skips the UTR check and stores null", async () => {
      const client = useClient(createRules());
      await bookingRepository.createWithTransaction(
        { ...input, payment_type: "pay_at_turf", utr_number: "123456789012" },
        2,
      );
      expect(callsMatching(client, "WHERE utr_number")).toHaveLength(0);
      const [, params] = callsMatching(client, "INSERT INTO bookings")[0];
      expect((params as unknown[])[13]).toBeNull();
    });

    it.each(["0", "0.00", "-5"])("400 when the slot price is %s (not configured)", async (amount) => {
      useClient(createRules([{ match: "FOR UPDATE OF ts", result: { rows: [slotRow({ amount })] } }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toMatchObject({
        statusCode: 400,
        message: "Slot price is not configured by admin and cannot be booked",
      });
    });
  });

  describe("database errors", () => {
    it("unique violation on the UTR constraint -> 409 UTR message", async () => {
      useClient(createRules([{ match: "INSERT INTO bookings", result: pgError("23505", "bookings_utr_number_key") }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This UTR number has already been used for another booking",
      );
    });

    it("unique violation on another constraint -> 409 slot-taken message (race lost)", async () => {
      useClient(createRules([{ match: "INSERT INTO bookings", result: pgError("23505", "uq_active_booking_per_slot") }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "This time slot has already been booked by another customer",
      );
    });

    it("unique violation without a constraint name -> 409 slot-taken message", async () => {
      useClient(createRules([{ match: "INSERT INTO bookings", result: pgError("23505") }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toBeInstanceOf(ConflictError);
    });

    it("rethrows other database errors, rolls back and releases the client", async () => {
      const client = useClient(createRules([{ match: "INSERT INTO bookings", result: new Error("disk full") }]));
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow("disk full");
      expect(statements(client)).toContain("ROLLBACK");
      expect(client.release).toHaveBeenCalledTimes(1);
    });

    it("does not mask the original error when ROLLBACK itself fails", async () => {
      useClient(
        createRules([
          { match: "ROLLBACK", result: new Error("rollback failed") },
          { match: "FOR UPDATE OF ts", result: { rows: [slotRow({ is_past: true })] } },
        ]),
      );
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toBeInstanceOf(ConflictError);
    });

    it("throws when the booking cannot be read back after COMMIT", async () => {
      useClient(createRules());
      m.query.mockResolvedValue({ rows: [] });
      await expect(bookingRepository.createWithTransaction(input, 2)).rejects.toThrow(
        "Booking not found after creation",
      );
    });
  });
});

// ---- acceptBooking ---------------------------------------------------------

describe("acceptBooking", () => {
  const selectRule = (row: Record<string, unknown> | null): PgRule => ({
    match: "FOR UPDATE",
    result: { rows: row ? [row] : [] },
  });

  it("404 when the booking does not exist", async () => {
    const client = useClient([selectRule(null)]);
    await expect(bookingRepository.acceptBooking(1)).rejects.toBeInstanceOf(NotFoundError);
    expect(statements(client)).toContain("ROLLBACK");
  });

  it("409 when already confirmed", async () => {
    useClient([selectRule(bookingRow({ booking_status: "Confirmed" }))]);
    await expect(bookingRepository.acceptBooking(1)).rejects.toThrow(
      "Booking is already confirmed and accepted",
    );
  });

  it("409 when cancelled", async () => {
    useClient([selectRule(bookingRow({ booking_status: "Cancelled" }))]);
    await expect(bookingRepository.acceptBooking(1)).rejects.toThrow(
      "Cancelled bookings cannot be accepted",
    );
  });

  it.each([
    ["full", "1200.00", "Paid", 1200],
    ["advance", "1200.00", "Advance Paid", 300],
    ["advance", "1250.00", "Advance Paid", 313], // 312.5 rounds up
    ["advance", "999.00", "Advance Paid", 250], // 249.75 rounds up
    ["pay_at_turf", "1200.00", "Pending", 0],
  ])("%s payment on %s -> %s, amount_paid %d", async (payment_type, total, status, paid) => {
    const client = useClient([selectRule(bookingRow({ payment_type, total_amount: total }))]);
    await bookingRepository.acceptBooking(1);
    const [sql, params] = callsMatching(client, "UPDATE bookings")[0];
    expect(String(sql)).toContain("booking_status = 'Confirmed'");
    expect(String(sql)).toContain("payment_rejection_reason = NULL");
    expect(params).toEqual([status, paid, 1]);
    expect(statements(client)).toContain("COMMIT");
  });

  it("accepts a Pending booking and also a Completed one", async () => {
    useClient([selectRule(bookingRow({ booking_status: "Completed" }))]);
    await expect(bookingRepository.acceptBooking(1)).resolves.toBeDefined();
  });

  it("throws when the booking vanishes after the update", async () => {
    useClient([selectRule(bookingRow())]);
    m.query.mockResolvedValue({ rows: [] });
    await expect(bookingRepository.acceptBooking(1)).rejects.toThrow("Booking not found after approval");
  });

  it("releases the client on success and on failure", async () => {
    const ok = useClient([selectRule(bookingRow())]);
    await bookingRepository.acceptBooking(1);
    expect(ok.release).toHaveBeenCalledTimes(1);

    const bad = useClient([selectRule(null)]);
    await bookingRepository.acceptBooking(1).catch(() => {});
    expect(bad.release).toHaveBeenCalledTimes(1);
  });

  it("verifyPayment is an alias of acceptBooking", async () => {
    const client = useClient([selectRule(bookingRow())]);
    await bookingRepository.verifyPayment(1);
    expect(callsMatching(client, "UPDATE bookings")).toHaveLength(1);
  });
});

// ---- rejectBooking ---------------------------------------------------------

describe("rejectBooking", () => {
  const selectRule = (row: Record<string, unknown> | null): PgRule => ({
    match: "FOR UPDATE",
    result: { rows: row ? [row] : [] },
  });
  const pending = { slot_id: "500", booking_status: "Pending", cancel_reason: null };

  it("404 / 409 already cancelled / 409 completed", async () => {
    useClient([selectRule(null)]);
    await expect(bookingRepository.rejectBooking(1, "bad")).rejects.toBeInstanceOf(NotFoundError);

    useClient([selectRule({ ...pending, booking_status: "Cancelled" })]);
    await expect(bookingRepository.rejectBooking(1, "bad")).rejects.toThrow("Booking is already cancelled");

    useClient([selectRule({ ...pending, booking_status: "Completed" })]);
    await expect(bookingRepository.rejectBooking(1, "bad")).rejects.toThrow(
      "Completed bookings cannot be rejected",
    );
  });

  it("cancels, stores the rejection reason and frees the slot unless admin-blocked", async () => {
    const client = useClient([selectRule(pending)]);
    await bookingRepository.rejectBooking(1, "UTR not found");

    const [updateSql, updateParams] = callsMatching(client, "UPDATE bookings")[0];
    expect(String(updateSql)).toContain("payment_status = 'Rejected'");
    expect(String(updateSql)).toContain("booking_status = 'Cancelled'");
    expect(updateParams).toEqual(["UTR not found", "Rejected by administrator", 1]);

    const [slotSql, slotParams] = callsMatching(client, "UPDATE court_time_slots")[0];
    expect(String(slotSql)).toContain("blocked_reason IS NULL");
    expect(slotParams).toEqual([500]);
    expect(statements(client)).toContain("COMMIT");
  });

  it("keeps an existing cancel_reason", async () => {
    const client = useClient([selectRule({ ...pending, cancel_reason: "Customer asked" })]);
    await bookingRepository.rejectBooking(1, "x");
    expect(callsMatching(client, "UPDATE bookings")[0][1]).toEqual(["x", "Customer asked", 1]);
  });

  it("rejectPayment is an alias of rejectBooking", async () => {
    const client = useClient([selectRule(pending)]);
    await bookingRepository.rejectPayment(1, "r");
    expect(callsMatching(client, "UPDATE bookings")).toHaveLength(1);
  });

  it("throws when the booking vanishes after the update", async () => {
    useClient([selectRule(pending)]);
    m.query.mockResolvedValue({ rows: [] });
    await expect(bookingRepository.rejectBooking(1, "x")).rejects.toThrow("Booking not found after rejection");
  });
});

// ---- collectPayment --------------------------------------------------------

describe("collectPayment", () => {
  const selectRule = (row: Record<string, unknown> | null): PgRule => ({
    match: "FOR UPDATE",
    result: { rows: row ? [row] : [] },
  });
  const updateParams = (client: ReturnType<typeof makeClient>) =>
    callsMatching(client, "UPDATE bookings")[0][1];

  it("404 when missing, 409 when cancelled", async () => {
    useClient([selectRule(null)]);
    await expect(bookingRepository.collectPayment(1)).rejects.toBeInstanceOf(NotFoundError);

    useClient([selectRule(bookingRow({ booking_status: "Cancelled" }))]);
    await expect(bookingRepository.collectPayment(1)).rejects.toThrow(
      "Cannot collect payment for a cancelled booking",
    );
  });

  it("409 when already fully paid", async () => {
    useClient([selectRule(bookingRow({ amount_paid: "1200.00" }))]);
    await expect(bookingRepository.collectPayment(1)).rejects.toThrow("Booking is already fully paid");
  });

  it("collects the full remaining balance when no amount is given", async () => {
    const client = useClient([selectRule(bookingRow({ amount_paid: "300.00" }))]);
    await bookingRepository.collectPayment(1);
    expect(updateParams(client)).toEqual([1200, "Paid", 1]);
  });

  it("a partial amount leaves the booking as 'Advance Paid'", async () => {
    const client = useClient([selectRule(bookingRow({ amount_paid: "0" }))]);
    await bookingRepository.collectPayment(1, 500);
    expect(updateParams(client)).toEqual([500, "Advance Paid", 1]);
  });

  it("adds to what was already paid", async () => {
    const client = useClient([selectRule(bookingRow({ amount_paid: "300.00" }))]);
    await bookingRepository.collectPayment(1, 900);
    expect(updateParams(client)).toEqual([1200, "Paid", 1]);
  });

  it("caps an overpayment at the total", async () => {
    const client = useClient([selectRule(bookingRow({ amount_paid: "300.00" }))]);
    await bookingRepository.collectPayment(1, 5000);
    expect(updateParams(client)).toEqual([1200, "Paid", 1]);
  });

  it("treats amount 0 as 'collect the remaining balance'", async () => {
    const client = useClient([selectRule(bookingRow({ amount_paid: "0" }))]);
    await bookingRepository.collectPayment(1, 0);
    expect(updateParams(client)).toEqual([1200, "Paid", 1]);
  });

  it("throws when the booking vanishes after the update", async () => {
    useClient([selectRule(bookingRow())]);
    m.query.mockResolvedValue({ rows: [] });
    await expect(bookingRepository.collectPayment(1)).rejects.toThrow(
      "Booking not found after collecting payment",
    );
  });
});

// ---- cancelBooking ---------------------------------------------------------

describe("cancelBooking", () => {
  const selectRule = (row: Record<string, unknown> | null): PgRule => ({
    match: "FOR UPDATE",
    result: { rows: row ? [row] : [] },
  });

  it("404 / 409 completed / 409 already cancelled", async () => {
    useClient([selectRule(null)]);
    await expect(bookingRepository.cancelBooking(1, "r")).rejects.toBeInstanceOf(NotFoundError);

    useClient([selectRule({ slot_id: "500", booking_status: "Completed" })]);
    await expect(bookingRepository.cancelBooking(1, "r")).rejects.toThrow(
      "Completed bookings cannot be cancelled",
    );

    useClient([selectRule({ slot_id: "500", booking_status: "Cancelled" })]);
    await expect(bookingRepository.cancelBooking(1, "r")).rejects.toThrow("Booking is already cancelled");
  });

  it.each(["Pending", "Confirmed"])("cancels a %s booking and frees the slot", async (booking_status) => {
    const client = useClient([selectRule({ slot_id: "500", booking_status })]);
    await bookingRepository.cancelBooking(1, "Plans changed");

    expect(callsMatching(client, "UPDATE bookings")[0][1]).toEqual(["Plans changed", 1]);
    const [slotSql, slotParams] = callsMatching(client, "UPDATE court_time_slots")[0];
    expect(String(slotSql)).toContain("is_available = TRUE");
    expect(String(slotSql)).toContain("blocked_reason IS NULL");
    expect(slotParams).toEqual([500]);
    expect(statements(client)).toContain("COMMIT");
  });

  it("throws when the booking vanishes after the update", async () => {
    useClient([selectRule({ slot_id: "500", booking_status: "Pending" })]);
    m.query.mockResolvedValue({ rows: [] });
    await expect(bookingRepository.cancelBooking(1, "r")).rejects.toThrow(
      "Booking not found after cancellation",
    );
  });
});

// ---- updateBookingStatus ---------------------------------------------------

describe("updateBookingStatus", () => {
  it("'Cancelled' goes through cancelBooking with the admin reason", async () => {
    const client = useClient([{ match: "FOR UPDATE", result: { rows: [{ slot_id: "500", booking_status: "Pending" }] } }]);
    await bookingRepository.updateBookingStatus(1, "Cancelled");
    expect(callsMatching(client, "UPDATE bookings")[0][1]).toEqual(["Cancelled by admin", 1]);
  });

  it.each(["Pending", "Confirmed", "Completed"] as const)("sets %s directly", async (status) => {
    m.query
      .mockResolvedValueOnce({ rows: [{ booking_id: "1" }] }) // UPDATE ... RETURNING
      .mockResolvedValueOnce({ rows: [bookingRow({ booking_status: status })] }); // findById
    const res = await bookingRepository.updateBookingStatus(1, status);
    expect(m.query.mock.calls[0][1]).toEqual([status, 1]);
    expect(res.booking_status).toBe(status);
    expect(m.connect).not.toHaveBeenCalled();
  });

  it("404 when the booking does not exist", async () => {
    m.query.mockResolvedValueOnce({ rows: [] });
    await expect(bookingRepository.updateBookingStatus(1, "Confirmed")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("throws when the booking cannot be read back", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ booking_id: "1" }] }).mockResolvedValueOnce({ rows: [] });
    await expect(bookingRepository.updateBookingStatus(1, "Confirmed")).rejects.toThrow("Booking not found");
  });
});

// ---- deleteMany ------------------------------------------------------------

describe("deleteMany", () => {
  it("returns zero without touching the database for an empty list", async () => {
    expect(await bookingRepository.deleteMany([])).toEqual({ deleted_count: 0, deleted_ids: [] });
    expect(m.connect).not.toHaveBeenCalled();
  });

  it("deletes the bookings and frees their slots (unless admin-blocked)", async () => {
    const client = useClient([
      { match: "DELETE FROM bookings", result: { rows: [{ booking_id: "1", slot_id: "10" }, { booking_id: "2", slot_id: "11" }] } },
    ]);
    const res = await bookingRepository.deleteMany([1, 2, 3]);
    expect(res).toEqual({ deleted_count: 2, deleted_ids: [1, 2] });
    expect(callsMatching(client, "DELETE FROM bookings")[0][1]).toEqual([[1, 2, 3]]);
    const [slotSql, slotParams] = callsMatching(client, "UPDATE court_time_slots")[0];
    expect(String(slotSql)).toContain("blocked_reason IS NULL");
    expect(slotParams).toEqual([[10, 11]]);
    expect(statements(client)).toContain("COMMIT");
  });

  it("does not update slots when no booking matched", async () => {
    const client = useClient([{ match: "DELETE FROM bookings", result: { rows: [] } }]);
    expect(await bookingRepository.deleteMany([99])).toEqual({ deleted_count: 0, deleted_ids: [] });
    expect(callsMatching(client, "UPDATE court_time_slots")).toHaveLength(0);
  });

  it("rolls back and releases the client on error", async () => {
    const client = useClient([{ match: "DELETE FROM bookings", result: new Error("boom") }]);
    await expect(bookingRepository.deleteMany([1])).rejects.toThrow("boom");
    expect(statements(client)).toContain("ROLLBACK");
    expect(client.release).toHaveBeenCalledTimes(1);
  });
});

// ---- findById / findAll / getAdminStats ------------------------------------

describe("findById", () => {
  it("maps a row (strings -> numbers, HH:MM:SS -> HH:MM, balance, ISO dates)", async () => {
    m.query.mockResolvedValue({ rows: [bookingRow({ amount_paid: "300.00", user_id: null })] });
    expect(await bookingRepository.findById(100)).toMatchObject({
      booking_id: 100,
      user_id: null,
      start_time: "18:00",
      total_amount: 1200,
      amount_paid: 300,
      balance_amount: 900,
      created_at: "2026-11-28T10:00:00.000Z",
    });
  });

  it("never reports a negative balance", async () => {
    m.query.mockResolvedValue({ rows: [bookingRow({ amount_paid: "1500.00" })] });
    expect((await bookingRepository.findById(100))?.balance_amount).toBe(0);
  });

  it("returns null when not found", async () => {
    m.query.mockResolvedValue({ rows: [] });
    expect(await bookingRepository.findById(1)).toBeNull();
  });
});

describe("findAll", () => {
  const base = { page: 1, limit: 20, sort_by: "booking_date" as const, order: "desc" as const };

  beforeEach(() => {
    m.query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? { rows: [{ count: "45" }] } : { rows: [bookingRow()] },
    );
  });

  it("runs count and list queries with no filters", async () => {
    const res = await bookingRepository.findAll(base);
    expect(res.total).toBe(45);
    expect(res.bookings).toHaveLength(1);
    const listCall = m.query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
    expect(String(listCall[0])).not.toContain("WHERE");
    expect(listCall[1]).toEqual([20, 0]);
  });

  it("applies every filter with parameter placeholders in order", async () => {
    await bookingRepository.findAll(
      {
        ...base,
        court_id: 10,
        booking_date: "2026-12-01",
        booking_status: "Confirmed",
        payment_status: "Paid",
        search: "  ravi ",
      },
      2,
    );
    const countCall = m.query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;
    expect(countCall[1]).toEqual([2, 10, "2026-12-01", "Confirmed", "Paid", "%ravi%"]);
    const sql = String(countCall[0]);
    expect(sql).toContain("b.user_id = $1");
    expect(sql).toContain("b.court_id = $2");
    expect(sql).toContain("b.booking_date = $3::DATE");
    expect(sql).toContain("b.booking_status = $4");
    expect(sql).toContain("b.payment_status = $5");
    expect(sql).toContain("ILIKE $6");
  });

  it("ignores a blank search", async () => {
    await bookingRepository.findAll({ ...base, search: "   " });
    expect(String(m.query.mock.calls[0][0])).not.toContain("ILIKE");
  });

  it("calculates OFFSET from page and limit", async () => {
    await bookingRepository.findAll({ ...base, page: 3, limit: 10 });
    const listCall = m.query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
    expect(listCall[1]).toEqual([10, 20]);
  });

  it.each([
    ["booking_id", "b.booking_id"],
    ["total_amount", "b.total_amount"],
    ["created_at", "b.created_at"],
  ] as const)("sorts by %s using the whitelisted column", async (sort_by, column) => {
    await bookingRepository.findAll({ ...base, sort_by, order: "asc" });
    const listCall = m.query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
    expect(String(listCall[0])).toContain(`ORDER BY ${column} ASC`);
  });

  it("falls back to booking_date for an unknown sort column and never injects it", async () => {
    await bookingRepository.findAll({ ...base, sort_by: "x; DROP TABLE bookings" as never });
    const listCall = m.query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
    expect(String(listCall[0])).toContain("ORDER BY b.booking_date DESC");
    expect(String(listCall[0])).not.toContain("DROP TABLE");
  });

  it("returns total 0 when the count row is missing", async () => {
    m.query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? { rows: [] } : { rows: [] },
    );
    expect((await bookingRepository.findAll(base)).total).toBe(0);
  });
});

describe("getAdminStats", () => {
  it("maps all counters to numbers", async () => {
    m.query.mockResolvedValue({
      rows: [
        {
          total_bookings: "10",
          today_bookings: "2",
          pending_bookings: "3",
          confirmed_bookings: "4",
          cancelled_bookings: "1",
          completed_bookings: "2",
          total_revenue: "8400.50",
          pending_utr_count: "3",
        },
      ],
    });
    expect(await bookingRepository.getAdminStats()).toEqual({
      total_bookings: 10,
      today_bookings: 2,
      pending_bookings: 3,
      confirmed_bookings: 4,
      cancelled_bookings: 1,
      completed_bookings: 2,
      total_revenue: 8400.5,
      pending_utr_count: 3,
    });
  });

  it("returns zeros when the query returns no row", async () => {
    m.query.mockResolvedValue({ rows: [] });
    expect(await bookingRepository.getAdminStats()).toEqual({
      total_bookings: 0,
      today_bookings: 0,
      pending_bookings: 0,
      confirmed_bookings: 0,
      cancelled_bookings: 0,
      completed_bookings: 0,
      total_revenue: 0,
      pending_utr_count: 0,
    });
  });
});
