import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/server/db/pool", () => ({ pool: { query: m.query } }));

import { ConflictError } from "@/server/lib/errors";
import { courtRepository } from "@/server/modules/courts/court.repository";
import { sportRepository } from "@/server/modules/sports/sport.repository";
import { turfRepository } from "@/server/modules/turfs/turf.repository";
import { userRepository } from "@/server/modules/users/user.repository";
import { pgError } from "../helpers/pg";

const D = new Date("2026-01-01T00:00:00Z");
const ISO = "2026-01-01T00:00:00.000Z";

const sportRow = { sport_id: "1", sport_name: "Cricket", created_at: D };
const turfRow = {
  turf_id: "t-1",
  user_id: "2",
  email: "a@b.in",
  contact_number: "9876543210",
  location: "Pune",
  created_at: D,
  updated_at: D,
};
const userRow = { user_id: "2", clerk_id: "user_1", created_at: D, updated_at: D };
const courtRow = {
  court_id: "10",
  sport_id: "1",
  sport_name: "Cricket",
  court_type: "court1",
  amount: "1200.00",
  is_available: true,
  created_at: D,
  updated_at: D,
};

const lastSql = () => String(m.query.mock.calls.at(-1)![0]);
const lastParams = () => m.query.mock.calls.at(-1)![1];

beforeEach(() => {
  vi.resetAllMocks();
});

// Count + list queries share a mock: COUNT(*) gets the count row, anything else the list rows
const countAndList = (count: string, rows: unknown[]) =>
  m.query.mockImplementation(async (sql: string) =>
    sql.includes("COUNT(*)") ? { rows: [{ count }] } : { rows },
  );

// ---------------------------------------------------------------------------
describe("sportRepository", () => {
  it("create inserts and maps the row", async () => {
    m.query.mockResolvedValue({ rows: [sportRow] });
    expect(await sportRepository.create({ sport_name: "Cricket" })).toEqual({
      sport_id: 1,
      sport_name: "Cricket",
      created_at: ISO,
    });
    expect(lastParams()).toEqual(["Cricket"]);
  });

  it("create maps a unique violation to 409", async () => {
    m.query.mockRejectedValue(pgError("23505"));
    await expect(sportRepository.create({ sport_name: "Cricket" })).rejects.toThrow(
      new ConflictError("Sport name already exists"),
    );
  });

  it("create rethrows other errors", async () => {
    m.query.mockRejectedValue(new Error("boom"));
    await expect(sportRepository.create({ sport_name: "x" })).rejects.toThrow("boom");
  });

  it("findById returns the sport or null", async () => {
    m.query.mockResolvedValueOnce({ rows: [sportRow] });
    expect((await sportRepository.findById(1))?.sport_id).toBe(1);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await sportRepository.findById(1)).toBeNull();
  });

  it("findAll searches with ILIKE, sorts and paginates", async () => {
    countAndList("12", [sportRow]);
    const res = await sportRepository.findAll({
      page: 3,
      limit: 5,
      search: "cri",
      sort_by: "sport_name",
      order: "desc",
    });
    expect(res.total).toBe(12);
    const list = m.query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
    expect(String(list[0])).toContain("ORDER BY sport_name DESC");
    expect(list[1]).toEqual(["%cri%", 5, 10]);
  });

  it("update maps rows, null and unique violations", async () => {
    m.query.mockResolvedValueOnce({ rows: [sportRow] });
    expect((await sportRepository.update(1, { sport_name: "X" }))?.sport_id).toBe(1);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await sportRepository.update(1, { sport_name: "X" })).toBeNull();
    m.query.mockRejectedValueOnce(pgError("23505"));
    await expect(sportRepository.update(1, { sport_name: "X" })).rejects.toBeInstanceOf(ConflictError);
  });

  it("patch updates only the sent field with id as the last parameter", async () => {
    m.query.mockResolvedValue({ rows: [sportRow] });
    await sportRepository.patch(1, { sport_name: "New" });
    expect(lastSql()).toContain("SET sport_name = $1");
    expect(lastSql()).toContain("WHERE sport_id = $2");
    expect(lastParams()).toEqual(["New", 1]);
  });

  it("patch with nothing to change just reads the record", async () => {
    m.query.mockResolvedValue({ rows: [sportRow] });
    await sportRepository.patch(1, {});
    expect(lastSql()).toContain("SELECT");
    expect(lastSql()).not.toContain("UPDATE");
  });

  it("patch maps a unique violation to 409 and a missing row to null", async () => {
    m.query.mockRejectedValueOnce(pgError("23505"));
    await expect(sportRepository.patch(1, { sport_name: "X" })).rejects.toBeInstanceOf(ConflictError);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await sportRepository.patch(1, { sport_name: "X" })).toBeNull();
  });

  it("delete returns true/false by rowCount and maps FK violations to 409", async () => {
    m.query.mockResolvedValueOnce({ rowCount: 1 });
    expect(await sportRepository.delete(1)).toBe(true);
    m.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await sportRepository.delete(1)).toBe(false);
    m.query.mockResolvedValueOnce({ rowCount: null });
    expect(await sportRepository.delete(1)).toBe(false);
    m.query.mockRejectedValueOnce(pgError("23503"));
    await expect(sportRepository.delete(1)).rejects.toThrow(
      "Cannot delete this sport because it is used by turfs or bookings",
    );
  });
});

