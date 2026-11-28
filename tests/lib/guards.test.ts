import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  getUser: vi.fn(),
  verifyToken: vi.fn(),
  headersGet: vi.fn(),
  query: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: m.auth,
  verifyToken: m.verifyToken,
  clerkClient: async () => ({ users: { getUser: m.getUser } }),
}));
vi.mock("next/headers", () => ({
  headers: async () => ({ get: m.headersGet }),
}));
vi.mock("@/server/db/pool", () => ({ pool: { query: m.query } }));

import {
  ensureDbUser,
  evictRoleCache,
  evictUserCaches,
  requireAdmin,
  requireAuth,
  resolveUserRole,
} from "@/server/lib/guards";
import { ForbiddenError, UnauthorizedError } from "@/server/lib/errors";

// Every test uses a unique Clerk id because the guards cache per process
let counter = 0;
const uid = () => `user_test_${Date.now()}_${++counter}`;

beforeEach(() => {
  vi.resetAllMocks();
  m.query.mockResolvedValue({ rows: [] });
  m.headersGet.mockReturnValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("resolveUserRole", () => {
  it("trusts an 'admin' session claim without calling Clerk", async () => {
    expect(await resolveUserRole(uid(), "admin")).toBe("admin");
    expect(m.getUser).not.toHaveBeenCalled();
  });

  it("trusts a 'customer' session claim without calling Clerk", async () => {
    expect(await resolveUserRole(uid(), "customer")).toBe("customer");
    expect(m.getUser).not.toHaveBeenCalled();
  });

  it("falls back to Clerk publicMetadata when the claim is missing", async () => {
    m.getUser.mockResolvedValue({ publicMetadata: { role: "admin" } });
    expect(await resolveUserRole(uid())).toBe("admin");
    expect(m.getUser).toHaveBeenCalledTimes(1);
  });

  it("defaults to customer when Clerk metadata has no admin role", async () => {
    m.getUser.mockResolvedValue({ publicMetadata: {} });
    expect(await resolveUserRole(uid())).toBe("customer");
  });

  it("ignores unknown claim values and asks Clerk", async () => {
    m.getUser.mockResolvedValue({ publicMetadata: { role: "admin" } });
    expect(await resolveUserRole(uid(), "superuser")).toBe("admin");
  });

  it("defaults to customer when the Clerk lookup fails", async () => {
    m.getUser.mockRejectedValue(new Error("network"));
    expect(await resolveUserRole(uid())).toBe("customer");
  });

  it("caches the Clerk lookup for 30 seconds", async () => {
    const id = uid();
    vi.setSystemTime(new Date("2026-11-28T10:00:00Z"));
    m.getUser.mockResolvedValue({ publicMetadata: { role: "admin" } });

    await resolveUserRole(id);
    await resolveUserRole(id);
    expect(m.getUser).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-11-28T10:00:31Z"));
    await resolveUserRole(id);
    expect(m.getUser).toHaveBeenCalledTimes(2);
  });

  it("evictRoleCache forces a fresh Clerk lookup", async () => {
    const id = uid();
    m.getUser.mockResolvedValue({ publicMetadata: { role: "admin" } });
    await resolveUserRole(id);
    evictRoleCache(id);
    m.getUser.mockResolvedValue({ publicMetadata: {} });
    expect(await resolveUserRole(id)).toBe("customer");
    expect(m.getUser).toHaveBeenCalledTimes(2);
  });
});

describe("ensureDbUser", () => {
  it("inserts the user once and then uses the cache", async () => {
    const id = uid();
    await ensureDbUser(id);
    await ensureDbUser(id);
    expect(m.query).toHaveBeenCalledTimes(1);
    expect(m.query).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT (clerk_id) DO NOTHING"),
      [id],
    );
  });

  it("does not throw and retries next time when the insert fails", async () => {
    const id = uid();
    m.query.mockRejectedValueOnce(new Error("db down"));
    await expect(ensureDbUser(id)).resolves.toBeUndefined();
    await ensureDbUser(id);
    expect(m.query).toHaveBeenCalledTimes(2);
  });

  it("evictUserCaches makes the next call insert again", async () => {
    const id = uid();
    await ensureDbUser(id);
    evictUserCaches(id);
    await ensureDbUser(id);
    expect(m.query).toHaveBeenCalledTimes(2);
  });
});

describe("requireAuth", () => {
  it("returns the Clerk session user with the claim role", async () => {
    const id = uid();
    m.auth.mockResolvedValue({ userId: id, sessionClaims: { metadata: { role: "admin" } } });

    await expect(requireAuth()).resolves.toEqual({
      userId: id,
      clerkId: id,
      role: "admin",
      isAdmin: true,
    });
    expect(m.query).toHaveBeenCalledWith(expect.any(String), [id]);
  });

  it("returns a customer when the session has a customer claim", async () => {
    m.auth.mockResolvedValue({ userId: uid(), sessionClaims: { metadata: { role: "customer" } } });
    const user = await requireAuth();
    expect(user.role).toBe("customer");
    expect(user.isAdmin).toBe(false);
  });

  it("throws 401 when there is no session and no Authorization header", async () => {
    m.auth.mockResolvedValue({ userId: null });
    await expect(requireAuth()).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(requireAuth()).rejects.toThrow("Authentication required");
  });

  it("throws 401 when auth() itself throws and no header is present", async () => {
    m.auth.mockRejectedValue(new Error("no clerk context"));
    await expect(requireAuth()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("accepts a valid Bearer token when there is no session", async () => {
    const id = uid();
    m.auth.mockResolvedValue({ userId: null });
    m.headersGet.mockReturnValue("Bearer  token-abc ");
    m.verifyToken.mockResolvedValue({ sub: id, metadata: { role: "admin" } });

    const user = await requireAuth();
    expect(m.verifyToken).toHaveBeenCalledWith("token-abc", expect.any(Object));
    expect(user).toMatchObject({ userId: id, role: "admin", isAdmin: true });
  });

  it("reads userId / user_id from the token when sub is missing", async () => {
    const id = uid();
    m.auth.mockResolvedValue({ userId: null });
    m.headersGet.mockReturnValue("Bearer t");
    m.verifyToken.mockResolvedValue({ user_id: id, metadata: { role: "customer" } });
    expect((await requireAuth()).userId).toBe(id);
  });

  it("ignores a non-Bearer Authorization header", async () => {
    m.auth.mockResolvedValue({ userId: null });
    m.headersGet.mockReturnValue("Basic abc");
    await expect(requireAuth()).rejects.toBeInstanceOf(UnauthorizedError);
    expect(m.verifyToken).not.toHaveBeenCalled();
  });

  it("throws 401 when the Bearer token is invalid", async () => {
    m.auth.mockResolvedValue({ userId: null });
    m.headersGet.mockReturnValue("Bearer bad");
    m.verifyToken.mockRejectedValue(new Error("invalid signature"));
    await expect(requireAuth()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("throws 401 when the token payload has no user id", async () => {
    m.auth.mockResolvedValue({ userId: null });
    m.headersGet.mockReturnValue("Bearer t");
    m.verifyToken.mockResolvedValue({ metadata: {} });
    await expect(requireAuth()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("re-throws Next.js DYNAMIC_SERVER_USAGE errors", async () => {
    m.auth.mockResolvedValue({ userId: null });
    const dynamic = Object.assign(new Error("dynamic"), { digest: "DYNAMIC_SERVER_USAGE" });
    m.headersGet.mockImplementation(() => {
      throw dynamic;
    });
    await expect(requireAuth()).rejects.toBe(dynamic);
  });
});

describe("requireAdmin", () => {
  it("returns the user when the role is admin", async () => {
    m.auth.mockResolvedValue({ userId: uid(), sessionClaims: { metadata: { role: "admin" } } });
    expect((await requireAdmin()).isAdmin).toBe(true);
  });

  it("throws 403 for customers", async () => {
    m.auth.mockResolvedValue({ userId: uid(), sessionClaims: { metadata: { role: "customer" } } });
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
    m.auth.mockResolvedValue({ userId: uid(), sessionClaims: { metadata: { role: "customer" } } });
    await expect(requireAdmin()).rejects.toThrow("Admin access required");
  });

  it("throws 401 when not logged in", async () => {
    m.auth.mockResolvedValue({ userId: null });
    await expect(requireAdmin()).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
