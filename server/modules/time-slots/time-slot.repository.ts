import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { CourtType } from "@/server/modules/courts/court.types";
import type { TimeSlot } from "./time-slot.types";
import type {
  CreateTimeSlotInput,
  ListTimeSlotsQuery,
  PatchTimeSlotInput,
} from "./time-slot.schema";

const SELECT_COLUMNS = `
  ts.slot_id, ts.court_id, tc.court_type, tc.sport_id, s.sport_name,
  TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS slot_date,
  ts.start_time, ts.end_time, ts.amount, ts.is_available, ts.blocked_reason,
  (
    CASE
      WHEN tc.court_type = 'combined' THEN
        EXISTS (
          SELECT 1 FROM bookings b
          JOIN court_time_slots cts ON cts.slot_id = b.slot_id
          JOIN turf_courts c ON c.court_id = cts.court_id
          WHERE cts.slot_date = ts.slot_date
            AND cts.start_time = ts.start_time
            AND c.court_type = 'combined'
            AND b.booking_status <> 'Cancelled'
        )
      WHEN tc.court_type = 'court1' THEN
        EXISTS (
          SELECT 1 FROM bookings b
          JOIN court_time_slots cts ON cts.slot_id = b.slot_id
          JOIN turf_courts c ON c.court_id = cts.court_id
          WHERE cts.slot_date = ts.slot_date
            AND cts.start_time = ts.start_time
            AND c.court_type = 'court1'
            AND b.booking_status <> 'Cancelled'
        )
      WHEN tc.court_type = 'court2' THEN
        EXISTS (
          SELECT 1 FROM bookings b
          JOIN court_time_slots cts ON cts.slot_id = b.slot_id
          JOIN turf_courts c ON c.court_id = cts.court_id
          WHERE cts.slot_date = ts.slot_date
            AND cts.start_time = ts.start_time
            AND c.court_type = 'court2'
            AND b.booking_status <> 'Cancelled'
        )
      ELSE FALSE
    END
  ) AS is_booked,
  (
    CASE
      WHEN tc.court_type IN ('court1', 'court2') THEN
        EXISTS (
          SELECT 1 FROM bookings b
          JOIN court_time_slots cts ON cts.slot_id = b.slot_id
          JOIN turf_courts c ON c.court_id = cts.court_id
          WHERE cts.slot_date = ts.slot_date
            AND cts.start_time = ts.start_time
            AND c.court_type = 'combined'
            AND b.booking_status <> 'Cancelled'
        )
      WHEN tc.court_type = 'combined' THEN
        EXISTS (
          SELECT 1 FROM bookings b
          JOIN court_time_slots cts ON cts.slot_id = b.slot_id
          JOIN turf_courts c ON c.court_id = cts.court_id
          WHERE cts.slot_date = ts.slot_date
            AND cts.start_time = ts.start_time
            AND c.court_type IN ('court1', 'court2')
            AND b.booking_status <> 'Cancelled'
        )
      ELSE FALSE
    END
  ) AS is_conflict_unavailable,
  ts.created_at, ts.updated_at`;

const FROM_JOINS = `
  FROM court_time_slots ts
  JOIN turf_courts tc ON tc.court_id = ts.court_id
  JOIN sports s ON s.sport_id = tc.sport_id`;

type TimeSlotRow = {
  slot_id: string;
  court_id: string;
  court_type: CourtType;
  sport_id: string;
  sport_name: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  amount: string;
  is_available: boolean;
  blocked_reason: string | null;
  is_booked: boolean;
  is_conflict_unavailable: boolean;
  created_at: Date;
  updated_at: Date;
};

