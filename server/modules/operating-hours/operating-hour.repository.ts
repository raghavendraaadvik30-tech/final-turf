import { pool } from "@/server/db/pool";
import { AppError, ConflictError } from "@/server/lib/errors";
import type { OperatingHour } from "./operating-hour.types";
import type {
  CreateOperatingHourInput,
  ListOperatingHoursQuery,
  PatchOperatingHourInput,
  UpdateOperatingHourInput,
} from "./operating-hour.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

const COLUMNS = `operating_hours_id, turf_id, day_of_week, opening_time,
  closing_time, is_open, created_at, updated_at`;

// Day names by day_of_week number. Change this array if your app
// uses a different week start (for example 0 = Monday).
const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Raw row from Postgres. BIGINT comes as string, TIME comes as "HH:MM:SS".
type OperatingHourRow = {
  operating_hours_id: string;
  turf_id: string;
  day_of_week: number; // SMALLINT comes as number
  opening_time: string;
  closing_time: string;
  is_open: boolean;
  created_at: Date;
  updated_at: Date;
};

// Converts a DB row into the clean object used by the API
function mapRow(row: OperatingHourRow): OperatingHour {
  return {
    operating_hours_id: Number(row.operating_hours_id),
    turf_id: row.turf_id,
    day_of_week: row.day_of_week,
    day_name: DAY_NAMES[row.day_of_week],
    opening_time: row.opening_time.slice(0, 5), // "06:00:00" -> "06:00"
    closing_time: row.closing_time.slice(0, 5),
    is_open: row.is_open,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

// Columns that PATCH is allowed to change (fixed list = safe to put in SQL)
const PATCHABLE_COLUMNS = [
  "day_of_week",
  "opening_time",
  "closing_time",
  "is_open",
] as const;

// Reads the Postgres error code from an unknown error
function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

// Converts known Postgres errors into our own errors. Unknown errors are re-thrown.
function translateWriteError(error: unknown): never {
  const code = getPgErrorCode(error);

  // 23505 = unique violation: UNIQUE (turf_id, day_of_week)
  if (code === "23505") {
    throw new ConflictError("This turf already has operating hours for this day");
  }
  // 23514 = check violation: opening_time <> closing_time
  if (code === "23514") {
    throw new AppError("opening_time and closing_time cannot be the same", 400);
  }
  throw error; // anything else goes to handleApiError
}

export const operatingHourRepository = {
  // INSERT a new row. operating_hours_id and timestamps are auto-filled by DB.
  async create(input: CreateOperatingHourInput): Promise<OperatingHour> {
    try {
      const { rows } = await pool.query<OperatingHourRow>(
        `INSERT INTO turf_operating_hours
           (turf_id, day_of_week, opening_time, closing_time, is_open)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${COLUMNS}`,
        [
          input.turf_id,
          input.day_of_week,
          input.opening_time,
          input.closing_time,
          input.is_open,
        ],
      );
      return mapRow(rows[0]);
    } catch (error) {
      translateWriteError(error);
    }
  },

  // SELECT one row by primary key. Returns null when not found.
  async findById(id: number): Promise<OperatingHour | null> {
    const { rows } = await pool.query<OperatingHourRow>(
      `SELECT ${COLUMNS} FROM turf_operating_hours WHERE operating_hours_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // SELECT with filters + sort + pagination.
  // Returns the current page rows AND the total count (for total_pages).
  async findAll(
    query: ListOperatingHoursQuery,
  ): Promise<{ operatingHours: OperatingHour[]; total: number }> {
    const { page, limit, turf_id, day_of_week, is_open } = query;
    const offset = (page - 1) * limit;

    // Build the WHERE clause only from the filters that were sent.
    // Values always go through $ placeholders, never directly into the string.
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (turf_id !== undefined) {
      values.push(turf_id);
      conditions.push(`turf_id = $${values.length}`);
    }
    if (day_of_week !== undefined) {
      values.push(day_of_week);
      conditions.push(`day_of_week = $${values.length}`);
    }
    if (is_open !== undefined) {
      values.push(is_open);
      conditions.push(`is_open = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    // sort_by and order are validated by Zod enums, so they are safe in the string
    const sortOrder = query.order === "asc" ? "ASC" : "DESC";

    // LIMIT and OFFSET use the next two placeholder numbers
    const limitPlaceholder = `$${values.length + 1}`;
    const offsetPlaceholder = `$${values.length + 2}`;

    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) FROM turf_operating_hours ${where}`,
        values,
      ),
      pool.query<OperatingHourRow>(
        `SELECT ${COLUMNS} FROM turf_operating_hours
         ${where}
         ORDER BY ${query.sort_by} ${sortOrder}, operating_hours_id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      operatingHours: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  // Full UPDATE (used by PUT). Returns null if the id does not exist.
  async update(
    id: number,
    input: UpdateOperatingHourInput,
  ): Promise<OperatingHour | null> {
    try {
      const { rows } = await pool.query<OperatingHourRow>(
        `UPDATE turf_operating_hours
         SET day_of_week = $1,
             opening_time = $2,
             closing_time = $3,
             is_open = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE operating_hours_id = $5
         RETURNING ${COLUMNS}`,
        [
          input.day_of_week,
          input.opening_time,
          input.closing_time,
          input.is_open,
          id,
        ],
      );
      return rows[0] ? mapRow(rows[0]) : null;
    } catch (error) {
      translateWriteError(error);
    }
  },

  // Partial UPDATE (used by PATCH). Only the fields that were sent are changed.
  async patch(
    id: number,
    input: PatchOperatingHourInput,
  ): Promise<OperatingHour | null> {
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
      return operatingHourRepository.findById(id);
    }

    // updated_at is always refreshed. The id is the last placeholder.
    values.push(id);

    try {
      const { rows } = await pool.query<OperatingHourRow>(
        `UPDATE turf_operating_hours
         SET ${setClauses.join(", ")}, updated_at = CURRENT_TIMESTAMP
         WHERE operating_hours_id = $${values.length}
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
      `DELETE FROM turf_operating_hours WHERE operating_hours_id = $1`,
      [id],
    );
    return (rowCount ?? 0) > 0;
  },
};

