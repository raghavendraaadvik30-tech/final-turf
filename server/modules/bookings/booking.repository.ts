import { pool } from "@/server/db/pool";
import { ConflictError, NotFoundError } from "@/server/lib/errors";
import type { Booking } from "./booking.types";
import type { CreateBookingInput, ListBookingsQuery } from "./booking.schema";

const SELECT_COLUMNS = `
  b.booking_id, b.slot_id, b.court_id, tc.court_type, s.sport_name,
  b.user_id, b.user_name, b.phone_number,
  TO_CHAR(b.booking_date, 'YYYY-MM-DD') AS booking_date,
  b.start_time, b.end_time, b.total_amount, b.amount_paid,
  b.payment_type, b.payment_status, b.booking_status,
  b.created_at, b.updated_at`;

const FROM_JOINS = `
  FROM bookings b
  JOIN turf_courts tc ON tc.court_id = b.court_id
  JOIN sports s ON s.sport_id = tc.sport_id`;

type BookingRow = {
  booking_id: string;
  slot_id: string;
  court_id: string;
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
  payment_type: "advance" | "full";
  payment_status: "Pending" | "Advance Paid" | "Paid" | "Refunded";
  booking_status: "Confirmed" | "Pending" | "Cancelled" | "Completed";
  created_at: Date;
  updated_at: Date;
};

function mapRow(row: BookingRow): Booking {
  return {
    booking_id: Number(row.booking_id),
    slot_id: Number(row.slot_id),
    court_id: Number(row.court_id),
    court_type: row.court_type,
    sport_name: row.sport_name,
    user_id: row.user_id ? Number(row.user_id) : null,
    user_name: row.user_name,
    phone_number: row.phone_number,
    booking_date: row.booking_date,
    start_time: row.start_time.slice(0, 5),
    end_time: row.end_time.slice(0, 5),
    total_amount: Number(row.total_amount),
    amount_paid: Number(row.amount_paid),
    payment_type: row.payment_type,
    payment_status: row.payment_status,
    booking_status: row.booking_status,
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
    const { page, limit, court_id, booking_date, booking_status } = query;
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
      conditions.push(`b.booking_date = $${values.length}`);
    }
    if (booking_status !== undefined) {
      values.push(booking_status);
      conditions.push(`b.booking_status = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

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
         ORDER BY b.booking_date DESC, b.start_time DESC, b.booking_id DESC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      bookings: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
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

      // 1. Lock the time slot row using FOR UPDATE to prevent race conditions
      const slotQuery = `
        SELECT slot_id, court_id, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date,
               start_time, end_time, amount, is_available
        FROM court_time_slots
        WHERE slot_id = $1
        FOR UPDATE
      `;
      const { rows: slotRows } = await client.query<{
        slot_id: string;
        court_id: string;
        slot_date: string;
        start_time: string;
        end_time: string;
        amount: string;
        is_available: boolean;
      }>(slotQuery, [input.slot_id]);

      if (!slotRows[0]) {
        throw new NotFoundError("Time slot not found");
      }

      const slot = slotRows[0];

      if (!slot.is_available) {
        throw new ConflictError("This time slot is blocked or unavailable for booking");
      }

      // Check if the entire date is closed in turf_closures
      const closureCheck = await client.query<{ title: string }>(
        `SELECT title FROM turf_closures WHERE closure_date = $1::DATE LIMIT 1`,
        [slot.slot_date],
      );
      if (closureCheck.rows.length > 0) {
        throw new ConflictError(
          `This date is blocked (${closureCheck.rows[0].title || "Closed by Admin"}) and cannot be booked`
        );
      }

      // 2. Check if a booking already exists for this slot_id
      const existingBookingCheck = await client.query<{ booking_id: string }>(
        `SELECT booking_id FROM bookings WHERE slot_id = $1`,
        [input.slot_id],
      );

      if (existingBookingCheck.rows.length > 0) {
        throw new ConflictError("This time slot has already been booked by another customer");
      }

      // 3. Price snapshot: use the final calculated price stored in court_time_slots.amount
      const totalAmount = Number(slot.amount);
      const paymentType = input.payment_type ?? "full";
      const amountPaid =
        paymentType === "advance"
          ? Math.round(totalAmount * 0.25)
          : totalAmount;
      const paymentStatus =
        paymentType === "advance" ? "Advance Paid" : "Paid";

      // 4. Create the booking record
      const insertBookingQuery = `
        INSERT INTO bookings (
          slot_id, court_id, user_id, user_name, phone_number,
          booking_date, start_time, end_time, total_amount, amount_paid,
          payment_type, payment_status, booking_status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'Confirmed')
        RETURNING booking_id
      `;
      const { rows: insertedRows } = await client.query<{ booking_id: string }>(
        insertBookingQuery,
        [
          Number(slot.slot_id),
          Number(slot.court_id),
          userId ?? null,
          input.user_name,
          input.phone_number,
          slot.slot_date,
          slot.start_time,
          slot.end_time,
          totalAmount,
          amountPaid,
          paymentType,
          paymentStatus,
        ],
      );

      // 5. Mark the slot as unavailable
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
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
};