function mapRow(row: TimeSlotRow): TimeSlot {
  return {
    slot_id: Number(row.slot_id),
    court_id: Number(row.court_id),
    court_type: row.court_type,
    sport_id: Number(row.sport_id),
    sport_name: row.sport_name,
    slot_date: row.slot_date,
    start_time: row.start_time.slice(0, 5),
    end_time: row.end_time.slice(0, 5),
    amount: Number(row.amount),
    is_available: row.is_available,
    blocked_reason: row.blocked_reason,
    is_booked: Boolean(row.is_booked),
    is_conflict_unavailable: Boolean(row.is_conflict_unavailable),
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

const SORT_COLUMNS: Record<ListTimeSlotsQuery["sort_by"], string> = {
  slot_id: "ts.slot_id",
  slot_date: "ts.slot_date",
  start_time: "ts.start_time",
  amount: "ts.amount",
  created_at: "ts.created_at",
};

let ensuredTable = false;
async function ensureTable(): Promise<void> {
  if (ensuredTable) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS court_time_slots (
          slot_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          court_id BIGINT NOT NULL REFERENCES turf_courts(court_id) ON DELETE CASCADE,
          slot_date DATE NOT NULL,
          start_time TIME NOT NULL,
          end_time TIME NOT NULL,
          amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
          is_available BOOLEAN NOT NULL DEFAULT TRUE,
          blocked_reason TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT valid_slot_time CHECK (end_time > start_time),
          CONSTRAINT unique_court_date_time UNIQUE (court_id, slot_date, start_time)
      );

      CREATE TABLE IF NOT EXISTS bookings (
          booking_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          slot_id BIGINT NOT NULL REFERENCES court_time_slots(slot_id) ON DELETE RESTRICT,
          court_id BIGINT NOT NULL REFERENCES turf_courts(court_id) ON DELETE RESTRICT,
          user_id BIGINT REFERENCES users(user_id) ON DELETE SET NULL,
          user_name VARCHAR(100),
          phone_number VARCHAR(20),
          booking_date DATE NOT NULL,
          start_time TIME NOT NULL,
          end_time TIME NOT NULL,
          total_amount NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0),
          amount_paid NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
          payment_type VARCHAR(20) NOT NULL DEFAULT 'full' CHECK (payment_type IN ('advance', 'full')),
          payment_status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Advance Paid', 'Paid', 'Refunded')),
          booking_status VARCHAR(20) NOT NULL DEFAULT 'Confirmed' CHECK (booking_status IN ('Confirmed', 'Pending', 'Cancelled', 'Completed')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT uq_booking_slot UNIQUE (slot_id)
      );

      -- Reset any unbooked slots in court_time_slots that had fallback court defaults (e.g. 560, 800)
      -- If there is no specific date override and no weekly rule, reset amount to 0 (unconfigured)
      UPDATE court_time_slots ts
      SET amount = COALESCE(
        (SELECT po.price FROM slot_price_overrides po
         WHERE po.court_id = ts.court_id AND po.slot_date = ts.slot_date AND po.start_time = ts.start_time
         LIMIT 1),
        (SELECT pr.price FROM slot_price_rules pr
         WHERE pr.court_id = ts.court_id AND pr.day_of_week = EXTRACT(DOW FROM ts.slot_date)::SMALLINT AND pr.start_time = ts.start_time
         LIMIT 1),
        (SELECT pr.price FROM slot_price_rules pr
         WHERE pr.court_id = ts.court_id AND pr.day_of_week IS NULL AND pr.start_time = ts.start_time
         LIMIT 1),
        0
      )
      WHERE NOT EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = ts.slot_id)
        AND NOT EXISTS (
          SELECT 1 FROM slot_price_overrides po
          WHERE po.court_id = ts.court_id AND po.slot_date = ts.slot_date AND po.start_time = ts.start_time
        )
        AND NOT EXISTS (
          SELECT 1 FROM slot_price_rules pr
          WHERE pr.court_id = ts.court_id
            AND (pr.day_of_week = EXTRACT(DOW FROM ts.slot_date)::SMALLINT OR pr.day_of_week IS NULL)
            AND pr.start_time = ts.start_time
        );
    `);
    ensuredTable = true;
  } catch (e) {
    console.error("Failed to ensure court_time_slots / bookings tables:", e);
  }
}

export const timeSlotRepository = {
  // Calculates price using the strict priority hierarchy:
  // 1. slot_price_overrides.price (specific date override)
  // 2. slot_price_rules.price (day of week rule)
  // 3. slot_price_rules.price (everyday rule, day_of_week IS NULL)
  // 4. turf_courts.amount (court default price)
  async calculatePrice(
    courtId: number,
    slotDate: string,
    startTime: string,
  ): Promise<number> {
    await ensureTable();
    const query = `
      SELECT COALESCE(
        -- 1. Date override
        (SELECT po.price FROM slot_price_overrides po
         WHERE po.court_id = $1 AND po.slot_date = $2::DATE AND po.start_time = $3::TIME
         LIMIT 1),
        -- 2. Weekly day-specific rule
        (SELECT pr.price FROM slot_price_rules pr
         WHERE pr.court_id = $1 AND pr.day_of_week = EXTRACT(DOW FROM $2::DATE)::SMALLINT AND pr.start_time = $3::TIME
         LIMIT 1),
        -- 3. Weekly every-day rule (day_of_week IS NULL)
        (SELECT pr.price FROM slot_price_rules pr
         WHERE pr.court_id = $1 AND pr.day_of_week IS NULL AND pr.start_time = $3::TIME
         LIMIT 1),
        0
      ) AS calculated_price
    `;
    const { rows } = await pool.query<{ calculated_price: string }>(query, [
      courtId,
      slotDate,
      startTime,
    ]);
    return Number(rows[0]?.calculated_price ?? 0);
  },

  async findById(id: number): Promise<TimeSlot | null> {
    await ensureTable();
    const { rows } = await pool.query<TimeSlotRow>(
      `SELECT ${SELECT_COLUMNS} ${FROM_JOINS} WHERE ts.slot_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  async findByCourtDateAndTime(
    courtId: number,
    slotDate: string,
    startTime: string,
  ): Promise<TimeSlot | null> {
    await ensureTable();
    const { rows } = await pool.query<TimeSlotRow>(
      `SELECT ${SELECT_COLUMNS} ${FROM_JOINS}
       WHERE ts.court_id = $1 AND ts.slot_date = $2 AND ts.start_time = $3`,
      [courtId, slotDate, startTime],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  async create(input: CreateTimeSlotInput): Promise<TimeSlot> {
    await ensureTable();
    try {
      const { rows } = await pool.query<{ slot_id: string }>(
        `INSERT INTO court_time_slots (court_id, slot_date, start_time, end_time, amount, is_available, blocked_reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING slot_id`,
        [
          input.court_id,
          input.slot_date,
          input.start_time,
          input.end_time,
          input.amount,
          input.is_available ?? true,
          input.blocked_reason ?? null,
        ],
      );

      const slot = await timeSlotRepository.findById(Number(rows[0].slot_id));
      if (!slot) throw new Error("Time slot not found after insert");
      return slot;
    } catch (error: unknown) {
      if ((error as { code?: string })?.code === "23505") {
        throw new ConflictError("Time slot already exists for this court, date and time");
      }
      throw error;
    }
  },

  async findAll(
    query: ListTimeSlotsQuery,
  ): Promise<{ timeSlots: TimeSlot[]; total: number }> {
    await ensureTable();
    const { page, limit, court_id, sport_id, slot_date, from_date, to_date, is_available } = query;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (court_id !== undefined) {
      values.push(court_id);
      conditions.push(`ts.court_id = $${values.length}`);
    }
    if (sport_id !== undefined) {
      values.push(sport_id);
      conditions.push(`tc.sport_id = $${values.length}`);
    }
    if (slot_date !== undefined) {
      values.push(slot_date);
      conditions.push(`ts.slot_date = $${values.length}`);
    }
    if (from_date !== undefined) {
      values.push(from_date);
      conditions.push(`ts.slot_date >= $${values.length}`);
    }
    if (to_date !== undefined) {
      values.push(to_date);
      conditions.push(`ts.slot_date <= $${values.length}`);
    }
    if (is_available !== undefined) {
      values.push(is_available);
      conditions.push(`ts.is_available = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const sortColumn = SORT_COLUMNS[query.sort_by];
    const sortOrder = query.order === "asc" ? "ASC" : "DESC";

    const limitPlaceholder = `$${values.length + 1}`;
    const offsetPlaceholder = `$${values.length + 2}`;

    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) ${FROM_JOINS} ${where}`,
        values,
      ),
      pool.query<TimeSlotRow>(
        `SELECT ${SELECT_COLUMNS} ${FROM_JOINS}
         ${where}
         ORDER BY ts.slot_date ASC, ${sortColumn} ${sortOrder}, ts.slot_id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      timeSlots: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  // Partial update on a slot (price or availability / blocked reason)
  async patch(id: number, input: PatchTimeSlotInput): Promise<TimeSlot | null> {
    await ensureTable();

    // Check if slot has bookings
    const { rows: bookingRows } = await pool.query<{ count: string }>(
      `SELECT COUNT(*) FROM bookings WHERE slot_id = $1`,
      [id],
    );
    const hasBookings = Number(bookingRows[0]?.count ?? 0) > 0;

    if (hasBookings) {
      if (input.amount !== undefined) {
        throw new ConflictError("Cannot modify price of an already booked slot");
      }
      if (input.is_available === false) {
        throw new ConflictError("Cannot block an already booked slot");
      }
    }

    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (input.amount !== undefined) {
      values.push(input.amount);
      setClauses.push(`amount = $${values.length}`);
    }
    if (input.is_available !== undefined) {
      values.push(input.is_available);
      setClauses.push(`is_available = $${values.length}`);
    }
    if (input.blocked_reason !== undefined) {
      values.push(input.blocked_reason);
      setClauses.push(`blocked_reason = $${values.length}`);
    }

    if (setClauses.length === 0) {
      return timeSlotRepository.findById(id);
    }

    values.push(id);

    const { rows } = await pool.query<{ slot_id: string }>(
      `UPDATE court_time_slots
       SET ${setClauses.join(", ")}, updated_at = CURRENT_TIMESTAMP
       WHERE slot_id = $${values.length}
       RETURNING slot_id`,
      values,
    );

    if (!rows[0]) return null;
    return timeSlotRepository.findById(id);
  },

  // Recalculates prices for all future unbooked slots matching criteria
  async recalculateFutureUnbookedSlots(
    courtId: number,
    filter?: { slotDate?: string; startTime?: string; dayOfWeek?: number },
  ): Promise<number> {
    await ensureTable();
    const conditions: string[] = [
      `ts.court_id = $1`,
      `ts.slot_date >= CURRENT_DATE`,
      `NOT EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = ts.slot_id)`,
    ];
    const values: unknown[] = [courtId];

    if (filter?.slotDate) {
      values.push(filter.slotDate);
      conditions.push(`ts.slot_date = $${values.length}::DATE`);
    }
    if (filter?.startTime) {
      values.push(filter.startTime);
      conditions.push(`ts.start_time = $${values.length}::TIME`);
    }
    if (filter?.dayOfWeek !== undefined) {
      values.push(filter.dayOfWeek);
      conditions.push(`EXTRACT(DOW FROM ts.slot_date)::SMALLINT = $${values.length}`);
    }

    const updateQuery = `
      UPDATE court_time_slots ts
      SET amount = COALESCE(
        -- 1. Date override
        (SELECT po.price FROM slot_price_overrides po
         WHERE po.court_id = ts.court_id AND po.slot_date = ts.slot_date AND po.start_time = ts.start_time
         LIMIT 1),
        -- 2. Day-specific weekly rule
        (SELECT pr.price FROM slot_price_rules pr
         WHERE pr.court_id = ts.court_id AND pr.day_of_week = EXTRACT(DOW FROM ts.slot_date)::SMALLINT AND pr.start_time = ts.start_time
         LIMIT 1),
        -- 3. Everyday weekly rule
        (SELECT pr.price FROM slot_price_rules pr
         WHERE pr.court_id = ts.court_id AND pr.day_of_week IS NULL AND pr.start_time = ts.start_time
         LIMIT 1),
        0
      ),
      updated_at = CURRENT_TIMESTAMP
      WHERE ${conditions.join(" AND ")}
    `;

    const { rowCount } = await pool.query(updateQuery, values);
    return rowCount ?? 0;
  },

  // Upsert slot during generation: NEVER overwrites booked slots or user-entered availability
  async upsertGeneratedSlot(
    courtId: number,
    slotDate: string,
    startTime: string,
    endTime: string,
    amount: number,
  ): Promise<TimeSlot> {
    await ensureTable();
    const query = `
      INSERT INTO court_time_slots (court_id, slot_date, start_time, end_time, amount, is_available)
      VALUES ($1, $2, $3, $4, $5, TRUE)
      ON CONFLICT (court_id, slot_date, start_time)
      DO UPDATE SET
        end_time = EXCLUDED.end_time,
        amount = CASE
          WHEN EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = court_time_slots.slot_id)
            THEN court_time_slots.amount
          ELSE EXCLUDED.amount
        END,
        updated_at = CURRENT_TIMESTAMP
      RETURNING slot_id
    `;
    const { rows } = await pool.query<{ slot_id: string }>(query, [
      courtId,
      slotDate,
      startTime,
      endTime,
      amount,
    ]);
    const slot = await timeSlotRepository.findById(Number(rows[0].slot_id));
    if (!slot) throw new Error("Slot not found after upsert");
    return slot;
  },
};

