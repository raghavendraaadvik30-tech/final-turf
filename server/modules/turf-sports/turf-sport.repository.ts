import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { TurfSport } from "./turf-sport.types";
import type {
  CreateTurfSportInput,
  ListTurfSportsQuery,
  PatchTurfSportInput,
  UpdateTurfSportInput,
} from "./turf-sport.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

// Base SELECT used by findById and findAll.
// JOIN sports so every row comes with its sport_name.
const SELECT_TURF_SPORT = `
  SELECT ts.turf_sport_id, ts.turf_id, ts.sport_id, s.sport_name,
         ts.is_available, ts.created_at
  FROM turf_sports ts
  JOIN sports s ON s.sport_id = ts.sport_id`;

// Raw row from Postgres. BIGINT comes as string.
type TurfSportRow = {
  turf_sport_id: string;
  turf_id: string;
  sport_id: string;
  sport_name: string;
  is_available: boolean;
  created_at: Date;
};

// Converts a DB row into the clean object used by the API
function mapRow(row: TurfSportRow): TurfSport {
  return {
    turf_sport_id: Number(row.turf_sport_id),
    turf_id: row.turf_id,
    sport_id: Number(row.sport_id),
    sport_name: row.sport_name,
    is_available: row.is_available,
    created_at: row.created_at.toISOString(),
  };
}

// Maps sort_by to a real (qualified) column name.
// Only these columns can ever reach the ORDER BY clause.
const SORT_COLUMNS: Record<ListTurfSportsQuery["sort_by"], string> = {
  turf_sport_id: "ts.turf_sport_id",
  sport_name: "s.sport_name",
  created_at: "ts.created_at",
};

// Columns that PATCH is allowed to change (fixed list = safe to put in SQL)
const PATCHABLE_COLUMNS = ["sport_id", "is_available"] as const;

// Reads the Postgres error code from an unknown error
function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

// Message used when UNIQUE (turf_id, sport_id) is violated
const DUPLICATE_MESSAGE = "This sport is already added to this turf";

export const turfSportRepository = {
  // SELECT one row by primary key. Returns null when not found.
  async findById(id: number): Promise<TurfSport | null> {
    const { rows } = await pool.query<TurfSportRow>(
      `${SELECT_TURF_SPORT} WHERE ts.turf_sport_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // INSERT a new row, then read it back (so we also get sport_name).
  async create(input: CreateTurfSportInput): Promise<TurfSport> {
    try {
      const { rows } = await pool.query<{ turf_sport_id: string }>(
        `INSERT INTO turf_sports (turf_id, sport_id, is_available)
         VALUES ($1, $2, $3)
         RETURNING turf_sport_id`,
        [input.turf_id, input.sport_id, input.is_available],
      );

      const turfSport = await turfSportRepository.findById(
        Number(rows[0].turf_sport_id),
      );
      if (!turfSport) throw new Error("Turf sport not found after insert");
      return turfSport;
    } catch (error) {
      // 23505 = unique violation
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error; // any other error goes to handleApiError
    }
  },

  // Checks if the turf has at least one court for the given sport.
  // Used to protect courts from becoming invisible when a link is deleted or changed.
  async hasCourts(turfId: string, sportId: number): Promise<boolean> {
    const { rows } = await pool.query(
      `SELECT 1 FROM turf_courts WHERE turf_id = $1 AND sport_id = $2 LIMIT 1`,
      [turfId, sportId],
    );
    return rows.length > 0;
  },

  // SELECT with filters + search + sort + pagination.
  // Returns the current page rows AND the total count (for total_pages).
  async findAll(
    query: ListTurfSportsQuery,
  ): Promise<{ turfSports: TurfSport[]; total: number }> {
    const { page, limit, turf_id, sport_id, is_available, search } = query;
    const offset = (page - 1) * limit;

    // Build the WHERE clause only from the filters that were sent.
    // Values always go through $ placeholders, never directly into the string.
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (turf_id !== undefined) {
      values.push(turf_id);
      conditions.push(`ts.turf_id = $${values.length}`);
    }
    if (sport_id !== undefined) {
      values.push(sport_id);
      conditions.push(`ts.sport_id = $${values.length}`);
    }
    if (is_available !== undefined) {
      values.push(is_available);
      conditions.push(`ts.is_available = $${values.length}`);
    }
    if (search !== "") {
      values.push(`%${search}%`); // ILIKE = case-insensitive search
      conditions.push(`s.sport_name ILIKE $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    // sort_by comes from a fixed map and order from a Zod enum, so both are safe
    const sortColumn = SORT_COLUMNS[query.sort_by];
    const sortOrder = query.order === "asc" ? "ASC" : "DESC";

    // LIMIT and OFFSET use the next two placeholder numbers
    const limitPlaceholder = `$${values.length + 1}`;
    const offsetPlaceholder = `$${values.length + 2}`;

    // The count query also joins sports, because the search uses sport_name
    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*)
         FROM turf_sports ts
         JOIN sports s ON s.sport_id = ts.sport_id
         ${where}`,
        values,
      ),
      pool.query<TurfSportRow>(
        `${SELECT_TURF_SPORT}
         ${where}
         ORDER BY ${sortColumn} ${sortOrder}, ts.turf_sport_id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      turfSports: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  // Full UPDATE (used by PUT). Returns null if the id does not exist.
  async update(
    id: number,
    input: UpdateTurfSportInput,
  ): Promise<TurfSport | null> {
    try {
      const { rows } = await pool.query<{ turf_sport_id: string }>(
        `UPDATE turf_sports
         SET sport_id = $1, is_available = $2
         WHERE turf_sport_id = $3
         RETURNING turf_sport_id`,
        [input.sport_id, input.is_available, id],
      );
      if (!rows[0]) return null;
      return turfSportRepository.findById(id);
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  // Partial UPDATE (used by PATCH). Only the fields that were sent are changed.
  // (This table has no updated_at column, so nothing else is touched.)
  async patch(
    id: number,
    input: PatchTurfSportInput,
  ): Promise<TurfSport | null> {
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
      return turfSportRepository.findById(id);
    }

    // The id is the last placeholder
    values.push(id);

    try {
      const { rows } = await pool.query<{ turf_sport_id: string }>(
        `UPDATE turf_sports
         SET ${setClauses.join(", ")}
         WHERE turf_sport_id = $${values.length}
         RETURNING turf_sport_id`,
        values,
      );
      if (!rows[0]) return null;
      return turfSportRepository.findById(id);
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  // DELETE by id. Returns true if deleted, false if the id was not found.
  // No other table has a foreign key to this one. The "has courts" rule
  // is checked in the service before this method is called.
  async delete(id: number): Promise<boolean> {
    const { rowCount } = await pool.query(
      `DELETE FROM turf_sports WHERE turf_sport_id = $1`,
      [id],
    );
    return (rowCount ?? 0) > 0;
  },
};

