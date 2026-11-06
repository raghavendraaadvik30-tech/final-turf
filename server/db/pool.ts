import { Pool } from "pg";

// Next.js dev mode reloads files often, so we store the pool on globalThis
// to avoid creating a new pool (and new DB connections) on every reload.
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL || process.env.database_url, // from .env
    max: 10, // maximum connections in the pool
    idleTimeoutMillis: 30_000, // close idle connections after 30s
  });

// Reuse the same pool in development only
if (process.env.NODE_ENV !== "production") {
  globalForPg.pgPool = pool;
}