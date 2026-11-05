import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { Court, CourtType } from "./court.types";
import type {
  CreateCourtInput,
  ListCourtsQuery,
  PatchCourtInput,
  UpdateCourtInput,
} from "./court.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

// Base SELECT used by findById and findAll.
// JOIN sports so every court comes with its sport_name.
const SELECT_COURT = `
  SELECT tc.court_id, tc.turf_id, tc.sport_id, s.sport_name,
         tc.court_type, tc.amount, tc.is_available,
         tc.created_at, tc.updated_at
  FROM turf_courts tc
  JOIN sports s ON s.sport_id = tc.sport_id`;

// Raw row from Postgres. BIGINT and NUMERIC come as strings.
type CourtRow = {
  court_id: string;
  turf_id: string;
  sport_id: string;
  sport_name: string;
  court_type: CourtType;
  amount: string;
  is_available: boolean;
  created_at: Date;
  updated_at: Date;
};

// Converts a DB row into the clean Court object used by the API
function mapRow(row: CourtRow): Court {
  return {
    court_id: Number(row.court_id),
    turf_id: row.turf_id,
    sport_id: Number(row.sport_id),
    sport_name: row.sport_name,
    court_type: row.court_type,
    amount: Number(row.amount),
    is_available: row.is_available,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

// Maps the sort_by value from the API to a real (qualified) column name.
// Only these columns can ever reach the ORDER BY clause.
const SORT_COLUMNS: Record<ListCourtsQuery["sort_by"], string> = {
  court_id: "tc.court_id",
  sport_name: "s.sport_name",
  court_type: "tc.court_type",
  amount: "tc.amount",
  created_at: "tc.created_at",
  updated_at: "tc.updated_at",
};

// Columns that PATCH is allowed to change (fixed list = safe to put in SQL)
const PATCHABLE_COLUMNS = [
  "sport_id",
  "court_type",
  "amount",
  "is_available",
] as const;

// Reads the Postgres error code from an unknown error
function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

// Message used when UNIQUE (turf_id, sport_id, court_type) is violated
const DUPLICATE_MESSAGE =
  "This turf already has a court with the same sport and court type";

export const courtRepository = {
  // SELECT one court by primary key. Returns null when not found.
  async findById(id: number): Promise<Court | null> {
    const { rows } = await pool.query<CourtRow>(
      `${SELECT_COURT} WHERE tc.court_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // INSERT a new court, then read it back (so we also get sport_name).
  async create(input: CreateCourtInput): Promise<Court> {
    try {
      const { rows } = await pool.query<{ court_id: string }>(
        `INSERT INTO turf_courts (turf_id, sport_id, court_type, amount, is_available)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING court_id`,
        [
          input.turf_id,
          input.sport_id,
          input.court_type,
          input.amount,
          input.is_available,
        ],
      );

      const court = await courtRepository.findById(Number(rows[0].court_id));
      if (!court) throw new Error("Court not found after insert");
      return court;
    } catch (error) {
      // 23505 = unique violation
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error; // any other error goes to handleApiError
    }
  },

  // SELECT with filters + sort + pagination.
  // Returns the current page courts AND the total count (for total_pages).
  async findAll(
    query: ListCourtsQuery,
  ): Promise<{ courts: Court[]; total: number }> {
    const { page, limit, turf_id, sport_id, court_type, is_available } = query;
    const offset = (page - 1) * limit;

    // Build the WHERE clause only from the filters that were sent.
    // Values always go through $ placeholders, never directly into the string.
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (turf_id !== undefined) {
      values.push(turf_id);
      conditions.push(`tc.turf_id = $${values.length}`);
    }
    if (sport_id !== undefined) {
      values.push(sport_id);
      conditions.push(`tc.sport_id = $${values.length}`);
    }
    if (court_type !== undefined) {
      values.push(court_type);
      conditions.push(`tc.court_type = $${values.length}`);
    }
    if (is_available !== undefined) {
      values.push(is_available);
      conditions.push(`tc.is_available = $${values.length}`);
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
        `SELECT COUNT(*) FROM turf_courts tc ${where}`,
        values,
      ),
      pool.query<CourtRow>(
        `${SELECT_COURT}
         ${where}
         ORDER BY ${sortColumn} ${sortOrder}, tc.court_id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      courts: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  // Full UPDATE (used by PUT). Returns null if the id does not exist.
  async update(id: number, input: UpdateCourtInput): Promise<Court | null> {
    try {
      const { rows } = await pool.query<{ court_id: string }>(
        `UPDATE turf_courts
         SET sport_id = $1,
             court_type = $2,
             amount = $3,
             is_available = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE court_id = $5
         RETURNING court_id`,
        [input.sport_id, input.court_type, input.amount, input.is_available, id],
      );
      if (!rows[0]) return null;
      return courtRepository.findById(id);
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  // Partial UPDATE (used by PATCH). Only the fields that were sent are changed.
  async patch(id: number, input: PatchCourtInput): Promise<Court | null> {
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
      return courtRepository.findById(id);
    }

    // updated_at is always refreshed. The id is the last placeholder.
    values.push(id);

    try {
      const { rows } = await pool.query<{ court_id: string }>(
        `UPDATE turf_courts
         SET ${setClauses.join(", ")}, updated_at = CURRENT_TIMESTAMP
         WHERE court_id = $${values.length}
         RETURNING court_id`,
        values,
      );
      if (!rows[0]) return null;
      return courtRepository.findById(id);
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  // DELETE by id. Returns true if deleted, false if the id was not found.
  // bookings.court_id uses ON DELETE RESTRICT, so a court that has bookings
  // cannot be deleted. Postgres throws 23503 and we convert it to a 409.
  async delete(id: number): Promise<boolean> {
    try {
      const { rowCount } = await pool.query(
        `DELETE FROM turf_courts WHERE court_id = $1`,
        [id],
      );
      return (rowCount ?? 0) > 0;
    } catch (error) {
      if (getPgErrorCode(error) === "23503") {
        throw new ConflictError(
          "Cannot delete this court because it has bookings. Set is_available to false instead",
        );
      }
      throw error;
    }
  },
};

