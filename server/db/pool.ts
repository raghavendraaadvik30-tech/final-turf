import { Pool } from "pg";

// Next.js dev mode reloads files often, so we store the pool on globalThis
// to avoid creating a new pool (and new DB connections) on every reload.
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL || process.env.database_url,
    max: 15,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

globalForPg.pgPool = pool;