// ---------------------------------------------------------------------------
describe("turfRepository", () => {
  it("create stores the owner id and maps the row", async () => {
    m.query.mockResolvedValue({ rows: [turfRow] });
    const res = await turfRepository.create(2, { email: "a@b.in", contact_number: "9876543210", location: "Pune" });
    expect(res).toMatchObject({ turf_id: "t-1", user_id: 2, created_at: ISO });
    expect(lastParams()).toEqual([2, "a@b.in", "9876543210", "Pune"]);
  });

  it("maps a null user_id to null", async () => {
    m.query.mockResolvedValue({ rows: [{ ...turfRow, user_id: null }] });
    expect((await turfRepository.findById("t-1"))?.user_id).toBeNull();
  });

  it("findById returns null when missing", async () => {
    m.query.mockResolvedValue({ rows: [] });
    expect(await turfRepository.findById("x")).toBeNull();
  });

  it("findAll searches location, email and phone", async () => {
    countAndList("1", [turfRow]);
    const res = await turfRepository.findAll({ page: 1, limit: 10, search: "pune", sort_by: "created_at", order: "asc" } as never);
    expect(res.total).toBe(1);
    const count = m.query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;
    expect(String(count[0])).toContain("location ILIKE $1 OR email ILIKE $1 OR contact_number ILIKE $1");
    expect(count[1]).toEqual(["%pune%"]);
  });

  it("update writes all fields and the id last", async () => {
    m.query.mockResolvedValue({ rows: [turfRow] });
    await turfRepository.update("t-1", { email: "a@b.in", contact_number: "9876543210", location: "Pune" });
    expect(lastParams()).toEqual(["a@b.in", "9876543210", "Pune", "t-1"]);
    m.query.mockResolvedValue({ rows: [] });
    expect(await turfRepository.update("t-1", { email: "a@b.in", contact_number: "9876543210", location: "Pune" })).toBeNull();
  });

  it("patch builds placeholders only for sent fields", async () => {
    m.query.mockResolvedValue({ rows: [turfRow] });
    await turfRepository.patch("t-1", { location: "Delhi", email: "x@y.in" });
    expect(lastSql()).toContain("email = $1, location = $2, updated_at = CURRENT_TIMESTAMP");
    expect(lastSql()).toContain("WHERE turf_id = $3");
    expect(lastParams()).toEqual(["x@y.in", "Delhi", "t-1"]);
  });

  it("patch with an empty body reads the record instead of updating", async () => {
    m.query.mockResolvedValue({ rows: [turfRow] });
    await turfRepository.patch("t-1", {});
    expect(lastSql()).not.toContain("UPDATE");
  });

  it("delete returns a boolean and maps FK violations to 409", async () => {
    m.query.mockResolvedValueOnce({ rowCount: 1 });
    expect(await turfRepository.delete("t-1")).toBe(true);
    m.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await turfRepository.delete("t-1")).toBe(false);
    m.query.mockRejectedValueOnce(pgError("23503"));
    await expect(turfRepository.delete("t-1")).rejects.toThrow("Cannot delete this turf because it has bookings");
    m.query.mockRejectedValueOnce(new Error("other"));
    await expect(turfRepository.delete("t-1")).rejects.toThrow("other");
  });
});

