import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { CourtType } from "@/server/modules/courts/court.types";
import type { PriceOverride } from "./price-override.types";
import type {
  CreatePriceOverrideInput,
  ListPriceOverridesQuery,
  PatchPriceOverrideInput,
  UpdatePriceOverrideInput,
} from "./price-override.schema";

const SELECT_COLUMNS = `
  po.override_id, po.court_id, tc.court_type, s.sport_name,
  TO_CHAR(po.slot_date, 'YYYY-MM-DD') AS slot_date,
  po.start_time, po.price, po.created_by, po.updated_at`;

const FROM_JOINS = `
  FROM slot_price_overrides po
  JOIN turf_courts tc ON tc.court_id = po.court_id
  JOIN sports s ON s.sport_id = tc.sport_id`;

type PriceOverrideRow = {
  override_id: string;
  court_id: string;
  court_type: CourtType;
  sport_name: string;
  slot_date: string;
  start_time: string;
  price: string;
  created_by: string | null;
  updated_at: Date;
};

function mapRow(row: PriceOverrideRow): PriceOverride {
  return {
    override_id: Number(row.override_id),
    court_id: Number(row.court_id),
    court_type: row.court_type,
    sport_name: row.sport_name,
    slot_date: row.slot_date,
    start_time: row.start_time.slice(0, 5),
    price: Number(row.price),
    created_by: row.created_by ? Number(row.created_by) : null,
    updated_at: row.updated_at.toISOString(),
  };
}

const SORT_COLUMNS: Record<ListPriceOverridesQuery["sort_by"], string> = {
  override_id: "po.override_id",
  slot_date: "po.slot_date",
  start_time: "po.start_time",
  price: "po.price",
  updated_at: "po.updated_at",
};

const PATCHABLE_COLUMNS = ["slot_date", "start_time", "price"] as const;

function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

const DUPLICATE_MESSAGE =
  "A price override already exists for this court, date and start time";

let ensuredTable = false;
async function ensureTable(): Promise<void> {
  if (ensuredTable) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS slot_price_overrides (
          override_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          court_id BIGINT NOT NULL REFERENCES turf_courts(court_id) ON DELETE CASCADE,
          slot_date DATE NOT NULL,
          start_time TIME NOT NULL,
          price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          created_by BIGINT REFERENCES users(user_id) ON DELETE SET NULL,
          CONSTRAINT uq_override UNIQUE (court_id, slot_date, start_time)
      );
    `);
    ensuredTable = true;
  } catch (e) {
    console.error("Failed to ensure slot_price_overrides table:", e);
  }
}

export const priceOverrideRepository = {
  async findById(id: number): Promise<PriceOverride | null> {
    await ensureTable();
    const { rows } = await pool.query<PriceOverrideRow>(
      `SELECT ${SELECT_COLUMNS} ${FROM_JOINS} WHERE po.override_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  async findByCourtDateAndTime(
    courtId: number,
    slotDate: string,
    startTime: string,
  ): Promise<PriceOverride | null> {
    await ensureTable();
    const { rows } = await pool.query<PriceOverrideRow>(
      `SELECT ${SELECT_COLUMNS} ${FROM_JOINS}
       WHERE po.court_id = $1 AND po.slot_date = $2 AND po.start_time = $3`,
      [courtId, slotDate, startTime],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  async create(
    input: CreatePriceOverrideInput,
    userId?: number | null,
  ): Promise<PriceOverride> {
    await ensureTable();
    try {
      const { rows } = await pool.query<{ override_id: string }>(
        `INSERT INTO slot_price_overrides (court_id, slot_date, start_time, price, created_by)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING override_id`,
        [input.court_id, input.slot_date, input.start_time, input.price, userId ?? null],
      );

      const record = await priceOverrideRepository.findById(Number(rows[0].override_id));
      if (!record) throw new Error("Price override not found after insert");
      return record;
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  async findAll(
    query: ListPriceOverridesQuery,
  ): Promise<{ priceOverrides: PriceOverride[]; total: number }> {
    await ensureTable();
    const { page, limit, court_id, sport_id, slot_date, from_date, to_date } = query;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (court_id !== undefined) {
      values.push(court_id);
      conditions.push(`po.court_id = $${values.length}`);
    }
    if (sport_id !== undefined) {
      values.push(sport_id);
      conditions.push(`tc.sport_id = $${values.length}`);
    }
    if (slot_date !== undefined) {
      values.push(slot_date);
      conditions.push(`po.slot_date = $${values.length}`);
    }
    if (from_date !== undefined) {
      values.push(from_date);
      conditions.push(`po.slot_date >= $${values.length}`);
    }
    if (to_date !== undefined) {
      values.push(to_date);
      conditions.push(`po.slot_date <= $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const sortColumn = SORT_COLUMNS[query.sort_by];
    const sortOrder = query.order === "asc" ? "ASC" : "DESC";

    const limitPlaceholder = `$${values.length + 1}`;
    const offsetPlaceholder = `$${values.length + 2}`;

    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) ${FROM_JOINS} ${where}`,
        values,
      ),
      pool.query<PriceOverrideRow>(
        `SELECT ${SELECT_COLUMNS} ${FROM_JOINS}
         ${where}
         ORDER BY ${sortColumn} ${sortOrder}, po.override_id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      priceOverrides: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  async update(
    id: number,
    input: UpdatePriceOverrideInput,
  ): Promise<PriceOverride | null> {
    await ensureTable();
    try {
      const { rows } = await pool.query<{ override_id: string }>(
        `UPDATE slot_price_overrides
         SET slot_date = $1,
             start_time = $2,
             price = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE override_id = $4
         RETURNING override_id`,
        [input.slot_date, input.start_time, input.price, id],
      );
      if (!rows[0]) return null;
      return priceOverrideRepository.findById(id);
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  async patch(
    id: number,
    input: PatchPriceOverrideInput,
  ): Promise<PriceOverride | null> {
    await ensureTable();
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
      return priceOverrideRepository.findById(id);
    }

    values.push(id);

    try {
      const { rows } = await pool.query<{ override_id: string }>(
        `UPDATE slot_price_overrides
         SET ${setClauses.join(", ")}, updated_at = CURRENT_TIMESTAMP
         WHERE override_id = $${values.length}
         RETURNING override_id`,
        values,
      );
      if (!rows[0]) return null;
      return priceOverrideRepository.findById(id);
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  async delete(id: number): Promise<boolean> {
    await ensureTable();
    const { rowCount } = await pool.query(
      `DELETE FROM slot_price_overrides WHERE override_id = $1`,
      [id],
    );
    return (rowCount ?? 0) > 0;
  },
};

