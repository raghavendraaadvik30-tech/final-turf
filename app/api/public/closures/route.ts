import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { pool } from "@/server/db/pool";

export async function GET(req: NextRequest) {
  try {
    const turfId = req.nextUrl.searchParams.get("turf_id");

    const query = turfId
      ? `SELECT closure_id,
                TO_CHAR(closure_date, 'YYYY-MM-DD') AS closure_date,
                closure_type,
                title,
                description
         FROM turf_closures
         WHERE turf_id = $1
         ORDER BY closure_date ASC`
      : `SELECT closure_id,
                TO_CHAR(closure_date, 'YYYY-MM-DD') AS closure_date,
                closure_type,
                title,
                description
         FROM turf_closures
         ORDER BY closure_date ASC`;

    const values = turfId ? [turfId] : [];

    const { rows } = await pool.query<{
      closure_id: string;
      closure_date: string;
      closure_type: string;
      title: string;
      description: string | null;
    }>(query, values);

    return ok("Closures fetched successfully", {
      closures: rows.map((r) => ({
        closure_id: Number(r.closure_id),
        closure_date: r.closure_date,
        closure_type: r.closure_type,
        title: r.title,
        description: r.description,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

