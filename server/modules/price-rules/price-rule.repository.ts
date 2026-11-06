import { pool } from "@/server/db/pool";
import { ConflictError } from "@/server/lib/errors";
import type { CourtType } from "@/server/modules/courts/court.types";
import type { PriceRule } from "./price-rule.types";
import type {
  CreatePriceRuleInput,
  ListPriceRulesQuery,
  PatchPriceRuleInput,
  UpdatePriceRuleInput,
} from "./price-rule.schema";

// Repository layer: ONLY SQL queries live here. No business logic.

// Every rule is returned together with court type and sport name.
const SELECT_COLUMNS = `
  r.rule_id, r.court_id, tc.court_type, s.sport_name,
  r.day_of_week, r.start_time, r.price, r.created_at, r.updated_at`;

const FROM_JOINS = `
  FROM slot_price_rules r
  JOIN turf_courts tc ON tc.court_id = r.court_id
  JOIN sports s ON s.sport_id = tc.sport_id`;

// Day names by day_of_week number. Same numbering as turf_operating_hours.
const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Raw row from Postgres. BIGINT and NUMERIC come as strings, TIME as "HH:MM:SS".
type PriceRuleRow = {
  rule_id: string;
  court_id: string;
  court_type: CourtType;
  sport_name: string;
  day_of_week: number | null; // SMALLINT comes as number
  start_time: string;
  price: string;
  created_at: Date;
  updated_at: Date;
};

