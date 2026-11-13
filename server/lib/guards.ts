import { auth, clerkClient } from "@clerk/nextjs/server";
import { pool } from "@/server/db/pool";
import { ForbiddenError, UnauthorizedError } from "./errors";

// Checks that the request has a valid Clerk session.
// Returns the Clerk userId, clerkId, role ('admin' | 'customer'), and isAdmin flag.
export async function requireAuth() {
  const { userId, sessionClaims } = await auth();

  // No session -> not logged in (401)
  if (!userId) {
    throw new UnauthorizedError("Authentication required");
  }

  // Ensure user exists in our local PostgreSQL database (auto-sync for local dev)
  try {
    await pool.query(
      "INSERT INTO users (clerk_id) VALUES ($1) ON CONFLICT (clerk_id) DO NOTHING",
      [userId]
    );
  } catch (err) {
    console.error("Failed to ensure user in DB:", err);
  }

  // 1. Fast path: check session claim metadata
  let role: "admin" | "customer" =
    sessionClaims?.metadata?.role === "admin" ? "admin" : "customer";

  // 2. Fallback: If role is not admin in claims, check Clerk user publicMetadata directly
  // This guarantees admin recognition even if "Customize session token" is not configured yet
  // or the active session token hasn't refreshed.
  if (role !== "admin") {
    try {
      const client = await clerkClient();
      const clerkUser = await client.users.getUser(userId);
      if (clerkUser.publicMetadata?.role === "admin") {
        role = "admin";
      }
    } catch {
      // fallback lookup failed, keep role
    }
  }

  return {
    userId,
    clerkId: userId,
    role,
    isAdmin: role === "admin",
  };
}

// Only allows users with role === 'admin'. Throws 403 ForbiddenError otherwise.
export async function requireAdmin() {
  const user = await requireAuth();

  if (user.role !== "admin") {
    throw new ForbiddenError("Admin access required");
  }

  return user;
}
