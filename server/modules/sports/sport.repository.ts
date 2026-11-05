import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { Sport } from "./sport.types";
import type {
  CreateSportInput,
  ListSportsQuery,
  PatchSportInput,
  UpdateSportInput,
} from "./sport.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

// Columns we return in every query (keeps SELECT/RETURNING consistent)
const COLUMNS = "sport_id, sport_name, created_at";

// Shape of a raw row coming from Postgres
type SportRow = {
  sport_id: string; // pg returns BIGINT as string
  sport_name: string;
  created_at: Date;
};

// Converts a DB row into the clean Sport object used by the API
function mapRow(row: SportRow): Sport {
  return {
    sport_id: Number(row.sport_id),
    sport_name: row.sport_name,
    created_at: row.created_at.toISOString(),
  };
}

// Reads the Postgres error code from an unknown error
function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

export const sportRepository = {
  // INSERT a new sport. sport_id and created_at are auto-filled by DB.
  async create(input: CreateSportInput): Promise<Sport> {
    try {
      const { rows } = await pool.query<SportRow>(
        `INSERT INTO sports (sport_name) VALUES ($1) RETURNING ${COLUMNS}`,
        [input.sport_name], // $1 placeholder = safe from SQL injection
      );
      return mapRow(rows[0]);
    } catch (error) {
      // 23505 = unique violation (sport_name already exists)
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError("Sport name already exists");
      }
      throw error; // any other error goes to handleApiError
    }
  },

  // SELECT one sport by primary key. Returns null when not found.
  async findById(id: number): Promise<Sport | null> {
    const { rows } = await pool.query<SportRow>(
      `SELECT ${COLUMNS} FROM sports WHERE sport_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // SELECT with search + sort + pagination.
  // Returns the current page sports AND the total count (for total_pages).
  async findAll(
    query: ListSportsQuery,
  ): Promise<{ sports: Sport[]; total: number }> {
    const { page, limit, search, sort_by, order } = query;

    // page 1 -> skip 0 rows, page 2 -> skip `limit` rows, and so on
    const offset = (page - 1) * limit;

    // ILIKE = case-insensitive search, % = match anything around the text
    const pattern = `%${search}%`;

    // sort_by and order cannot use $ placeholders, so they go in the string.
    // This is safe ONLY because Zod enum already validated them.
    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) FROM sports WHERE sport_name ILIKE $1`,
        [pattern],
      ),
      pool.query<SportRow>(
        `SELECT ${COLUMNS} FROM sports
         WHERE sport_name ILIKE $1
         ORDER BY ${sort_by} ${order === "asc" ? "ASC" : "DESC"}
         LIMIT $2 OFFSET $3`,
        [pattern, limit, offset],
      ),
    ]);

    return {
      sports: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count), // COUNT(*) comes as string
    };
  },

  // Full UPDATE (used by PUT). Returns null if the id does not exist.
  async update(id: number, input: UpdateSportInput): Promise<Sport | null> {
    try {
      const { rows } = await pool.query<SportRow>(
        `UPDATE sports SET sport_name = $1
         WHERE sport_id = $2
         RETURNING ${COLUMNS}`,
        [input.sport_name, id],
      );
      return rows[0] ? mapRow(rows[0]) : null;
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError("Sport name already exists");
      }
      throw error;
    }
  },

  // Partial UPDATE (used by PATCH). Only the fields that were sent are changed.
  // The SET clause is built dynamically, so adding new columns later is easy.
  async patch(id: number, input: PatchSportInput): Promise<Sport | null> {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (input.sport_name !== undefined) {
      values.push(input.sport_name);
      setClauses.push(`sport_name = $${values.length}`);
    }

    // Nothing to change: just return the current record
    if (setClauses.length === 0) {
      return sportRepository.findById(id);
    }

    // The id is always the last placeholder
    values.push(id);

    try {
      const { rows } = await pool.query<SportRow>(
        `UPDATE sports SET ${setClauses.join(", ")}
         WHERE sport_id = $${values.length}
         RETURNING ${COLUMNS}`,
        values,
      );
      return rows[0] ? mapRow(rows[0]) : null;
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError("Sport name already exists");
      }
      throw error;
    }
  },

  // DELETE by id. Returns true if deleted, false if the id was not found.
  // turf_sports, turf_courts and bookings reference sports with ON DELETE RESTRICT,
  // so a sport that is in use cannot be deleted. Postgres throws 23503
  // (foreign key violation) and we convert it to a clear 409 message.
  async delete(id: number): Promise<boolean> {
    try {
      const { rowCount } = await pool.query(
        `DELETE FROM sports WHERE sport_id = $1`,
        [id],
      );
      return (rowCount ?? 0) > 0;
    } catch (error) {
      if (getPgErrorCode(error) === "23503") {
        throw new ConflictError(
          "Cannot delete this sport because it is used by turfs or bookings",
        );
      }
      throw error;
    }
  },
};

