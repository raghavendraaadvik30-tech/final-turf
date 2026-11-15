import { auth, clerkClient, verifyToken } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { pool } from "@/server/db/pool";
import { ForbiddenError, UnauthorizedError } from "./errors";

// Checks that the request has a valid Clerk session or Bearer token.
// Returns the Clerk userId, clerkId, role ('admin' | 'customer'), and isAdmin flag.
export async function requireAuth() {
  let userId: string | null = null;
  let sessionRole: string | undefined = undefined;

  // 1. Primary check: Clerk Next.js auth() helper
  try {
    const authState = await auth();
    if (authState?.userId) {
      userId = authState.userId;
      sessionRole = authState.sessionClaims?.metadata?.role;
    }
  } catch {
    // continue to fallback
  }

  // 2. Fallback check: Read Authorization: Bearer <token> directly from headers
  // Supports Clerk Custom JWT Templates (e.g. template: "postman") and direct API calls
  if (!userId) {
    try {
      const headersList = await headers();
      const authHeader = headersList.get("authorization");
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.substring(7).trim();
        const payload = await verifyToken(token, {
          secretKey: process.env.CLERK_SECRET_KEY,
        });
        if (payload) {
          const sub =
            (payload.sub as string) ||
            (payload.userId as string) ||
            (payload.user_id as string) ||
            null;
          if (sub) {
            userId = sub;
            const meta = (payload.metadata as Record<string, unknown>) || {};
            if (typeof meta.role === "string") {
              sessionRole = meta.role;
            }
          }
        }
      }
    } catch (err) {
      console.error("Direct Bearer token verification fallback failed:", err);
    }
  }

  // No session and no valid token -> not logged in (401)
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
    sessionRole === "admin" ? "admin" : "customer";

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
