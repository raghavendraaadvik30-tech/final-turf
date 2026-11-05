import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { Turf } from "./turf.types";
import type {
  CreateTurfInput,
  ListTurfsQuery,
  PatchTurfInput,
  UpdateTurfInput,
} from "./turf.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

const COLUMNS = `turf_id, user_id, email, contact_number, location, created_at, updated_at`;

// Raw row from Postgres. BIGINT comes as string.
type TurfRow = {
  turf_id: string;
  user_id: string | null;
  email: string;
  contact_number: string;
  location: string;
  created_at: Date;
  updated_at: Date;
};

// Converts a DB row into the clean Turf object used by the API
function mapRow(row: TurfRow): Turf {
  return {
    turf_id: row.turf_id,
    user_id: row.user_id === null ? null : Number(row.user_id),
    email: row.email,
    contact_number: row.contact_number,
    location: row.location,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

// Postgres error code 23503 = foreign key violation
function isForeignKeyViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "23503"
  );
}

export const turfRepository = {
  // INSERT a new turf. turf_id (UUID) and timestamps are auto-filled by DB.
  async create(ownerUserId: number, input: CreateTurfInput): Promise<Turf> {
    const { rows } = await pool.query<TurfRow>(
      `INSERT INTO turfs (user_id, email, contact_number, location)
       VALUES ($1, $2, $3, $4)
       RETURNING ${COLUMNS}`,
      [
        ownerUserId,
        input.email,
        input.contact_number,
        input.location,
      ],
    );
    return mapRow(rows[0]);
  },

  // SELECT one turf by UUID. Returns null when not found.
  async findById(id: string): Promise<Turf | null> {
    const { rows } = await pool.query<TurfRow>(
      `SELECT ${COLUMNS} FROM turfs WHERE turf_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // SELECT with search + sort + pagination.
  // Returns the current page turfs AND the total count (for total_pages).
  async findAll(
    query: ListTurfsQuery,
  ): Promise<{ turfs: Turf[]; total: number }> {
    const { page, limit, search, sort_by, order } = query;
    const offset = (page - 1) * limit;
    const pattern = `%${search}%`; // ILIKE = case-insensitive search

    // sort_by and order cannot use $ placeholders, so they go in the string.
    // This is safe ONLY because Zod enum already validated them.
    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) FROM turfs
         WHERE location ILIKE $1 OR email ILIKE $1 OR contact_number ILIKE $1`,
        [pattern],
      ),
      pool.query<TurfRow>(
        `SELECT ${COLUMNS} FROM turfs
         WHERE location ILIKE $1 OR email ILIKE $1 OR contact_number ILIKE $1
         ORDER BY ${sort_by} ${order === "asc" ? "ASC" : "DESC"}
         LIMIT $2 OFFSET $3`,
        [pattern, limit, offset],
      ),
    ]);

    return {
      turfs: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  // UPDATE all editable fields and refresh updated_at.
  // Returns null if the id does not exist.
  async update(id: string, input: UpdateTurfInput): Promise<Turf | null> {
    const { rows } = await pool.query<TurfRow>(
      `UPDATE turfs
       SET email = $1,
           contact_number = $2,
           location = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE turf_id = $4
       RETURNING ${COLUMNS}`,
      [
        input.email,
        input.contact_number,
        input.location,
        id,
      ],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // PATCH: dynamically updates only the fields provided.
  async patch(id: string, input: PatchTurfInput): Promise<Turf | null> {
    const setClauses: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    const allowedFields = ["email", "contact_number", "location"] as const;

    for (const field of allowedFields) {
      if (field in input && input[field] !== undefined) {
        setClauses.push(`${field} = $${paramIndex}`);
        values.push(input[field]);
        paramIndex++;
      }
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    setClauses.push("updated_at = CURRENT_TIMESTAMP");
    values.push(id);

    const { rows } = await pool.query<TurfRow>(
      `UPDATE turfs
       SET ${setClauses.join(", ")}
       WHERE turf_id = $${paramIndex}
       RETURNING ${COLUMNS}`,
      values,
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // DELETE by id. Returns true if deleted, false if not found.
  // Courts, hours, closures, blocked slots are removed by ON DELETE CASCADE.
  // But bookings.court_id is RESTRICT, so a turf that has bookings cannot be
  // deleted. Postgres throws 23503 and we convert it to a clear 409 message.
  async delete(id: string): Promise<boolean> {
    try {
      const { rowCount } = await pool.query(
        `DELETE FROM turfs WHERE turf_id = $1`,
        [id],
      );
      return (rowCount ?? 0) > 0;
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictError(
          "Cannot delete this turf because it has bookings",
        );
      }
      throw error;
    }
  },
};
