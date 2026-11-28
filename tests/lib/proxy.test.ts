import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  redirectToSignIn: vi.fn(),
  resolveUserRole: vi.fn(),
}));

// clerkMiddleware(handler) returns the handler itself so tests can call it directly.
// createRouteMatcher compiles patterns like "/admin(.*)" to anchored regular expressions.
vi.mock("@clerk/nextjs/server", () => ({
  clerkMiddleware: (handler: unknown) => handler,
  createRouteMatcher: (patterns: string[]) => {
    const regexes = patterns.map((p) => new RegExp(`^${p}$`));
    return (req: { nextUrl: { pathname: string } }) =>
      regexes.some((r) => r.test(req.nextUrl.pathname));
  },
}));
vi.mock("@/server/lib/guards", () => ({ resolveUserRole: m.resolveUserRole }));

// proxy.ts builds its route matchers when it is imported, so import it only after the mocks above
const { default: proxy, config } = await import("@/proxy");

type Handler = (auth: () => Promise<unknown>, req: unknown) => Promise<Response | undefined>;
const handler = proxy as unknown as Handler;

const reqFor = (path: string) => {
  const url = new URL(path, "http://localhost:3000");
  return { url: url.toString(), nextUrl: url };
};

function session(opts: { userId?: string | null; claimRole?: string } = {}) {
  m.auth.mockResolvedValue({
    userId: opts.userId ?? null,
    sessionClaims: opts.claimRole ? { metadata: { role: opts.claimRole } } : {},
    redirectToSignIn: m.redirectToSignIn,
  });
}

const run = (path: string) => handler(m.auth, reqFor(path));

beforeEach(() => {
  vi.resetAllMocks();
  m.redirectToSignIn.mockReturnValue(new Response(null, { status: 307, headers: { location: "/sign-in" } }));
});

describe("proxy (route protection)", () => {
  it("never intercepts /api routes", async () => {
    session({ userId: null });
    expect(await run("/api/bookings")).toBeUndefined();
    expect(m.auth).not.toHaveBeenCalled();
  });

  describe("signed-out visitors", () => {
    it.each([
      "/admin/dashboard",
      "/admin",
      "/dashboard",
      "/bookings/5",
      "/my-bookings",
      "/payment",
      "/invoices/12",
      "/profile",
    ])("are sent to sign-in for %s and come back afterwards", async (path) => {
      session({ userId: null });
      const res = await run(path);
      expect(res).toBe(m.redirectToSignIn.mock.results[0].value);
      expect(m.redirectToSignIn).toHaveBeenCalledWith({
        returnBackUrl: new URL(path, "http://localhost:3000").toString(),
      });
      expect(m.resolveUserRole).not.toHaveBeenCalled();
    });

    it.each(["/", "/sign-in", "/sign-up", "/terms"])("can open public page %s", async (path) => {
      session({ userId: null });
      expect(await run(path)).toBeUndefined();
      expect(m.redirectToSignIn).not.toHaveBeenCalled();
    });
  });

  describe("customers", () => {
    beforeEach(() => {
      session({ userId: "u1", claimRole: "customer" });
      m.resolveUserRole.mockResolvedValue("customer");
    });

    it.each(["/dashboard", "/my-bookings", "/bookings/5", "/payment", "/invoices", "/profile"])(
      "can open %s",
      async (path) => {
        expect(await run(path)).toBeUndefined();
      },
    );

    it.each(["/admin/dashboard", "/admin", "/admin/bookings"])("are redirected from %s to /dashboard", async (path) => {
      const res = (await run(path)) as Response;
      expect(res.status).toBe(307);
      expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
    });
  });

  describe("admins", () => {
    beforeEach(() => {
      session({ userId: "a1", claimRole: "admin" });
      m.resolveUserRole.mockResolvedValue("admin");
    });

    it.each(["/admin/dashboard", "/admin/reports"])("can open %s", async (path) => {
      expect(await run(path)).toBeUndefined();
    });

    it.each(["/dashboard", "/my-bookings", "/bookings/5", "/payment", "/invoices/3", "/profile"])(
      "are redirected from customer page %s to /admin/dashboard",
      async (path) => {
        const res = (await run(path)) as Response;
        expect(res.status).toBe(307);
        expect(new URL(res.headers.get("location")!).pathname).toBe("/admin/dashboard");
      },
    );

    it("can still open public pages", async () => {
      expect(await run("/")).toBeUndefined();
    });
  });

  it("passes the session claim role to resolveUserRole", async () => {
    session({ userId: "u1", claimRole: "admin" });
    m.resolveUserRole.mockResolvedValue("admin");
    await run("/admin/dashboard");
    expect(m.resolveUserRole).toHaveBeenCalledWith("u1", "admin");
  });

  it("passes undefined when the token has no role claim (falls back to a Clerk lookup)", async () => {
    session({ userId: "u1" });
    m.resolveUserRole.mockResolvedValue("customer");
    await run("/dashboard");
    expect(m.resolveUserRole).toHaveBeenCalledWith("u1", undefined);
  });

  it("does not resolve roles for signed-in users on public pages' redirects", async () => {
    session({ userId: "u1", claimRole: "customer" });
    m.resolveUserRole.mockResolvedValue("customer");
    expect(await run("/")).toBeUndefined();
  });
});

describe("proxy config", () => {
  const [pageMatcher, apiMatcher] = config.matcher;

  it("defines a page matcher and an api/trpc matcher", () => {
    expect(config.matcher).toHaveLength(2);
    expect(apiMatcher).toBe("/(api|trpc)(.*)");
  });

  it("page matcher skips Next internals and static assets", () => {
    expect(pageMatcher).toContain("_next");
    for (const ext of ["css", "png", "jpe?g", "svg", "ico", "woff2?", "webmanifest"]) {
      expect(pageMatcher).toContain(ext);
    }
  });
});
