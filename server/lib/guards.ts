import { auth, clerkClient } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { pool } from "@/server/db/pool";
import { ForbiddenError, UnauthorizedError } from "./errors";

// Checks that the request has a valid Clerk session.
// Returns the Clerk userId (clerk_id in our users table) and admin flag.
export async function requireAuth() {
  // Development-only Bearer token for easy Postman testing.
  // Strictly restricted to process.env.NODE_ENV === "development". Never enabled in production.
  if (process.env.NODE_ENV === "development") {
    try {
      const headerList = await headers();
      const authHeader = headerList.get("authorization");

      if (authHeader === "Bearer dev-admin") {
        // Resolve a valid user clerk_id from the database so foreign key & ownership checks pass
        let devUserId = headerList.get("x-dev-user-id");
        if (!devUserId) {
          try {
            const { rows } = await pool.query<{ clerk_id: string }>(
              "SELECT clerk_id FROM users ORDER BY user_id ASC LIMIT 1",
            );
            if (rows.length > 0 && rows[0]?.clerk_id) {
              devUserId = rows[0].clerk_id;
            } else {
              // If no user exists yet in DB, auto-create a development admin user so foreign keys never fail
              const inserted = await pool.query<{ clerk_id: string }>(
                "INSERT INTO users (clerk_id) VALUES ('user_dev_admin') ON CONFLICT (clerk_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP RETURNING clerk_id",
              );
              devUserId = inserted.rows[0]?.clerk_id;
            }
          } catch {
            // DB query fallback
          }
        }

        return {
          userId: devUserId || "user_dev_admin",
          isAdmin: true,
        };
      }
    } catch {
      // If headers() is unavailable or throws, fall through to regular Clerk auth
    }
  }

  const { userId, sessionClaims } = await auth();

  // No session -> not logged in
  if (!userId) throw new UnauthorizedError();

  // Role comes from Clerk token claims (see README-ROLES.md).
  // Fast path: check session claim metadata.
  // Fallback: query Clerk user publicMetadata directly if claim is not configured yet.
  let isAdmin = (sessionClaims as any)?.metadata?.role === "admin";
  if (!isAdmin) {
    try {
      const client = await clerkClient();
      const user = await client.users.getUser(userId);
      isAdmin = user.publicMetadata?.role === "admin";
    } catch {
      // fallback failed
    }
  }

  return { userId, isAdmin };
}

// Same as requireAuth, but only allows admins.
export async function requireAdmin() {
  const session = await requireAuth();
  if (!session.isAdmin) throw new ForbiddenError("Admin access required");
  return session;
}
