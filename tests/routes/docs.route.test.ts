import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ createSwaggerSpec: vi.fn() }));
vi.mock("next-swagger-doc", () => ({ createSwaggerSpec: m.createSwaggerSpec }));

import { GET } from "@/app/api/docs/route";
import { getApiDocs } from "@/server/lib/swagger";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getApiDocs", () => {
  it("builds the spec from app/api with Bearer auth as the default security scheme", () => {
    m.createSwaggerSpec.mockReturnValue({ openapi: "3.0.0" });
    getApiDocs();
    const options = m.createSwaggerSpec.mock.calls[0][0];
    expect(options.apiFolder).toBe("app/api");
    expect(options.definition.openapi).toBe("3.0.0");
    expect(options.definition.components.securitySchemes.BearerAuth).toMatchObject({
      type: "http",
      scheme: "bearer",
    });
    expect(options.definition.security).toEqual([{ BearerAuth: [] }]);
  });
});

describe("GET /api/docs", () => {
  it("returns the OpenAPI spec as JSON", async () => {
    const spec = { openapi: "3.0.0", paths: {} };
    m.createSwaggerSpec.mockReturnValue(spec);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(spec);
  });

  it("returns 500 with a generic message when spec generation fails", async () => {
    m.createSwaggerSpec.mockImplementation(() => {
      throw new Error("cannot read files");
    });
    const res = await GET();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to generate API documentation" });
  });
});
