import { pool } from "@/server/db/pool";
import { AppError } from "@/server/lib/errors";
import type { BlockedSlot } from "./blocked-slot.types";
import type {
  CreateBlockedSlotInput,
  ListBlockedSlotsQuery,
  PatchBlockedSlotInput,
  UpdateBlockedSlotInput,
} from "./blocked-slot.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

// blocked_date is converted to text in SQL (to_char) on purpose.
// If we let the pg driver read a DATE column, it creates a JS Date in the
// server timezone and the date can shift by one day. A plain string is safe.
const COLUMNS = `blocked_slot_id, turf_id,
  to_char(blocked_date, 'YYYY-MM-DD') AS blocked_date,
  start_time, end_time, reason, is_blocked, created_by, created_at, updated_at`;

// Raw row from Postgres. BIGINT comes as string, TIME comes as "HH:MM:SS".
type BlockedSlotRow = {
  blocked_slot_id: string;
  turf_id: string;
  blocked_date: string;
  start_time: string;
  end_time: string;
  reason: string | null;
  is_blocked: boolean;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
};

// Converts a DB row into the clean object used by the API
function mapRow(row: BlockedSlotRow): BlockedSlot {
  return {
    blocked_slot_id: Number(row.blocked_slot_id),
    turf_id: row.turf_id,
    blocked_date: row.blocked_date,
    start_time: row.start_time.slice(0, 5), // "18:00:00" -> "18:00"
    end_time: row.end_time.slice(0, 5),
    reason: row.reason,
    is_blocked: row.is_blocked,
    created_by: row.created_by === null ? null : Number(row.created_by),
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

// Maps sort_by to the real table column. The column names are qualified with the
// table name so ORDER BY sorts the real DATE column, not the text alias above.
const SORT_COLUMNS: Record<ListBlockedSlotsQuery["sort_by"], string> = {
  blocked_slot_id: "turf_blocked_slots.blocked_slot_id",
  blocked_date: "turf_blocked_slots.blocked_date",
  start_time: "turf_blocked_slots.start_time",
  end_time: "turf_blocked_slots.end_time",
  created_at: "turf_blocked_slots.created_at",
  updated_at: "turf_blocked_slots.updated_at",
};

// Columns that PATCH is allowed to change (fixed list = safe to put in SQL)
const PATCHABLE_COLUMNS = [
  "blocked_date",
  "start_time",
  "end_time",
  "reason",
  "is_blocked",
] as const;

// Reads the Postgres error code from an unknown error
function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

// 23514 = check violation (end_time > start_time). The service and Zod already
// check this, so this is only a safety net. Other errors are re-thrown.
function translateWriteError(error: unknown): never {
  if (getPgErrorCode(error) === "23514") {
    throw new AppError("end_time must be after start_time", 400);
  }
  throw error; // anything else goes to handleApiError
}

export const blockedSlotRepository = {
  // INSERT a new blocked slot. blocked_slot_id and timestamps are auto-filled by DB.
  async create(
    input: CreateBlockedSlotInput,
    createdBy: number,
  ): Promise<BlockedSlot> {
    try {
      const { rows } = await pool.query<BlockedSlotRow>(
        `INSERT INTO turf_blocked_slots
           (turf_id, blocked_date, start_time, end_time, reason, is_blocked, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING ${COLUMNS}`,
        [
          input.turf_id,
          input.blocked_date,
          input.start_time,
          input.end_time,
          input.reason,
          input.is_blocked,
          createdBy,
        ],
      );
      return mapRow(rows[0]);
    } catch (error) {
      translateWriteError(error);
    }
  },

  // SELECT one blocked slot by primary key. Returns null when not found.
  async findById(id: number): Promise<BlockedSlot | null> {
    const { rows } = await pool.query<BlockedSlotRow>(
      `SELECT ${COLUMNS} FROM turf_blocked_slots WHERE blocked_slot_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // Checks if an ACTIVE blocked slot (is_blocked = true) already overlaps the
  // given time range on the same turf and date. Two ranges overlap when
  // each one starts before the other one ends.
  // excludeId is used while updating, so a slot does not clash with itself.
  async existsOverlap(params: {
    turfId: string;
    blockedDate: string;
    startTime: string;
    endTime: string;
    excludeId?: number;
  }): Promise<boolean> {
    const { rows } = await pool.query(
      `SELECT 1 FROM turf_blocked_slots
       WHERE turf_id = $1
         AND blocked_date = $2
         AND is_blocked = TRUE
         AND start_time < $4
         AND end_time > $3
         AND ($5::bigint IS NULL OR blocked_slot_id <> $5::bigint)
       LIMIT 1`,
      [
        params.turfId,
        params.blockedDate,
        params.startTime,
        params.endTime,
        params.excludeId ?? null,
      ],
    );
    return rows.length > 0;
  },

  // SELECT with filters + search + sort + pagination.
  // Returns the current page rows AND the total count (for total_pages).
  async findAll(
    query: ListBlockedSlotsQuery,
  ): Promise<{ blockedSlots: BlockedSlot[]; total: number }> {
    const { page, limit, turf_id, is_blocked, search, from_date, to_date } = query;
    const offset = (page - 1) * limit;

    // Build the WHERE clause only from the filters that were sent.
    // Values always go through $ placeholders, never directly into the string.
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (turf_id !== undefined) {
      values.push(turf_id);
      conditions.push(`turf_id = $${values.length}`);
    }
    if (is_blocked !== undefined) {
      values.push(is_blocked);
      conditions.push(`is_blocked = $${values.length}`);
    }
    if (search !== "") {
      values.push(`%${search}%`); // ILIKE = case-insensitive search
      conditions.push(`reason ILIKE $${values.length}`);
    }
    if (from_date !== undefined) {
      values.push(from_date);
      conditions.push(`blocked_date >= $${values.length}`);
    }
    if (to_date !== undefined) {
      values.push(to_date);
      conditions.push(`blocked_date <= $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    // sort_by comes from a fixed map and order from a Zod enum, so both are safe
    const sortColumn = SORT_COLUMNS[query.sort_by];
    const sortOrder = query.order === "asc" ? "ASC" : "DESC";

    // LIMIT and OFFSET use the next two placeholder numbers
    const limitPlaceholder = `$${values.length + 1}`;
    const offsetPlaceholder = `$${values.length + 2}`;

    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) FROM turf_blocked_slots ${where}`,
        values,
      ),
      pool.query<BlockedSlotRow>(
        `SELECT ${COLUMNS} FROM turf_blocked_slots
         ${where}
         ORDER BY ${sortColumn} ${sortOrder},
                  turf_blocked_slots.start_time ASC,
                  turf_blocked_slots.blocked_slot_id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      blockedSlots: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  // Full UPDATE (used by PUT). Returns null if the id does not exist.
  // created_by is never changed: it always keeps the original creator.
  async update(
    id: number,
    input: UpdateBlockedSlotInput,
  ): Promise<BlockedSlot | null> {
    try {
      const { rows } = await pool.query<BlockedSlotRow>(
        `UPDATE turf_blocked_slots
         SET blocked_date = $1,
             start_time = $2,
             end_time = $3,
             reason = $4,
             is_blocked = $5,
             updated_at = CURRENT_TIMESTAMP
         WHERE blocked_slot_id = $6
         RETURNING ${COLUMNS}`,
        [
          input.blocked_date,
          input.start_time,
          input.end_time,
          input.reason,
          input.is_blocked,
          id,
        ],
      );
      return rows[0] ? mapRow(rows[0]) : null;
    } catch (error) {
      translateWriteError(error);
    }
  },

  // Partial UPDATE (used by PATCH). Only the fields that were sent are changed.
  // reason: null is a real value here and clears the reason.
  async patch(
    id: number,
    input: PatchBlockedSlotInput,
  ): Promise<BlockedSlot | null> {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    for (const column of PATCHABLE_COLUMNS) {
      const value = input[column];
      if (value !== undefined) {
        values.push(value);
        setClauses.push(`${column} = $${values.length}`);
      }
    }

    // Nothing to change: just return the current record
    if (setClauses.length === 0) {
      return blockedSlotRepository.findById(id);
    }

    // updated_at is always refreshed. The id is the last placeholder.
    values.push(id);

    try {
      const { rows } = await pool.query<BlockedSlotRow>(
        `UPDATE turf_blocked_slots
         SET ${setClauses.join(", ")}, updated_at = CURRENT_TIMESTAMP
         WHERE blocked_slot_id = $${values.length}
         RETURNING ${COLUMNS}`,
        values,
      );
      return rows[0] ? mapRow(rows[0]) : null;
    } catch (error) {
      translateWriteError(error);
    }
  },

  // DELETE by id. Returns true if deleted, false if the id was not found.
  // No other table references this one, so delete is always safe.
  async delete(id: number): Promise<boolean> {
    const { rowCount } = await pool.query(
      `DELETE FROM turf_blocked_slots WHERE blocked_slot_id = $1`,
      [id],
    );
    return (rowCount ?? 0) > 0;
  },
};