// ---------------------------------------------------------------------------
describe("userRepository", () => {
  it("create maps the row and a duplicate clerk_id to 409", async () => {
    m.query.mockResolvedValueOnce({ rows: [userRow] });
    expect(await userRepository.create("user_1")).toEqual({ user_id: 2, clerk_id: "user_1", created_at: ISO, updated_at: ISO });
    m.query.mockRejectedValueOnce(pgError("23505"));
    await expect(userRepository.create("user_1")).rejects.toThrow(new ConflictError("clerk_id already exists"));
  });

  it("findById and findByClerkId return the user or null", async () => {
    m.query.mockResolvedValueOnce({ rows: [userRow] });
    expect((await userRepository.findById(2))?.user_id).toBe(2);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await userRepository.findById(2)).toBeNull();
    m.query.mockResolvedValueOnce({ rows: [userRow] });
    expect((await userRepository.findByClerkId("user_1"))?.clerk_id).toBe("user_1");
    expect(lastParams()).toEqual(["user_1"]);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await userRepository.findByClerkId("nope")).toBeNull();
  });

  it("findAll searches by clerk_id", async () => {
    countAndList("3", [userRow]);
    const res = await userRepository.findAll({ page: 2, limit: 1, search: "u", sort_by: "user_id", order: "asc" });
    expect(res.total).toBe(3);
    const list = m.query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
    expect(String(list[0])).toContain("ORDER BY user_id ASC");
    expect(list[1]).toEqual(["%u%", 1, 1]);
  });

  it("update handles success, missing and duplicate", async () => {
    m.query.mockResolvedValueOnce({ rows: [userRow] });
    expect((await userRepository.update(2, "new"))?.user_id).toBe(2);
    expect(lastParams()).toEqual(["new", 2]);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await userRepository.update(2, "new")).toBeNull();
    m.query.mockRejectedValueOnce(pgError("23505"));
    await expect(userRepository.update(2, "new")).rejects.toBeInstanceOf(ConflictError);
  });

  it("delete and checkUserOwnsTurf and deleteByClerkId", async () => {
    m.query.mockResolvedValueOnce({ rowCount: 1 });
    expect(await userRepository.delete(2)).toBe(true);
    m.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await userRepository.delete(2)).toBe(false);

    m.query.mockResolvedValueOnce({ rows: [{ turf_id: "t" }] });
    expect(await userRepository.checkUserOwnsTurf("u")).toBe(true);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await userRepository.checkUserOwnsTurf("u")).toBe(false);

    m.query.mockResolvedValueOnce({ rows: [userRow] });
    expect((await userRepository.deleteByClerkId("u"))?.user_id).toBe(2);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await userRepository.deleteByClerkId("u")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
