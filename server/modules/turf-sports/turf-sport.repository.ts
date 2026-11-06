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
  SELECT ts.turf_sport_id, ts.sport_id, s.sport_name,
         ts.is_available, ts.created_at
  FROM turf_sports ts
  JOIN sports s ON s.sport_id = ts.sport_id`;

// Raw row from Postgres. BIGINT comes as string.
type TurfSportRow = {
  turf_sport_id: string;
  sport_id: string;
  sport_name: string;
  is_available: boolean;
  created_at: Date;
};

// Converts a DB row into the clean object used by the API
function mapRow(row: TurfSportRow): TurfSport {
  return {
    turf_sport_id: Number(row.turf_sport_id),
    sport_id: Number(row.sport_id),
    sport_name: row.sport_name,
    is_available: row.is_available,
    created_at: row.created_at.toISOString(),
  };
}

// Maps sort_by to a real (qualified) column name.
const SORT_COLUMNS: Record<ListTurfSportsQuery["sort_by"], string> = {
  turf_sport_id: "ts.turf_sport_id",
  sport_name: "s.sport_name",
  created_at: "ts.created_at",
};

// Columns that PATCH is allowed to change
const PATCHABLE_COLUMNS = ["sport_id", "is_available"] as const;

function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

const DUPLICATE_MESSAGE = "This sport is already added";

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
        `INSERT INTO turf_sports (sport_id, is_available)
         VALUES ($1, $2)
         RETURNING turf_sport_id`,
        [input.sport_id, input.is_available],
      );

      const turfSport = await turfSportRepository.findById(
        Number(rows[0].turf_sport_id),
      );
      if (!turfSport) throw new Error("Turf sport not found after insert");
      return turfSport;
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  // Checks if at least one court exists for the given sport.
  async hasCourts(_turfId: string | undefined, sportId: number): Promise<boolean> {
    const { rows } = await pool.query(
      `SELECT 1 FROM turf_courts WHERE sport_id = $1 LIMIT 1`,
      [sportId],
    );
    return rows.length > 0;
  },

  // SELECT with filters + search + sort + pagination.
  async findAll(
    query: ListTurfSportsQuery,
  ): Promise<{ turfSports: TurfSport[]; total: number }> {
    const { page, limit, sport_id, is_available, search } = query;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (sport_id !== undefined) {
      values.push(sport_id);
      conditions.push(`ts.sport_id = $${values.length}`);
    }
    if (is_available !== undefined) {
      values.push(is_available);
      conditions.push(`ts.is_available = $${values.length}`);
    }
    if (search !== "") {
      values.push(`%${search}%`);
      conditions.push(`s.sport_name ILIKE $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const sortColumn = SORT_COLUMNS[query.sort_by];
    const sortOrder = query.order === "asc" ? "ASC" : "DESC";

    const limitPlaceholder = `$${values.length + 1}`;
    const offsetPlaceholder = `$${values.length + 2}`;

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

  // Full UPDATE (used by PUT).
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

  // Partial UPDATE (used by PATCH).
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

    if (setClauses.length === 0) {
      return turfSportRepository.findById(id);
    }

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

  // DELETE by id.
  async delete(id: number): Promise<boolean> {
    const { rowCount } = await pool.query(
      `DELETE FROM turf_sports WHERE turf_sport_id = $1`,
      [id],
    );
    return (rowCount ?? 0) > 0;
  },
};
