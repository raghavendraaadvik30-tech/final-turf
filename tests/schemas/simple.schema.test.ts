import { describe, expect, it } from "vitest";
import {
  createSportSchema,
  listSportsQuerySchema,
  patchSportSchema,
  sportIdSchema,
} from "@/server/modules/sports/sport.schema";
import {
  createTurfSchema,
  listTurfsQuerySchema,
  patchTurfSchema,
  turfIdSchema,
} from "@/server/modules/turfs/turf.schema";
import {
  createUserSchema,
  listUsersQuerySchema,
  userIdSchema,
} from "@/server/modules/users/user.schema";
import { dashboardQuerySchema } from "@/server/modules/dashboard/dashboard.schema";

describe("sport schemas", () => {
  it("trims and collapses inner spaces in sport_name", () => {
    expect(createSportSchema.parse({ sport_name: "  Table    Tennis " }).sport_name).toBe(
      "Table Tennis",
    );
  });

  it("rejects empty, whitespace-only, missing and over-50-char names", () => {
    expect(createSportSchema.safeParse({ sport_name: "" }).success).toBe(false);
    expect(createSportSchema.safeParse({ sport_name: "   " }).success).toBe(false);
    expect(createSportSchema.safeParse({}).success).toBe(false);
    expect(createSportSchema.safeParse({ sport_name: "x".repeat(51) }).success).toBe(false);
    expect(createSportSchema.safeParse({ sport_name: "x".repeat(50) }).success).toBe(true);
  });

  it("patch requires sport_name", () => {
    expect(patchSportSchema.safeParse({}).success).toBe(false);
    expect(patchSportSchema.safeParse({ sport_name: "Cricket" }).success).toBe(true);
  });

  it("id and list query", () => {
    expect(sportIdSchema.parse("3")).toBe(3);
    expect(sportIdSchema.safeParse("abc").success).toBe(false);
    expect(listSportsQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 10,
      search: "",
      sort_by: "sport_name",
      order: "asc",
    });
    expect(listSportsQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(listSportsQuerySchema.safeParse({ order: "up" }).success).toBe(false);
  });
});

describe("turf schemas", () => {
  const valid = { email: "  Owner@Turf.IN ", contact_number: "9876543210", location: " Pune " };

  it("lower-cases and trims email, trims location", () => {
    const parsed = createTurfSchema.parse(valid);
    expect(parsed.email).toBe("owner@turf.in");
    expect(parsed.location).toBe("Pune");
  });

  it("rejects an invalid email", () => {
    expect(createTurfSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
  });

  it("rejects an email over 255 characters", () => {
    // Local part max is 64, so build the length from several short labels
    const long = (total: number) => {
      const domain = `${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.in`;
      const local = "a".repeat(total - domain.length - 1);
      return `${local}@${domain}`;
    };
    expect(long(256)).toHaveLength(256);
    const res = createTurfSchema.safeParse({ ...valid, email: long(256) });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].message).toBe("email must be at most 255 characters");
  });

  it.each(["12345", "abcdefghij", "1234567890123456"])("rejects contact_number %s", (contact_number) => {
    expect(createTurfSchema.safeParse({ ...valid, contact_number }).success).toBe(false);
  });

  it.each(["9876543210", "+919876543210", "123456789012345"])(
    "accepts contact_number %s",
    (contact_number) => {
      expect(createTurfSchema.safeParse({ ...valid, contact_number }).success).toBe(true);
    },
  );

  it("rejects an empty or over-long location", () => {
    expect(createTurfSchema.safeParse({ ...valid, location: "  " }).success).toBe(false);
    expect(createTurfSchema.safeParse({ ...valid, location: "x".repeat(256) }).success).toBe(false);
  });

  it("patch needs at least one key and validates provided ones", () => {
    expect(patchTurfSchema.safeParse({}).success).toBe(false);
    expect(patchTurfSchema.safeParse({ location: "Delhi" }).success).toBe(true);
    expect(patchTurfSchema.safeParse({ email: "bad" }).success).toBe(false);
    expect(patchTurfSchema.safeParse({ contact_number: "1" }).success).toBe(false);
  });

  it("turfIdSchema requires a UUID", () => {
    expect(turfIdSchema.safeParse("6f1c2a8e-3b7d-4c11-9a2e-5d4f6b8c9e01").success).toBe(true);
    expect(turfIdSchema.safeParse("123").success).toBe(false);
  });

  it("list query defaults", () => {
    expect(listTurfsQuerySchema.parse({})).toMatchObject({ page: 1, limit: 10, search: "" });
  });
});

describe("user schemas", () => {
  it("createUserSchema trims clerk_id and rejects empty / >255", () => {
    expect(createUserSchema.parse({ clerk_id: "  user_1 " }).clerk_id).toBe("user_1");
    expect(createUserSchema.safeParse({ clerk_id: "   " }).success).toBe(false);
    expect(createUserSchema.safeParse({}).success).toBe(false);
    expect(createUserSchema.safeParse({ clerk_id: "x".repeat(256) }).success).toBe(false);
  });

  it("id and list query", () => {
    expect(userIdSchema.parse("5")).toBe(5);
    expect(userIdSchema.safeParse("0").success).toBe(false);
    expect(listUsersQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 10,
      sort_by: "created_at",
      order: "desc",
    });
    expect(listUsersQuerySchema.safeParse({ sort_by: "password" }).success).toBe(false);
  });
});

describe("dashboardQuerySchema", () => {
  it("accepts empty, from only, to only, and a valid range", () => {
    expect(dashboardQuerySchema.safeParse({}).success).toBe(true);
    expect(dashboardQuerySchema.safeParse({ from: "2026-12-01" }).success).toBe(true);
    expect(dashboardQuerySchema.safeParse({ to: "2026-12-01" }).success).toBe(true);
    expect(dashboardQuerySchema.safeParse({ from: "2026-12-01", to: "2026-12-01" }).success).toBe(
      true,
    );
  });

  it("rejects from after to, with the error on 'from'", () => {
    const res = dashboardQuerySchema.safeParse({ from: "2026-12-10", to: "2026-12-01" });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0].path).toEqual(["from"]);
  });

  it("rejects wrong date formats", () => {
    expect(dashboardQuerySchema.safeParse({ from: "01-12-2026" }).success).toBe(false);
    expect(dashboardQuerySchema.safeParse({ to: "2026/12/01" }).success).toBe(false);
  });
});
