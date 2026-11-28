import { describe, expect, it } from "vitest";
import {
  closureIdSchema,
  createClosureSchema,
  listClosuresQuerySchema,
  patchClosureSchema,
  updateClosureSchema,
} from "@/server/modules/closures/closure.schema";

const TURF = "6f1c2a8e-3b7d-4c11-9a2e-5d4f6b8c9e01";
const valid = {
  turf_id: TURF,
  closure_date: "2026-12-25",
  closure_type: "Holiday",
  title: "Christmas",
};

describe("createClosureSchema", () => {
  it("accepts a valid closure; description defaults to null", () => {
    expect(createClosureSchema.parse(valid).description).toBeNull();
  });

  it.each(["Maintenance", "Holiday"])("accepts closure_type %s", (closure_type) => {
    expect(createClosureSchema.safeParse({ ...valid, closure_type }).success).toBe(true);
  });

  it.each(["holiday", "Other", ""])("rejects closure_type %j (case-sensitive)", (closure_type) => {
    expect(createClosureSchema.safeParse({ ...valid, closure_type }).success).toBe(false);
  });

  it("trims the title and rejects an empty one", () => {
    expect(createClosureSchema.parse({ ...valid, title: "  Diwali  " }).title).toBe("Diwali");
    expect(createClosureSchema.safeParse({ ...valid, title: "   " }).success).toBe(false);
  });

  it("rejects a title over 150 characters and accepts exactly 150", () => {
    expect(createClosureSchema.safeParse({ ...valid, title: "x".repeat(151) }).success).toBe(false);
    expect(createClosureSchema.safeParse({ ...valid, title: "x".repeat(150) }).success).toBe(true);
  });

  it("normalizes an empty description to null", () => {
    expect(createClosureSchema.parse({ ...valid, description: "" }).description).toBeNull();
  });

  it("rejects an impossible date", () => {
    expect(createClosureSchema.safeParse({ ...valid, closure_date: "2026-02-30" }).success).toBe(
      false,
    );
  });

  it("rejects an invalid turf_id", () => {
    expect(createClosureSchema.safeParse({ ...valid, turf_id: "x" }).success).toBe(false);
  });
});

describe("updateClosureSchema", () => {
  const body = { closure_date: "2026-12-25", closure_type: "Holiday", title: "Xmas" };

  it("accepts a full body", () => {
    expect(updateClosureSchema.safeParse(body).success).toBe(true);
  });

  it("rejects turf_id", () => {
    expect(updateClosureSchema.safeParse({ ...body, turf_id: TURF }).success).toBe(false);
  });
});

describe("patchClosureSchema", () => {
  it("accepts a partial body and description: null", () => {
    expect(patchClosureSchema.safeParse({ title: "New" }).success).toBe(true);
    expect(patchClosureSchema.parse({ description: null }).description).toBeNull();
  });

  it("rejects an empty body", () => {
    expect(patchClosureSchema.safeParse({}).success).toBe(false);
  });
});

describe("closureIdSchema", () => {
  it("validates ids", () => {
    expect(closureIdSchema.parse("9")).toBe(9);
    expect(closureIdSchema.safeParse("0").success).toBe(false);
  });
});

describe("listClosuresQuerySchema", () => {
  it("applies defaults", () => {
    expect(listClosuresQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 10,
      search: "",
      sort_by: "closure_date",
      order: "asc",
    });
  });

  it("rejects from_date after to_date", () => {
    expect(
      listClosuresQuerySchema.safeParse({ from_date: "2026-12-10", to_date: "2026-12-09" }).success,
    ).toBe(false);
  });

  it("rejects an invalid closure_type filter", () => {
    expect(listClosuresQuerySchema.safeParse({ closure_type: "Party" }).success).toBe(false);
  });
});