describe("courtRepository", () => {
  const input = { sport_id: 1, court_type: "court1" as const, amount: 1200, is_available: true };

  it("create inserts then reads the court back with its sport name", async () => {
    m.query
      .mockResolvedValueOnce({ rows: [{ court_id: "10" }] })
      .mockResolvedValueOnce({ rows: [courtRow] });
    expect(await courtRepository.create(input)).toMatchObject({ court_id: 10, amount: 1200, sport_name: "Cricket" });
    expect(m.query.mock.calls[0][1]).toEqual([1, "court1", 1200, true]);
  });

  it("create maps a duplicate (sport, court_type) to 409 and rethrows others", async () => {
    m.query.mockRejectedValueOnce(pgError("23505"));
    await expect(courtRepository.create(input)).rejects.toThrow("This sport already has a court with the same court type");
    m.query.mockRejectedValueOnce(new Error("x"));
    await expect(courtRepository.create(input)).rejects.toThrow("x");
  });

  it("create throws if the court cannot be read back", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ court_id: "10" }] }).mockResolvedValueOnce({ rows: [] });
    await expect(courtRepository.create(input)).rejects.toThrow("Court not found after insert");
  });

  it("findById returns the court or null", async () => {
    m.query.mockResolvedValueOnce({ rows: [courtRow] });
    expect((await courtRepository.findById(10))?.court_id).toBe(10);
    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await courtRepository.findById(10)).toBeNull();
  });

  it("findAll applies each filter with ordered placeholders", async () => {
    countAndList("2", [courtRow]);
    const res = await courtRepository.findAll({
      page: 1,
      limit: 10,
      sport_id: 1,
      court_type: "combined",
      is_available: false,
      sort_by: "amount",
      order: "asc",
    });
    expect(res.total).toBe(2);
    const count = m.query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;
    expect(count[1]).toEqual([1, "combined", false]);
    expect(String(count[0])).toContain("tc.sport_id = $1");
    expect(String(count[0])).toContain("tc.court_type = $2");
    expect(String(count[0])).toContain("tc.is_available = $3");
  });

  it("update returns the re-read court, null when missing, 409 on duplicates", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ court_id: "10" }] }).mockResolvedValueOnce({ rows: [courtRow] });
    expect((await courtRepository.update(10, input))?.court_id).toBe(10);
    expect(m.query.mock.calls[0][1]).toEqual([1, "court1", 1200, true, 10]);

    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await courtRepository.update(10, input)).toBeNull();

    m.query.mockRejectedValueOnce(pgError("23505"));
    await expect(courtRepository.update(10, input)).rejects.toBeInstanceOf(ConflictError);
  });

  it("patch updates only provided columns, including falsy values (0 and false)", async () => {
    m.query.mockResolvedValueOnce({ rows: [{ court_id: "10" }] }).mockResolvedValueOnce({ rows: [courtRow] });
    await courtRepository.patch(10, { amount: 0, is_available: false });
    const [sql, params] = m.query.mock.calls[0];
    expect(String(sql)).toContain("amount = $1, is_available = $2");
    expect(String(sql)).toContain("WHERE court_id = $3");
    expect(params).toEqual([0, false, 10]);
  });

  it("patch with no fields reads the record; missing row gives null; duplicate gives 409", async () => {
    m.query.mockResolvedValueOnce({ rows: [courtRow] });
    await courtRepository.patch(10, {});
    expect(lastSql()).not.toContain("UPDATE");

    m.query.mockResolvedValueOnce({ rows: [] });
    expect(await courtRepository.patch(10, { amount: 1 })).toBeNull();

    m.query.mockRejectedValueOnce(pgError("23505"));
    await expect(courtRepository.patch(10, { amount: 1 })).rejects.toBeInstanceOf(ConflictError);
  });

  it("delete maps FK violations to a helpful 409", async () => {
    m.query.mockResolvedValueOnce({ rowCount: 1 });
    expect(await courtRepository.delete(10)).toBe(true);
    m.query.mockResolvedValueOnce({ rowCount: 0 });
    expect(await courtRepository.delete(10)).toBe(false);
    m.query.mockRejectedValueOnce(pgError("23503"));
    await expect(courtRepository.delete(10)).rejects.toThrow(
      "Cannot delete this court because it has bookings. Set is_available to false instead",
    );
  });
});
