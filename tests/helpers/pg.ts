import { vi } from "vitest";

export type PgResult = { rows: unknown[]; rowCount?: number };
export type PgRule = {
  // The rule applies when the SQL text contains this substring.
  match: string;
  // A fixed result, an error to throw, or a function of (sql, params).
  result: PgResult | Error | ((sql: string, params?: unknown[]) => PgResult | Error);
};

// Fake pg client for transaction tests. Rules are checked in order and the first
// match wins, so put specific rules before general ones. Anything unmatched
// (BEGIN, COMMIT, ROLLBACK, UPDATE ...) returns an empty result.
export function makeClient(rules: PgRule[]) {
  const query = vi.fn(async (sql: string, params?: unknown[]) => {
    const rule = rules.find((r) => sql.includes(r.match));
    const out = rule
      ? typeof rule.result === "function"
        ? rule.result(sql, params)
        : rule.result
      : { rows: [] };
    if (out instanceof Error) throw out;
    return out;
  });
  const release = vi.fn();
  return { query, release };
}

// SQL statements issued, in order (handy for asserting BEGIN / COMMIT / ROLLBACK)
export function statements(client: { query: { mock: { calls: unknown[][] } } }): string[] {
  return client.query.mock.calls.map((c) => String(c[0]).trim());
}

export function callsMatching(
  client: { query: { mock: { calls: unknown[][] } } },
  fragment: string,
): unknown[][] {
  return client.query.mock.calls.filter((c) => String(c[0]).includes(fragment));
}

export const pgError = (code: string, constraint?: string) =>
  Object.assign(new Error(`pg ${code}`), { code, constraint });
