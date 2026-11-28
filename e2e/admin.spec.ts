import { expect, test } from "@playwright/test";
import { hasAdmin, signInAs, trackPageErrors } from "./helpers";

// Needs a Clerk admin account (publicMetadata { "role": "admin" }):
// CLERK_SECRET_KEY, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD
test.describe("admin journey", () => {
  test.skip(!hasAdmin, "admin test account not configured");

  test.beforeEach(async ({ page }) => {
    await signInAs(page, "admin");
  });

  test("admin landing on /dashboard is sent to /admin/dashboard", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/admin\/dashboard/);
  });

  for (const path of [
    "/admin/dashboard",
    "/admin/bookings",
    "/admin/turfs",
    "/admin/sports-courts",
    "/admin/time-slots",
    "/admin/blocked-dates",
    "/admin/reports",
    "/admin/profile",
  ]) {
    test(`${path} loads for an admin without errors`, async ({ page }) => {
      const errors = trackPageErrors(page);
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page).toHaveURL(new RegExp(path));
      await expect(page.locator("body")).not.toContainText(/Application error|Internal server error/i);
      expect(errors).toEqual([]);
    });
  }

  test("admin APIs respond", async ({ page }) => {
    for (const path of ["/api/admin/bookings", "/api/admin/dashboard", "/api/sports", "/api/courts", "/api/turfs"]) {
      const res = await page.request.get(path);
      expect(res.status(), path).toBe(200);
      expect((await res.json()).success).toBe(true);
    }
  });

  test("admin dashboard API rejects a reversed date range", async ({ page }) => {
    const res = await page.request.get("/api/admin/dashboard?from=2026-12-10&to=2026-12-01");
    expect(res.status()).toBe(400);
  });

  test("accepting or rejecting an unknown booking returns 404", async ({ page }) => {
    expect((await page.request.patch("/api/admin/bookings/999999999/accept")).status()).toBe(404);
    expect(
      (await page.request.patch("/api/admin/bookings/999999999/reject", { data: { reason: "test" } })).status(),
    ).toBe(404);
  });

  test("an admin cannot delete another admin's unknown turf (404)", async ({ page }) => {
    const res = await page.request.delete("/api/turfs/6f1c2a8e-3b7d-4c11-9a2e-5d4f6b8c9e01");
    expect([403, 404]).toContain(res.status());
  });
});