// Converts a DB row into the clean object used by the API
function mapRow(row: PriceRuleRow): PriceRule {
  return {
    rule_id: Number(row.rule_id),
    court_id: Number(row.court_id),
    court_type: row.court_type,
    sport_name: row.sport_name,
    day_of_week: row.day_of_week,
    day_name: row.day_of_week === null ? "Every day" : DAY_NAMES[row.day_of_week],
    start_time: row.start_time.slice(0, 5), // "18:00:00" -> "18:00"
    price: Number(row.price),
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

// Maps sort_by to a real (qualified) column name.
// Only these columns can ever reach the ORDER BY clause.
const SORT_COLUMNS: Record<ListPriceRulesQuery["sort_by"], string> = {
  rule_id: "r.rule_id",
  day_of_week: "r.day_of_week",
  start_time: "r.start_time",
  price: "r.price",
  created_at: "r.created_at",
  updated_at: "r.updated_at",
};

// Columns that PATCH is allowed to change (fixed list = safe to put in SQL)
const PATCHABLE_COLUMNS = ["day_of_week", "start_time", "price"] as const;

// Reads the Postgres error code from an unknown error
function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

// Message used when the unique index uq_price_rule
// (court_id, day_of_week or "every day", start_time) is violated
const DUPLICATE_MESSAGE =
  "A price rule already exists for this court, day and start time";

let ensuredTable = false;
async function ensureTable(): Promise<void> {
  if (ensuredTable) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS slot_price_rules (
          rule_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          court_id BIGINT NOT NULL REFERENCES turf_courts(court_id) ON DELETE CASCADE,
          day_of_week SMALLINT CHECK (day_of_week BETWEEN 0 AND 6),
          start_time TIME NOT NULL,
          price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS uq_price_rule
      ON slot_price_rules (
          court_id,
          COALESCE(day_of_week, -1),
          start_time
      );
    `);
    ensuredTable = true;
  } catch (e) {
    console.error("Failed to ensure slot_price_rules table:", e);
  }
}

export const priceRuleRepository = {
  // SELECT one rule by primary key. Returns null when not found.
  async findById(id: number): Promise<PriceRule | null> {
    await ensureTable();
    const { rows } = await pool.query<PriceRuleRow>(
      `SELECT ${SELECT_COLUMNS} ${FROM_JOINS} WHERE r.rule_id = $1`,
      [id],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  },

  // INSERT a new rule, then read it back (so we also get court_type, sport_name, etc.).
  async create(input: CreatePriceRuleInput): Promise<PriceRule> {
    await ensureTable();
    try {
      const { rows } = await pool.query<{ rule_id: string }>(
        `INSERT INTO slot_price_rules (court_id, day_of_week, start_time, price)
         VALUES ($1, $2, $3, $4)
         RETURNING rule_id`,
        [input.court_id, input.day_of_week, input.start_time, input.price],
      );

      const rule = await priceRuleRepository.findById(Number(rows[0].rule_id));
      if (!rule) throw new Error("Price rule not found after insert");
      return rule;
    } catch (error) {
      // 23505 = unique violation
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error; // any other error goes to handleApiError
    }
  },

  // SELECT with filters + sort + pagination.
  // Returns the current page rules AND the total count (for total_pages).
  async findAll(
    query: ListPriceRulesQuery,
  ): Promise<{ priceRules: PriceRule[]; total: number }> {
    await ensureTable();
    const { page, limit, court_id, sport_id, day_of_week } = query;
    const offset = (page - 1) * limit;

    // Build the WHERE clause only from the filters that were sent.
    // Values always go through $ placeholders, never directly into the string.
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (court_id !== undefined) {
      values.push(court_id);
      conditions.push(`r.court_id = $${values.length}`);
    }
    if (sport_id !== undefined) {
      values.push(sport_id);
      conditions.push(`tc.sport_id = $${values.length}`);
    }
    if (day_of_week !== undefined) {
      values.push(day_of_week);
      conditions.push(`r.day_of_week = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    // sort_by comes from a fixed map and order from a Zod enum, so both are safe.
    // "Every day" rules (day_of_week is null) are treated as the lowest value.
    const sortColumn = SORT_COLUMNS[query.sort_by];
    const sortOrder = query.order === "asc" ? "ASC NULLS FIRST" : "DESC NULLS LAST";

    // LIMIT and OFFSET use the next two placeholder numbers
    const limitPlaceholder = `$${values.length + 1}`;
    const offsetPlaceholder = `$${values.length + 2}`;

    const [countResult, listResult] = await Promise.all([
      pool.query<{ count: string }>(
        `SELECT COUNT(*) ${FROM_JOINS} ${where}`,
        values,
      ),
      pool.query<PriceRuleRow>(
        `SELECT ${SELECT_COLUMNS} ${FROM_JOINS}
         ${where}
         ORDER BY ${sortColumn} ${sortOrder}, r.rule_id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        [...values, limit, offset],
      ),
    ]);

    return {
      priceRules: listResult.rows.map(mapRow),
      total: Number(countResult.rows[0].count),
    };
  },

  // Full UPDATE (used by PUT). Returns null if the id does not exist.
  async update(
    id: number,
    input: UpdatePriceRuleInput,
  ): Promise<PriceRule | null> {
    await ensureTable();
    try {
      const { rows } = await pool.query<{ rule_id: string }>(
        `UPDATE slot_price_rules
         SET day_of_week = $1,
             start_time = $2,
             price = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE rule_id = $4
         RETURNING rule_id`,
        [input.day_of_week, input.start_time, input.price, id],
      );
      if (!rows[0]) return null;
      return priceRuleRepository.findById(id);
    } catch (error) {
      if (getPgErrorCode(error) === "23505") {
        throw new ConflictError(DUPLICATE_MESSAGE);
      }
      throw error;
    }
  },

  // Partial UPDATE (used by PATCH). Only the fields that were sent are changed.
  // day_of_week: null is a real value here and means "every day".
  async patch(
    id: number,
    input: PatchPriceRuleInput,
  ): Promise<PriceRule | null> {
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

    // Nothing to change: just return the current record
    if (setClauses.length === 0) {
      return priceRuleRepository.findById(id);
    }

    // updated_at is always refreshed. The id is the last placeholder.
    values.push(id);

    try {
      const { rows } = await pool.query<{ rule_id: string }>(
        `UPDATE slot_price_rules
         SET ${setClauses.join(", ")}, updated_at = CURRENT_TIMESTAMP
         WHERE rule_id = $${values.length}
         RETURNING rule_id`,
        values,
      );
      if (!rows[0]) return null;
      return priceRuleRepository.findById(id);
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
    await ensureTable();
    const { rowCount } = await pool.query(
      `DELETE FROM slot_price_rules WHERE rule_id = $1`,
      [id],
    );
    return (rowCount ?? 0) > 0;
  },
};

