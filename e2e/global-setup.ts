import { clerkSetup } from "@clerk/testing/playwright";

// Prepares Clerk's testing token so sign-in works without bot protection.
// Skipped when Clerk keys are not set (public-only runs still work).
export default async function globalSetup() {
  if (process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    await clerkSetup();
  }
}
