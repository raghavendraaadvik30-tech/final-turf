import { pool } from "@/server/db/pool";
import { AppError, ConflictError, NotFoundError } from "@/server/lib/errors";
import type { AdminBookingStats, Booking } from "./booking.types";
import type { CreateBookingInput, ListBookingsQuery } from "./booking.schema";

const SELECT_COLUMNS = `
  b.booking_id, b.slot_id, b.court_id,
  CASE
    WHEN tc.court_type = 'court1' THEN 'Court 1'
    WHEN tc.court_type = 'court2' THEN 'Court 2'
    ELSE 'Combined Court'
  END AS court_name,
  tc.court_type, s.sport_name,
  b.user_id, b.user_name, b.phone_number,
  TO_CHAR(b.booking_date, 'YYYY-MM-DD') AS booking_date,
  b.start_time, b.end_time, b.total_amount, b.amount_paid,
  b.payment_type, b.payment_status, b.booking_status,
  b.utr_number, b.payment_rejection_reason,
  TO_CHAR(b.cancelled_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS cancelled_at,
  b.cancel_reason,
  b.created_at, b.updated_at`;

const FROM_JOINS = `
  FROM bookings b
  JOIN turf_courts tc ON tc.court_id = b.court_id
  JOIN sports s ON s.sport_id = tc.sport_id`;

type BookingRow = {
  booking_id: string;
  slot_id: string;
  court_id: string;
  court_name: string;
  court_type: string;
  sport_name: string;
  user_id: string | null;
  user_name: string | null;
  phone_number: string | null;
  booking_date: string;
  start_time: string;
  end_time: string;
  total_amount: string;
  amount_paid: string;
  payment_type: "advance" | "full" | "pay_at_turf";
  payment_status: "Pending" | "Advance Paid" | "Paid" | "Rejected" | "Refunded";
  booking_status: "Pending" | "Confirmed" | "Cancelled" | "Completed";
  utr_number: string | null;
  payment_rejection_reason: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_at: Date;
  updated_at: Date;
};

