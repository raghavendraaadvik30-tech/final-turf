import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@/server/lib/errors";
import { readResponse } from "../helpers/http";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ok / created", () => {
  it("ok returns 200 with { success, message, data }", async () => {
    const res = await readResponse(ok("Fetched", { id: 1 }));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, message: "Fetched", data: { id: 1 } });
  });

  it("ok accepts a custom status", async () => {
    expect((await readResponse(ok("Accepted", null, 202))).status).toBe(202);
  });

  it("ok without data omits the data key", async () => {
    const res = await readResponse(ok("Deleted"));
    expect(res.body).toEqual({ success: true, message: "Deleted" });
  });

  it("created returns 201", async () => {
    const res = await readResponse(created("Created", { id: 2 }));
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ success: true, message: "Created", data: { id: 2 } });
  });
});

describe("handleApiError", () => {
  it("maps ZodError to 400 with field-level errors", async () => {
    const result = z
      .object({ name: z.string().min(2, "too short"), nested: z.object({ n: z.number() }) })
      .safeParse({ name: "a", nested: { n: "x" } });
    expect(result.success).toBe(false);

    const res = await readResponse(handleApiError(result.error));
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Validation failed");
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        { field: "name", message: "too short" },
        expect.objectContaining({ field: "nested.n" }),
      ]),
    );
  });

  it.each([
    [new NotFoundError("Sport not found"), 404, "Sport not found"],
    [new ConflictError("Duplicate"), 409, "Duplicate"],
    [new UnauthorizedError("Authentication required"), 401, "Authentication required"],
    [new ForbiddenError("Admin access required"), 403, "Admin access required"],
    [new AppError("Bad thing", 400), 400, "Bad thing"],
  ])("maps %o to its status code", async (error, status, message) => {
    const res = await readResponse(handleApiError(error));
    expect(res.status).toBe(status);
    expect(res.body).toEqual({ success: false, message });
  });

  it("maps SyntaxError (invalid JSON body) to 400", async () => {
    const res = await readResponse(handleApiError(new SyntaxError("Unexpected token")));
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: "Invalid JSON body" });
  });

  it.each(["22P02", "22007", "22008", "22003"])(
    "maps Postgres input error %s to 400",
    async (code) => {
      const res = await readResponse(handleApiError({ code }));
      expect(res.status).toBe(400);
      expect(res.body.message).toBe("Invalid input value");
    },
  );

  it("maps Postgres foreign key violation (23503) to 409", async () => {
    const res = await readResponse(handleApiError({ code: "23503" }));
    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Referenced record does not exist or is still in use");
  });

  it("maps Postgres unique violation (23505) to 409", async () => {
    const res = await readResponse(handleApiError({ code: "23505" }));
    expect(res.status).toBe(409);
    expect(res.body.message).toBe("A record with these values already exists");
  });

  it("returns a generic 500 for unknown Postgres codes and logs the error", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await readResponse(handleApiError({ code: "XX000" }));
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: "Internal server error" });
    expect(spy).toHaveBeenCalled();
  });

  it("never leaks internal error details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await readResponse(handleApiError(new Error("password=secret")));
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain("secret");
  });

  it.each([null, undefined, "string error", 42])(
    "handles non-object error %o as 500",
    async (value) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect((await readResponse(handleApiError(value))).status).toBe(500);
    },
  );
});
