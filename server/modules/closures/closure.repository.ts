import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { Closure, ClosureType } from "./closure.types";
import type {
  CreateClosureInput,
  ListClosuresQuery,
  PatchClosureInput,
  UpdateClosureInput,
} from "./closure.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

// closure_date is converted to text in SQL (to_char) on purpose.
// If we let the pg driver read a DATE column, it creates a JS Date in the
// server timezone and the date can shift by one day. A plain string is safe.
const COLUMNS = `closure_id, turf_id,
  to_char(closure_date, 'YYYY-MM-DD') AS closure_date,
  closure_type, title, description, created_by, created_at, updated_at`;

// Raw row from Postgres. BIGINT comes as string.
type ClosureRow = {
  closure_id: string;
  turf_id: string;
  closure_date: string;
  closure_type: ClosureType;
  title: string;
  description: string | null;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
};

// Converts a DB row into the clean Closure object used by the API
function mapRow(row: ClosureRow): Closure {
  return {
    closure_id: Number(row.closure_id),
    turf_id: row.turf_id,
    closure_date: row.closure_date,
    closure_type: row.closure_type,
    title: row.title,
    description: row.description,
    created_by: row.created_by === null ? null : Number(row.created_by),
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

// Maps sort_by to the real table column. The column names are qualified with the
// table name so ORDER BY sorts the real DATE column, not the text alias above.
const SORT_COLUMNS: Record<ListClosuresQuery["sort_by"], string> = {
  closure_id: "turf_closures.closure_id",
  closure_date: "turf_closures.closure_date",
  closure_type: "turf_closures.closure_type",
  title: "turf_closures.title",
  created_at: "turf_closures.created_at",
  updated_at: "turf_closures.updated_at",
};

// Columns that PATCH is allowed to change (fixed list = safe to put in SQL)
const PATCHABLE_COLUMNS = [
  "closure_date",
  "closure_type",
  "title",
  "description",
] as const;

// Reads the Postgres error code from an unknown error
function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

// Message used when UNIQUE (turf_id, closure_date) is violated
const DUPLICATE_MESSAGE = "This turf already has a closure on this date";

export const closureRepository = {
  // INSERT a new closure. closure_id and timestamps are auto-filled by DB.
  async create(
    input: CreateClosureInput,
    createdBy: number,
  ): Promise<Closure> {
    try {
      const { rows } = await pool.query<ClosureRow>(
        `INSERT INTO turf_closures
           (turf_id, closure_date, closure_type, title, description, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${COLUMNS}`,
        [
          input.turf_id,
          input.closure_date,
          input.closure_type,
          input.title,
          input.description,
          createdBy,
        ],
      );
      return mapRow(rows[0]);
    } catch (error) {
      // 23505 = unique violation
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error; // any other error goes to handleApiError
    }
  },

  // SELECT one closure by primary key. Returns null when not found.
  async findById(id: number): Promise<Closure | null> {
    const { rows } = await pool.query<ClosureRow>(
      `SELECT ${COLUMNS} FROM turf_closures WHERE closure_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // SELECT with filters + search + sort + pagination.
  // Returns the current page closures AND the total count (for total_pages).
  async findAll(
    query: ListClosuresQuery,
  ): Promise<{ closures: Closure[]; total: number }> {
    const { page, limit, turf_id, closure_type, search, from_date, to_date } =
      query;
    const offset = (page - 1) * limit;

    // Build the WHERE clause only from the filters that were sent.
    // Values always go through $ placeholders, never directly into the string.
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (turf_id !== undefined) {
      values.push(turf_id);
      conditions.push(`turf_id = $${values.length}`);
    }
    if (closure_type !== undefined) {
      values.push(closure_type);
      conditions.push(`closure_type = $${values.length}`);
    }
    if (search !== "") {
      values.push(`%${search}%`); // ILIKE = case-insensitive search
      conditions.push(`title ILIKE $${values.length}`);
    }
    if (from_date !== undefined) {
      values.push(from_date);
      conditions.push(`closure_date >= $${values.length}`);
    }
    if (to_date !== undefined) {
      values.push(to_date);
      conditions.push(`closure_date <= $${values.length}`);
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
        `SELECT COUNT(*) FROM turf_closures ${where}`,
        values,
      ),
      pool.query<ClosureRow>(
        `SELECT ${COLUMNS} FROM turf_closures
         ${where}
         ORDER BY ${sortColumn} ${sortOrder}, turf_closures.closure_id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      closures: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  // Full UPDATE (used by PUT). Returns null if the id does not exist.
  // created_by is never changed: it always keeps the original creator.
  async update(id: number, input: UpdateClosureInput): Promise<Closure | null> {
    try {
      const { rows } = await pool.query<ClosureRow>(
        `UPDATE turf_closures
         SET closure_date = $1,
             closure_type = $2,
             title = $3,
             description = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE closure_id = $5
         RETURNING ${COLUMNS}`,
        [
          input.closure_date,
          input.closure_type,
          input.title,
          input.description,
          id,
        ],
      );
      return rows[0] ? mapRow(rows[0]) : null;
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  // Partial UPDATE (used by PATCH). Only the fields that were sent are changed.
  // description: null is a real value here and clears the description.
  async patch(id: number, input: PatchClosureInput): Promise<Closure | null> {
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
      return closureRepository.findById(id);
    }

    // updated_at is always refreshed. The id is the last placeholder.
    values.push(id);

    try {
      const { rows } = await pool.query<ClosureRow>(
        `UPDATE turf_closures
         SET ${setClauses.join(", ")}, updated_at = CURRENT_TIMESTAMP
         WHERE closure_id = $${values.length}
         RETURNING ${COLUMNS}`,
        values,
      );
      return rows[0] ? mapRow(rows[0]) : null;
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  // DELETE by id. Returns true if deleted, false if the id was not found.
  // No other table references this one, so delete is always safe.
  async delete(id: number): Promise<boolean> {
    const { rowCount } = await pool.query(
      `DELETE FROM turf_closures WHERE closure_id = $1`,
      [id],
    );
    return (rowCount ?? 0) > 0;
  },
};

