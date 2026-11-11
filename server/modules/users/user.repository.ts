import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { User } from "./user.types";
import type { ListUsersQuery } from "./user.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

// Columns we return in every query (keeps SELECT/RETURNING consistent)
const COLUMNS = "user_id, clerk_id, created_at, updated_at";

// Shape of a raw row coming from Postgres
type UserRow = {
  user_id: string; // pg returns BIGINT as string
  clerk_id: string;
  created_at: Date;
  updated_at: Date;
};

// Converts a DB row into the clean User object used by the API
function mapRow(row: UserRow): User {
  return {
    user_id: Number(row.user_id),
    clerk_id: row.clerk_id,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

// Postgres error code 23505 = unique constraint violation
// (here: clerk_id already exists)
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "23505"
  );
}

export const userRepository = {
  // INSERT a new user. user_id, created_at, updated_at are auto-filled by DB.
  async create(clerkId: string): Promise<User> {
    try {
      const { rows } = await pool.query<UserRow>(
        `INSERT INTO users (clerk_id) VALUES ($1) RETURNING ${COLUMNS}`,
        [clerkId], // $1 placeholder = safe from SQL injection
      );
      return mapRow(rows[0]);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError("clerk_id already exists");
      }
      throw error; // any other error goes to handleApiError
    }
  },

  // SELECT one user by primary key. Returns null when not found.
  async findById(id: number): Promise<User | null> {
    const { rows } = await pool.query<UserRow>(
      `SELECT ${COLUMNS} FROM users WHERE user_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // SELECT one user by Clerk id (used by /api/users/me)
  async findByClerkId(clerkId: string): Promise<User | null> {
    const { rows } = await pool.query<UserRow>(
      `SELECT ${COLUMNS} FROM users WHERE clerk_id = $1`,
      [clerkId],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // SELECT with search + sort + pagination.
  // Returns the current page users AND the total count (for total_pages).
  async findAll(
    query: ListUsersQuery,
  ): Promise<{ users: User[]; total: number }> {
    const { page, limit, search, sort_by, order } = query;

    // page 1 -> skip 0 rows, page 2 -> skip `limit` rows, and so on
    const offset = (page - 1) * limit;

    // ILIKE = case-insensitive search, % = match anything around the text
    const pattern = `%${search}%`;

    // Run both queries at the same time to save time.
    // sort_by and order cannot use $ placeholders in SQL, so we put them in the
    // string directly. This is safe ONLY because Zod enum already validated them.
    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) FROM users WHERE clerk_id ILIKE $1`,
        [pattern],
      ),
      pool.query<UserRow>(
        `SELECT ${COLUMNS} FROM users
         WHERE clerk_id ILIKE $1
         ORDER BY ${sort_by} ${order === "asc" ? "ASC" : "DESC"}
         LIMIT $2 OFFSET $3`,
        [pattern, limit, offset],
      ),
    ]);

    return {
      users: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count), // COUNT(*) comes as string
    };
  },

  // UPDATE clerk_id and refresh updated_at. Returns null if the id does not exist.
  async update(id: number, clerkId: string): Promise<User | null> {
    try {
      const { rows } = await pool.query<UserRow>(
        `UPDATE users
         SET clerk_id = $1, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $2
         RETURNING ${COLUMNS}`,
        [clerkId, id],
      );
      return rows[0] ? mapRow(rows[0]) : null;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError("clerk_id already exists");
      }
      throw error;
    }
  },

  // DELETE by id. Returns true if a row was deleted, false if id was not found.
  // WARNING: turfs.user_id has ON DELETE CASCADE, so the user's turfs are deleted too.
  async delete(id: number): Promise<boolean> {
    const { rowCount } = await pool.query(
      `DELETE FROM users WHERE user_id = $1`,
      [id],
    );
    return (rowCount ?? 0) > 0;
  },

  // Check if a user owns any turf record
  async checkUserOwnsTurf(clerkId: string): Promise<boolean> {
    const { rows } = await pool.query<{ turf_id: string }>(
      `SELECT t.turf_id
       FROM turfs t
       JOIN users u ON u.user_id = t.user_id
       WHERE u.clerk_id = $1
       LIMIT 1`,
      [clerkId],
    );
    return rows.length > 0;
  },

  // DELETE by Clerk ID (used by DELETE /api/users/me)
  // Preserves historical bookings (bookings.user_id has ON DELETE SET NULL)
  async deleteByClerkId(clerkId: string): Promise<User | null> {
    const { rows } = await pool.query<UserRow>(
      `DELETE FROM users
       WHERE clerk_id = $1
       RETURNING ${COLUMNS}`,
      [clerkId],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },
};