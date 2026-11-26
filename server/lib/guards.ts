import { auth, clerkClient, verifyToken } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { pool } from "@/server/db/pool";
import { ForbiddenError, UnauthorizedError } from "./errors";

// In-memory caches to avoid redundant DB writes and Clerk API round-trips on every request
const globalCaches = globalThis as unknown as {
  syncedClerkIds?: Set<string>;
  clerkRoleCache?: Map<string, { role: "admin" | "customer"; expiresAt: number }>;
};

const syncedClerkIds = (globalCaches.syncedClerkIds ??= new Set<string>());
const clerkRoleCache = (globalCaches.clerkRoleCache ??= new Map());
const ROLE_CACHE_TTL_MS = 30_000;

export function evictUserCaches(clerkId: string) {
  syncedClerkIds.delete(clerkId);
  clerkRoleCache.delete(clerkId);
}

export function evictRoleCache(clerkId: string) {
  clerkRoleCache.delete(clerkId);
}

export async function ensureDbUser(clerkId: string): Promise<void> {
  if (syncedClerkIds.has(clerkId)) return;
  try {
    await pool.query(
      "INSERT INTO users (clerk_id) VALUES ($1) ON CONFLICT (clerk_id) DO NOTHING",
      [clerkId],
    );
    syncedClerkIds.add(clerkId);
  } catch (err) {
    console.error("Failed to ensure user in DB:", err);
  }
}

export async function resolveUserRole(
  userId: string,
  claimRole?: string,
): Promise<"admin" | "customer"> {
  if (claimRole === "admin") return "admin";
  if (claimRole === "customer") return "customer";

  const cached = clerkRoleCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.role;
  }

  let resolved: "admin" | "customer" = "customer";
  try {
    const client = await clerkClient();
    const clerkUser = await client.users.getUser(userId);
    if (clerkUser.publicMetadata?.role === "admin") {
      resolved = "admin";
    }
  } catch {
    // fallback lookup failed, default to customer
  }

  clerkRoleCache.set(userId, {
    role: resolved,
    expiresAt: Date.now() + ROLE_CACHE_TTL_MS,
  });
  return resolved;
}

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
      if (
        typeof err === "object" &&
        err !== null &&
        (err as { digest?: string }).digest === "DYNAMIC_SERVER_USAGE"
      ) {
        throw err;
      }
      console.error("Direct Bearer token verification fallback failed:", err);
    }
  }

  // No session and no valid token -> not logged in (401)
  if (!userId) {
    throw new UnauthorizedError("Authentication required");
  }

  // Ensure user exists in PostgreSQL (cached per process) and resolve role in parallel if needed
  const [, role] = await Promise.all([
    ensureDbUser(userId),
    resolveUserRole(userId, sessionRole),
  ]);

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