function mapRow(row: BookingRow): Booking {
  const totalAmount = Number(row.total_amount);
  const amountPaid = Number(row.amount_paid);
  return {
    booking_id: Number(row.booking_id),
    slot_id: Number(row.slot_id),
    court_id: Number(row.court_id),
    court_name: row.court_name,
    court_type: row.court_type,
    sport_name: row.sport_name,
    user_id: row.user_id ? Number(row.user_id) : null,
    user_name: row.user_name,
    phone_number: row.phone_number,
    booking_date: row.booking_date,
    start_time: row.start_time.slice(0, 5),
    end_time: row.end_time.slice(0, 5),
    total_amount: totalAmount,
    amount_paid: amountPaid,
    balance_amount: Math.max(0, totalAmount - amountPaid),
    payment_type: row.payment_type,
    payment_status: row.payment_status,
    booking_status: row.booking_status,
    utr_number: row.utr_number,
    payment_rejection_reason: row.payment_rejection_reason,
    cancelled_at: row.cancelled_at,
    cancel_reason: row.cancel_reason,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

export const bookingRepository = {
  async findById(id: number): Promise<Booking | null> {
    const { rows } = await pool.query<BookingRow>(
      `SELECT ${SELECT_COLUMNS} ${FROM_JOINS} WHERE b.booking_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  async findAll(
    query: ListBookingsQuery,
    userId?: number,
  ): Promise<{ bookings: Booking[]; total: number }> {
    const {
      page,
      limit,
      court_id,
      booking_date,
      booking_status,
      payment_status,
      search,
      sort_by,
      order,
    } = query;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (userId !== undefined) {
      values.push(userId);
      conditions.push(`b.user_id = $${values.length}`);
    }
    if (court_id !== undefined) {
      values.push(court_id);
      conditions.push(`b.court_id = $${values.length}`);
    }
    if (booking_date !== undefined) {
      values.push(booking_date);
      conditions.push(`b.booking_date = $${values.length}::DATE`);
    }
    if (booking_status !== undefined) {
      values.push(booking_status);
      conditions.push(`b.booking_status = $${values.length}`);
    }
    if (payment_status !== undefined) {
      values.push(payment_status);
      conditions.push(`b.payment_status = $${values.length}`);
    }
    if (search && search.trim() !== "") {
      values.push(`%${search.trim()}%`);
      const searchPlaceholder = `$${values.length}`;
      conditions.push(
        `(b.user_name ILIKE ${searchPlaceholder} OR b.phone_number ILIKE ${searchPlaceholder} OR b.utr_number ILIKE ${searchPlaceholder} OR b.booking_id::TEXT ILIKE ${searchPlaceholder})`,
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const sortMap: Record<string, string> = {
      booking_id: "b.booking_id",
      booking_date: "b.booking_date",
      start_time: "b.start_time",
      total_amount: "b.total_amount",
      created_at: "b.created_at",
    };
    const sortField = sortMap[sort_by] || "b.booking_date";
    const sortOrder = order === "asc" ? "ASC" : "DESC";

    const limitPlaceholder = `$${values.length + 1}`;
    const offsetPlaceholder = `$${values.length + 2}`;

    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) ${FROM_JOINS} ${where}`,
        values,
      ),
      pool.query<BookingRow>(
        `SELECT ${SELECT_COLUMNS} ${FROM_JOINS}
         ${where}
         ORDER BY ${sortField} ${sortOrder}, b.start_time DESC, b.booking_id DESC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      bookings: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0]?.count ?? 0),
    };
  },

  async getAdminStats(): Promise<AdminBookingStats> {
    const { rows } = await pool.query<{
      total_bookings: string;
      today_bookings: string;
      pending_bookings: string;
      confirmed_bookings: string;
      cancelled_bookings: string;
      completed_bookings: string;
      total_revenue: string;
      pending_utr_count: string;
    }>(`
      SELECT
        COUNT(*)::INT AS total_bookings,
        COUNT(*) FILTER (WHERE b.booking_date = (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE)::INT AS today_bookings,
        COUNT(*) FILTER (WHERE b.booking_status = 'Pending')::INT AS pending_bookings,
        COUNT(*) FILTER (WHERE b.booking_status = 'Confirmed')::INT AS confirmed_bookings,
        COUNT(*) FILTER (WHERE b.booking_status = 'Cancelled')::INT AS cancelled_bookings,
        COUNT(*) FILTER (WHERE b.booking_status = 'Completed')::INT AS completed_bookings,
        COALESCE(SUM(b.amount_paid) FILTER (WHERE b.payment_status IN ('Advance Paid', 'Paid')), 0)::NUMERIC AS total_revenue,
        COUNT(*) FILTER (WHERE b.utr_number IS NOT NULL AND b.payment_status = 'Pending' AND b.booking_status <> 'Cancelled')::INT AS pending_utr_count
      FROM bookings b
    `);

    const r = rows[0];
    return {
      total_bookings: Number(r?.total_bookings ?? 0),
      today_bookings: Number(r?.today_bookings ?? 0),
      pending_bookings: Number(r?.pending_bookings ?? 0),
      confirmed_bookings: Number(r?.confirmed_bookings ?? 0),
      cancelled_bookings: Number(r?.cancelled_bookings ?? 0),
      completed_bookings: Number(r?.completed_bookings ?? 0),
      total_revenue: Number(r?.total_revenue ?? 0),
      pending_utr_count: Number(r?.pending_utr_count ?? 0),
    };
  },

  // Atomic database transaction to book a slot and prevent double booking
  async createWithTransaction(
    input: CreateBookingInput,
    userId?: number | null,
  ): Promise<Booking> {
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // 1. Lookup slot date/time first, then serialize concurrent bookings on this (slot_date, start_time)
      // using a transaction advisory lock so concurrent Court 1 + Court 2/Combined requests cannot deadlock.
      const { rows: metaRows } = await client.query<{
        slot_date: string;
        start_time: string;
      }>(
        `SELECT TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, start_time
         FROM court_time_slots
         WHERE slot_id = $1`,
        [input.slot_id],
      );

      if (!metaRows[0]) {
        throw new NotFoundError("Time slot not found");
      }

      await client.query(
        `SELECT pg_advisory_xact_lock(hashtext($1 || '|' || $2))`,
        [metaRows[0].slot_date, metaRows[0].start_time],
      );

      // Lock the target time slot row and compute live price from overrides/rules
      const slotQuery = `
        SELECT ts.slot_id, ts.court_id, TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS slot_date,
               ts.start_time, ts.end_time,
               COALESCE(
                 (SELECT po.price FROM slot_price_overrides po
                  WHERE po.court_id = ts.court_id AND po.slot_date = ts.slot_date AND po.start_time = ts.start_time LIMIT 1),
                 (SELECT pr.price FROM slot_price_rules pr
                  WHERE pr.court_id = ts.court_id AND pr.day_of_week = EXTRACT(DOW FROM ts.slot_date)::SMALLINT AND pr.start_time = ts.start_time LIMIT 1),
                 (SELECT pr.price FROM slot_price_rules pr
                  WHERE pr.court_id = ts.court_id AND pr.day_of_week IS NULL AND pr.start_time = ts.start_time LIMIT 1),
                 NULLIF(ts.amount, 0),
                 0
               ) AS amount,
               ts.is_available,
               tc.is_available AS court_is_available,
               ((ts.slot_date + ts.start_time) AT TIME ZONE 'Asia/Kolkata') <= NOW() AS is_past,
               tc.court_type, tc.sport_id
        FROM court_time_slots ts
        JOIN turf_courts tc ON tc.court_id = ts.court_id
        WHERE ts.slot_id = $1
        FOR UPDATE OF ts
      `;
      const { rows: slotRows } = await client.query<{
        slot_id: string;
        court_id: string;
        slot_date: string;
        start_time: string;
        end_time: string;
        amount: string;
        is_available: boolean;
        court_is_available: boolean;
        is_past: boolean;
        court_type: string;
        sport_id: string;
      }>(slotQuery, [input.slot_id]);

      if (!slotRows[0]) {
        throw new NotFoundError("Time slot not found");
      }

      const slot = slotRows[0];

      if (slot.is_past) {
        throw new ConflictError(
          "This time slot has already started or passed and cannot be booked",
        );
      }

      if (!slot.court_is_available) {
        throw new ConflictError("This court is currently not available for booking");
      }

      if (!slot.is_available) {
        throw new ConflictError(
          "This time slot is blocked or unavailable for booking",
        );
      }

      // Check if the entire date is closed in turf_closures
      const closureCheck = await client.query<{ title: string }>(
        `SELECT title FROM turf_closures WHERE closure_date = $1::DATE LIMIT 1`,
        [slot.slot_date],
      );
      if (closureCheck.rows.length > 0) {
        throw new ConflictError(
          `This date is blocked (${closureCheck.rows[0].title || "Closed by Admin"}) and cannot be booked`,
        );
      }

      // Check if slot falls in turf_blocked_slots
      const blockedSlotCheck = await client.query<{ reason: string }>(
        `SELECT reason FROM turf_blocked_slots
         WHERE blocked_date = $1::DATE
           AND is_blocked = TRUE
           AND start_time < $3::TIME
           AND end_time > $2::TIME
         LIMIT 1`,
        [slot.slot_date, slot.start_time, slot.end_time],
      );
      if (blockedSlotCheck.rows.length > 0) {
        throw new ConflictError(
          `This slot is blocked by admin (${blockedSlotCheck.rows[0].reason || "Maintenance"})`,
        );
      }

      // 2. Cross-Court & Cross-Sport Mutual Exclusion on Single Physical Turf
      // Physical Turf Structure: Court 1 + Court 2 = Combined Court.
      // - Booking Combined Court requires the entire turf -> conflicts with any active booking of Combined, Court 1, or Court 2.
      // - Booking Court 1 conflicts with Combined Court or another Court 1 booking (Court 2 remains available).
      // - Booking Court 2 conflicts with Combined Court or another Court 2 booking (Court 1 remains available).
      const activeBookingsOnDateAndTime = await client.query<{
        booking_id: string;
        court_type: string;
        sport_id: string;
        sport_name: string;
      }>(
        `SELECT b.booking_id, c.court_type, c.sport_id, sp.sport_name
         FROM bookings b
         JOIN court_time_slots s ON s.slot_id = b.slot_id
         JOIN turf_courts c ON c.court_id = s.court_id
         JOIN sports sp ON sp.sport_id = c.sport_id
         WHERE s.slot_date = $1::DATE
           AND s.start_time = $2::TIME
           AND b.booking_status <> 'Cancelled'`,
        [slot.slot_date, slot.start_time],
      );

      const activeList = activeBookingsOnDateAndTime.rows;

      if (slot.court_type === "combined") {
        const hasCombined = activeList.some((b) => b.court_type === "combined");
        if (hasCombined) {
          throw new ConflictError(
            "This slot has already been booked by another customer",
          );
        }
        const hasSubCourt = activeList.find(
          (b) => b.court_type === "court1" || b.court_type === "court2",
        );
        if (hasSubCourt) {
          const courtLabel = hasSubCourt.court_type === "court1" ? "Court 1" : "Court 2";
          throw new ConflictError(
            `This Combined Court slot cannot be booked because ${courtLabel} is already booked`,
          );
        }
      } else if (slot.court_type === "court1") {
        const hasCombined = activeList.some((b) => b.court_type === "combined");
        if (hasCombined) {
          throw new ConflictError(
            "This slot cannot be booked because the Combined Court is already booked",
          );
        }
        const hasCourt1 = activeList.some((b) => b.court_type === "court1");
        if (hasCourt1) {
          throw new ConflictError(
            "This time slot for Court 1 has already been booked by another customer",
          );
        }
      } else if (slot.court_type === "court2") {
        const hasCombined = activeList.some((b) => b.court_type === "combined");
        if (hasCombined) {
          throw new ConflictError(
            "This slot cannot be booked because the Combined Court is already booked",
          );
        }
        const hasCourt2 = activeList.some((b) => b.court_type === "court2");
        if (hasCourt2) {
          throw new ConflictError(
            "This time slot for Court 2 has already been booked by another customer",
          );
        }
      }

      // 4. Validate UTR uniqueness if payment requires UTR
      const paymentType = input.payment_type ?? "full";
      let cleanUtr: string | null = null;

      if (paymentType === "advance" || paymentType === "full") {
        if (!input.utr_number || !input.utr_number.trim()) {
          throw new AppError("12-digit UTR is required for UPI payments", 400);
        }
        cleanUtr = input.utr_number.trim();
        const utrCheck = await client.query<{ booking_id: string }>(
          `SELECT booking_id FROM bookings WHERE utr_number = $1`,
          [cleanUtr],
        );
        if (utrCheck.rows.length > 0) {
          throw new ConflictError(
            "This UTR number has already been used for another booking",
          );
        }
      } else if (paymentType === "pay_at_turf") {
        cleanUtr = null;
      }

      // 5. Price calculation: use live database slot amount
      const totalAmount = Number(slot.amount);
      if (totalAmount <= 0) {
        throw new AppError(
          "Slot price is not configured by admin and cannot be booked",
          400,
        );
      }

      // Amount paid stays 0 until admin verifies UPI or marks payment received
      const amountPaid = 0;
      const paymentStatus = "Pending";
      const bookingStatus = "Pending";

      // 6. Create booking record
      const insertBookingQuery = `
        INSERT INTO bookings (
          slot_id, court_id, user_id, user_name, phone_number,
          booking_date, start_time, end_time, total_amount, amount_paid,
          payment_type, payment_status, booking_status, utr_number
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING booking_id
      `;
      const { rows: insertedRows } = await client.query<{ booking_id: string }>(
        insertBookingQuery,
        [
          Number(slot.slot_id),
          Number(slot.court_id),
          userId ?? null,
          input.user_name.trim(),
          input.phone_number.trim(),
          slot.slot_date,
          slot.start_time,
          slot.end_time,
          totalAmount,
          amountPaid,
          paymentType,
          paymentStatus,
          bookingStatus,
          cleanUtr,
        ],
      );

      // 7. Mark the slot as unavailable
      await client.query(
        `UPDATE court_time_slots
         SET is_available = FALSE, updated_at = CURRENT_TIMESTAMP
         WHERE slot_id = $1`,
        [input.slot_id],
      );

      await client.query("COMMIT");

      const created = await bookingRepository.findById(
        Number(insertedRows[0].booking_id),
      );
      if (!created) throw new Error("Booking not found after creation");
      return created;
    } catch (error: unknown) {
      await client.query("ROLLBACK").catch(() => {});
      if (
        typeof error === "object" &&
        error !== null &&
        (error as { code?: string }).code === "23505"
      ) {
        const constraint = (error as { constraint?: string }).constraint || "";
        if (constraint.includes("utr")) {
          throw new ConflictError(
            "This UTR number has already been used for another booking",
          );
        }
        throw new ConflictError(
          "This time slot has already been booked by another customer",
        );
      }
      throw error;
    } finally {
      client.release();
    }
  },

  // Admin Accept:
  // - For UPI bookings: confirms booking and verifies amount (25% for advance, 100% for full)
  // - For Pay at Turf: confirms booking, keeping payment_status = 'Pending' and amount_paid = 0
  // - Prevents repeated acceptance
  async acceptBooking(bookingId: number): Promise<Booking> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const { rows } = await client.query<BookingRow>(
        `SELECT ${SELECT_COLUMNS} ${FROM_JOINS} WHERE b.booking_id = $1 FOR UPDATE`,
        [bookingId],
      );
      if (!rows[0]) throw new NotFoundError("Booking not found");

      const b = rows[0];

      if (b.booking_status === "Confirmed") {
        throw new ConflictError("Booking is already confirmed and accepted");
      }
      if (b.booking_status === "Cancelled") {
        throw new ConflictError("Cancelled bookings cannot be accepted");
      }

      let newPaymentStatus: string = b.payment_status;
      let newPaidAmount: number = Number(b.amount_paid);

      if (b.payment_type === "pay_at_turf") {
        newPaymentStatus = "Pending";
        newPaidAmount = 0;
      } else if (b.payment_type === "advance") {
        newPaymentStatus = "Advance Paid";
        newPaidAmount = Math.round(Number(b.total_amount) * 0.25);
      } else {
        newPaymentStatus = "Paid";
        newPaidAmount = Number(b.total_amount);
      }

      await client.query(
        `UPDATE bookings
         SET booking_status = 'Confirmed',
             payment_status = $1,
             amount_paid = $2,
             payment_rejection_reason = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE booking_id = $3`,
        [newPaymentStatus, newPaidAmount, bookingId],
      );

      await client.query("COMMIT");

      const updated = await bookingRepository.findById(bookingId);
      if (!updated)
        throw new Error("Booking not found after approval");
      return updated;
    } catch (error: unknown) {
      await client.query("ROLLBACK").catch(() => {});
      if (
        typeof error === "object" &&
        error !== null &&
        (error as { code?: string }).code === "23505"
      ) {
        const constraint = (error as { constraint?: string }).constraint || "";
        if (constraint.includes("utr")) {
          throw new ConflictError(
            "This UTR number has already been used for another booking",
          );
        }
        throw new ConflictError(
          "This time slot has already been booked by another customer",
        );
      }
      throw error;
    } finally {
      client.release();
    }
  },

  // Admin Reject:
  // - Saves rejection reason in payment_rejection_reason
  // - Sets payment_status = 'Rejected'
  // - Sets booking_status = 'Cancelled'
  // - Does not overwrite cancel_reason
  // - Restores slot availability in court_time_slots
  async rejectBooking(
    bookingId: number,
    rejectionReason: string,
  ): Promise<Booking> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const { rows } = await client.query<{
        slot_id: string;
        booking_status: string;
        cancel_reason: string | null;
      }>(
        `SELECT slot_id, booking_status, cancel_reason FROM bookings WHERE booking_id = $1 FOR UPDATE`,
        [bookingId],
      );
      if (!rows[0]) throw new NotFoundError("Booking not found");

      const row = rows[0];
      if (row.booking_status === "Cancelled") {
        throw new ConflictError("Booking is already cancelled");
      }
      if (row.booking_status === "Completed") {
        throw new ConflictError("Completed bookings cannot be rejected");
      }
      const preserveReason = row.cancel_reason || "Rejected by administrator";

      await client.query(
        `UPDATE bookings
         SET payment_status = 'Rejected',
             booking_status = 'Cancelled',
             payment_rejection_reason = $1,
             cancelled_at = CURRENT_TIMESTAMP,
             cancel_reason = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE booking_id = $3`,
        [rejectionReason, preserveReason, bookingId],
      );

      // Restore slot availability so others can book (unless blocked by admin)
      await client.query(
        `UPDATE court_time_slots
         SET is_available = TRUE, updated_at = CURRENT_TIMESTAMP
         WHERE slot_id = $1 AND blocked_reason IS NULL`,
        [Number(row.slot_id)],
      );

      await client.query("COMMIT");

      const updated = await bookingRepository.findById(bookingId);
      if (!updated) throw new Error("Booking not found after rejection");
      return updated;
    } catch (error: unknown) {
      await client.query("ROLLBACK").catch(() => {});
      if (
        typeof error === "object" &&
        error !== null &&
        (error as { code?: string }).code === "23505"
      ) {
        const constraint = (error as { constraint?: string }).constraint || "";
        if (constraint.includes("utr")) {
          throw new ConflictError(
            "This UTR number has already been used for another booking",
          );
        }
        throw new ConflictError(
          "This time slot has already been booked by another customer",
        );
      }
      throw error;
    } finally {
      client.release();
    }
  },

  // Admin Collect Payment (Pay at Turf / venue payment collection):
  // - Updates amount_paid to actual received amount
  // - Updates payment_status to 'Paid' when full amount is collected
  async collectPayment(
    bookingId: number,
    amountReceived?: number,
  ): Promise<Booking> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const { rows } = await client.query<BookingRow>(
        `SELECT ${SELECT_COLUMNS} ${FROM_JOINS} WHERE b.booking_id = $1 FOR UPDATE`,
        [bookingId],
      );
      if (!rows[0]) throw new NotFoundError("Booking not found");

      const b = rows[0];
      if (b.booking_status === "Cancelled") {
        throw new ConflictError("Cannot collect payment for a cancelled booking");
      }
      const totalAmount = Number(b.total_amount);
      const currentPaid = Number(b.amount_paid);
      const remainingBalance = Math.max(0, totalAmount - currentPaid);
      if (remainingBalance <= 0) {
        throw new ConflictError("Booking is already fully paid");
      }

      const actualReceived =
        amountReceived !== undefined && amountReceived > 0
          ? amountReceived
          : remainingBalance;

      const newTotalPaid = Math.min(totalAmount, currentPaid + actualReceived);
      const newPaymentStatus =
        newTotalPaid >= totalAmount ? "Paid" : "Advance Paid";

      await client.query(
        `UPDATE bookings
         SET amount_paid = $1,
             payment_status = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE booking_id = $3`,
        [newTotalPaid, newPaymentStatus, bookingId],
      );

      await client.query("COMMIT");

      const updated = await bookingRepository.findById(bookingId);
      if (!updated) throw new Error("Booking not found after collecting payment");
      return updated;
    } catch (error: unknown) {
      await client.query("ROLLBACK").catch(() => {});
      if (
        typeof error === "object" &&
        error !== null &&
        (error as { code?: string }).code === "23505"
      ) {
        const constraint = (error as { constraint?: string }).constraint || "";
        if (constraint.includes("utr")) {
          throw new ConflictError(
            "This UTR number has already been used for another booking",
          );
        }
        throw new ConflictError(
          "This time slot has already been booked by another customer",
        );
      }
      throw error;
    } finally {
      client.release();
    }
  },

  // Customer Cancellation
  async cancelBooking(
    bookingId: number,
    cancelReason: string,
  ): Promise<Booking> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const { rows } = await client.query<{
        slot_id: string;
        booking_status: string;
      }>(
        `SELECT slot_id, booking_status FROM bookings WHERE booking_id = $1 FOR UPDATE`,
        [bookingId],
      );
      if (!rows[0]) throw new NotFoundError("Booking not found");

      if (rows[0].booking_status === "Completed") {
        throw new ConflictError("Completed bookings cannot be cancelled");
      }
      if (rows[0].booking_status === "Cancelled") {
        throw new ConflictError("Booking is already cancelled");
      }

      await client.query(
        `UPDATE bookings
         SET booking_status = 'Cancelled',
             cancelled_at = CURRENT_TIMESTAMP,
             cancel_reason = $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE booking_id = $2`,
        [cancelReason, bookingId],
      );

      // Restore slot availability unless blocked by admin
      await client.query(
        `UPDATE court_time_slots
         SET is_available = TRUE, updated_at = CURRENT_TIMESTAMP
         WHERE slot_id = $1 AND blocked_reason IS NULL`,
        [Number(rows[0].slot_id)],
      );

      await client.query("COMMIT");

      const updated = await bookingRepository.findById(bookingId);
      if (!updated) throw new Error("Booking not found after cancellation");
      return updated;
    } catch (error: unknown) {
      await client.query("ROLLBACK").catch(() => {});
      if (
        typeof error === "object" &&
        error !== null &&
        (error as { code?: string }).code === "23505"
      ) {
        const constraint = (error as { constraint?: string }).constraint || "";
        if (constraint.includes("utr")) {
          throw new ConflictError(
            "This UTR number has already been used for another booking",
          );
        }
        throw new ConflictError(
          "This time slot has already been booked by another customer",
        );
      }
      throw error;
    } finally {
      client.release();
    }
  },

  async updateBookingStatus(
    bookingId: number,
    status: "Confirmed" | "Pending" | "Cancelled" | "Completed",
  ): Promise<Booking> {
    if (status === "Cancelled") {
      return bookingRepository.cancelBooking(bookingId, "Cancelled by admin");
    }

    const { rows } = await pool.query(
      `UPDATE bookings
       SET booking_status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE booking_id = $2
       RETURNING booking_id`,
      [status, bookingId],
    );
    if (!rows[0]) throw new NotFoundError("Booking not found");

    const updated = await bookingRepository.findById(bookingId);
    if (!updated) throw new Error("Booking not found");
    return updated;
  },

  // Backward compatibility alias for verifyPayment -> acceptBooking
  async verifyPayment(bookingId: number): Promise<Booking> {
    return this.acceptBooking(bookingId);
  },

  // Backward compatibility alias for rejectPayment -> rejectBooking
  async rejectPayment(bookingId: number, reason: string): Promise<Booking> {
    return this.rejectBooking(bookingId, reason);
  },

  // Batch delete bookings by IDs (Admin only)
  async deleteMany(
    bookingIds: number[],
  ): Promise<{ deleted_count: number; deleted_ids: number[] }> {
    if (bookingIds.length === 0) {
      return { deleted_count: 0, deleted_ids: [] };
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query<{ booking_id: string; slot_id: string }>(
        `DELETE FROM bookings
         WHERE booking_id = ANY($1::BIGINT[])
         RETURNING booking_id, slot_id`,
        [bookingIds],
      );
      const deletedIds = rows.map((r) => Number(r.booking_id));
      const deletedSlotIds = rows
        .map((r) => Number(r.slot_id))
        .filter((n) => Number.isFinite(n) && n > 0);

      if (deletedSlotIds.length > 0) {
        // Restore court_time_slots.is_available for deleted slots if not explicitly blocked
        await client.query(
          `UPDATE court_time_slots
           SET is_available = TRUE, updated_at = CURRENT_TIMESTAMP
           WHERE slot_id = ANY($1::BIGINT[])
             AND blocked_reason IS NULL`,
          [deletedSlotIds],
        );
      }

      await client.query("COMMIT");
      return {
        deleted_count: deletedIds.length,
        deleted_ids: deletedIds,
      };
    } catch (error: unknown) {
      await client.query("ROLLBACK").catch(() => {});
      if (
        typeof error === "object" &&
        error !== null &&
        (error as { code?: string }).code === "23505"
      ) {
        const constraint = (error as { constraint?: string }).constraint || "";
        if (constraint.includes("utr")) {
          throw new ConflictError(
            "This UTR number has already been used for another booking",
          );
        }
        throw new ConflictError(
          "This time slot has already been booked by another customer",
        );
      }
      throw error;
    } finally {
      client.release();
    }
  },
};
