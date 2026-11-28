import { expect, test } from "@playwright/test";
import { hasCustomer, signInAs, trackPageErrors } from "./helpers";

// Needs a Clerk customer account:
// CLERK_SECRET_KEY, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, E2E_CUSTOMER_EMAIL, E2E_CUSTOMER_PASSWORD
test.describe("customer journey", () => {
  test.skip(!hasCustomer, "customer test account not configured");

  test.beforeEach(async ({ page }) => {
    await signInAs(page, "customer");
  });

  for (const path of ["/dashboard", "/my-bookings", "/profile", "/invoices"]) {
    test(`${path} loads for a customer without errors`, async ({ page }) => {
      const errors = trackPageErrors(page);
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page).toHaveURL(new RegExp(path));
      await expect(page.locator("body")).not.toContainText(/Application error|Internal server error/i);
      expect(errors).toEqual([]);
    });
  }

  test("customer is kept out of admin pages", async ({ page }) => {
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("customer APIs: own bookings work, admin APIs are forbidden", async ({ page }) => {
    const mine = await page.request.get("/api/bookings/my-bookings");
    expect(mine.status()).toBe(200);
    expect((await mine.json()).success).toBe(true);

    const admin = await page.request.get("/api/admin/bookings");
    expect(admin.status()).toBe(403);
  });

  test("booking validation: bad phone number and missing UTR are rejected", async ({ page }) => {
    const res = await page.request.post("/api/bookings", {
      data: { slot_id: 1, user_name: "Test User", phone_number: "12345", payment_type: "full" },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    const fields = body.errors.map((e: { field: string }) => e.field);
    expect(fields).toEqual(expect.arrayContaining(["phone_number", "utr_number"]));
  });

  test("a customer cannot read a non-existent booking", async ({ page }) => {
    const res = await page.request.get("/api/bookings/999999999");
    expect([403, 404]).toContain(res.status());
  });

  test("home page shows the Dashboard link when signed in", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Get Started" })).toHaveCount(0);
  });
});
