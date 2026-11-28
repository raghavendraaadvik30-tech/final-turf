import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import type { Page } from "@playwright/test";

export const accounts = {
  customer: {
    email: process.env.E2E_CUSTOMER_EMAIL,
    password: process.env.E2E_CUSTOMER_PASSWORD,
  },
  admin: {
    email: process.env.E2E_ADMIN_EMAIL,
    password: process.env.E2E_ADMIN_PASSWORD,
  },
};

export const hasClerk = Boolean(
  process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);
export const hasCustomer = hasClerk && Boolean(accounts.customer.email && accounts.customer.password);
export const hasAdmin = hasClerk && Boolean(accounts.admin.email && accounts.admin.password);

// Signs in through Clerk's testing helpers (no UI typing, no captcha)
export async function signInAs(page: Page, who: "customer" | "admin") {
  const { email, password } = accounts[who];
  await setupClerkTestingToken({ page });
  await page.goto("/");
  await clerk.signIn({
    page,
    signInParams: { strategy: "password", identifier: email!, password: password! },
  });
}

// Collects uncaught page errors so a test can assert the page rendered cleanly
export function trackPageErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}
