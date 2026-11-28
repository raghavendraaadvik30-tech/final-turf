import { expect, test } from "@playwright/test";

// Signed-out behaviour of proxy.ts and the API guards. No test accounts needed.
test.describe("signed-out access control", () => {
  for (const path of [
    "/dashboard",
    "/my-bookings",
    "/payment",
    "/invoices",
    "/profile",
    "/admin/dashboard",
    "/admin/bookings",
  ]) {
    test(`${path} redirects to sign-in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/sign-in/);
    });
  }

  test("public pages stay open", async ({ page }) => {
    for (const path of ["/", "/sign-in", "/sign-up"]) {
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
    }
  });

  for (const [method, path] of [
    ["GET", "/api/bookings"],
    ["GET", "/api/bookings/my-bookings"],
    ["GET", "/api/sports"],
    ["GET", "/api/courts"],
    ["GET", "/api/users/me"],
    ["GET", "/api/admin/bookings"],
    ["GET", "/api/admin/dashboard"],
    ["POST", "/api/bookings"],
    ["POST", "/api/closures"],
    ["PATCH", "/api/admin/bookings/1/accept"],
  ] as const) {
    test(`${method} ${path} returns 401 without a session`, async ({ request }) => {
      const res = await request.fetch(path, { method, data: method === "GET" ? undefined : {} });
      expect(res.status()).toBe(401);
      expect(await res.json()).toMatchObject({ success: false });
    });
  }

  test("webhook rejects unsigned requests", async ({ request }) => {
    const res = await request.post("/api/webhooks/clerk", { data: { type: "user.created", data: { id: "x" } } });
    expect(res.status()).toBe(400);
  });
});

test.describe("public API", () => {
  test("GET /api/docs serves the OpenAPI spec", async ({ request }) => {
    const res = await request.get("/api/docs");
    expect(res.status()).toBe(200);
    const spec = await res.json();
    expect(spec.openapi).toBe("3.0.0");
    expect(Object.keys(spec.paths ?? {}).length).toBeGreaterThan(5);
  });

  test("GET /api/public/slots validates its input", async ({ request }) => {
    expect((await request.get("/api/public/slots?date=not-a-date")).status()).toBe(400);
    expect((await request.get("/api/public/slots?date=2026-02-30")).status()).toBe(400);
  });

  test("GET /api/public/slots returns no slots for a past date", async ({ request }) => {
    const res = await request.get("/api/public/slots?date=2020-01-01");
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toBe("no-store");
    expect((await res.json()).data.slots).toEqual([]);
  });
});
