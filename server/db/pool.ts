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

if (!globalForPg.pgPool) {
  // Without an 'error' listener, an idle client error (DB restart, network drop)
  // is an unhandled 'error' event and crashes the Node process.
  pool.on("error", (err) => {
    console.error("[pg pool] idle client error:", err);
  });
}

globalForPg.pgPool = pool;