import { pool } from "@/server/db/pool";

export type PublicContact = {
  email: string;
  contact_number: string;
  location: string | null;
};

// Modalu add maadida turf nna landing page alli torsutte
export async function findPublicContact(): Promise<PublicContact | null> {
  const { rows } = await pool.query<PublicContact>(
    `SELECT email, contact_number, location
       FROM turfs
      ORDER BY created_at ASC
      LIMIT 1`
  );
  return rows[0] ?? null;
}

