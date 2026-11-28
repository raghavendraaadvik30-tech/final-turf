import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Every service method becomes a vi.fn created on first use
const m = vi.hoisted(() => {
  const lazy = (): Record<string, ReturnType<typeof vi.fn>> =>
    new Proxy({} as Record<string, ReturnType<typeof vi.fn>>, {
      get(target, key: string) {
        return (target[key] ??= vi.fn());
      },
    });
  return {
    role: { current: "admin" as "admin" | "customer" | "none" },
    booking: lazy(),
    sport: lazy(),
    court: lazy(),
    turf: lazy(),
    closure: lazy(),
    blocked: lazy(),
    rule: lazy(),
    override: lazy(),
    slot: lazy(),
    slotRepo: lazy(),
    user: lazy(),
    dashboard: lazy(),
    assertCourtOwner: vi.fn(),
  };
});

vi.mock("@/server/lib/guards", async () => {
  const { ForbiddenError, UnauthorizedError } = await import("@/server/lib/errors");
  const requireAuth = async () => {
    if (m.role.current === "none") throw new UnauthorizedError("Authentication required");
    return {
      userId: "clerk_1",
      clerkId: "clerk_1",
      role: m.role.current,
      isAdmin: m.role.current === "admin",
    };
  };
  const requireAdmin = async () => {
    const user = await requireAuth();
    if (!user.isAdmin) throw new ForbiddenError("Admin access required");
    return user;
  };
  return { requireAuth, requireAdmin };
});
vi.mock("@/server/db/pool", () => ({ pool: { query: vi.fn(), connect: vi.fn() } }));
vi.mock("@/server/modules/bookings/booking.service", () => ({ bookingService: m.booking }));
vi.mock("@/server/modules/sports/sport.service", () => ({ sportService: m.sport }));
vi.mock("@/server/modules/courts/court.service", () => ({ courtService: m.court }));
vi.mock("@/server/modules/turfs/turf.service", () => ({ turfService: m.turf }));
vi.mock("@/server/modules/closures/closure.service", () => ({ closureService: m.closure }));
vi.mock("@/server/modules/blocked-slots/blocked-slot.service", () => ({ blockedSlotService: m.blocked }));
vi.mock("@/server/modules/price-rules/price-rule.service", () => ({ priceRuleService: m.rule }));
vi.mock("@/server/modules/price-overrides/price-override.service", () => ({ priceOverrideService: m.override }));
vi.mock("@/server/modules/time-slots/time-slot.service", () => ({ timeSlotService: m.slot }));
vi.mock("@/server/modules/time-slots/time-slot.repository", () => ({ timeSlotRepository: m.slotRepo }));
vi.mock("@/server/modules/courts/court.access", () => ({ assertCourtOwner: m.assertCourtOwner }));
vi.mock("@/server/modules/users/user.service", () => ({ userService: m.user }));
vi.mock("@/server/modules/dashboard/dashboard.service", () => ({ dashboardService: m.dashboard }));

import { ConflictError, NotFoundError } from "@/server/lib/errors";

const TURF = "6f1c2a8e-3b7d-4c11-9a2e-5d4f6b8c9e01";

type Case = {
  name: string;
  file: string; // path under app/api
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  url?: string;
  id?: string; // dynamic segment value for the happy path
  badId?: string; // value that must give 400
  body?: unknown; // valid JSON body
  badBody?: unknown; // body that fails validation (400)
  needs: "auth" | "admin";
  service: () => ReturnType<typeof vi.fn>;
  status?: number; // success status (default 200)
  skipJsonCheck?: boolean; // route tolerates a missing/invalid body
};

const idRoute = (dir: string, svc: () => ReturnType<typeof vi.fn>, extra: Partial<Case> = {}) => ({
  file: `${dir}/[id]/route`,
  id: "5",
  badId: "abc",
  service: svc,
  ...extra,
});

const cases: Case[] = [
  // ---- sports
  { name: "GET /sports", file: "sports/route", method: "GET", needs: "auth", service: () => m.sport.list },
  { name: "POST /sports", file: "sports/route", method: "POST", needs: "admin", body: { sport_name: "Cricket" }, badBody: { sport_name: "" }, status: 201, service: () => m.sport.create },
  { name: "GET /sports/:id", method: "GET", needs: "auth", ...idRoute("sports", () => m.sport.getById) },
  { name: "PUT /sports/:id", method: "PUT", needs: "admin", body: { sport_name: "Cricket" }, badBody: {}, ...idRoute("sports", () => m.sport.update) },
  { name: "PATCH /sports/:id", method: "PATCH", needs: "admin", body: { sport_name: "Cricket" }, badBody: {}, ...idRoute("sports", () => m.sport.patch) },
  { name: "DELETE /sports/:id", method: "DELETE", needs: "admin", ...idRoute("sports", () => m.sport.remove) },

  // ---- courts
  { name: "GET /courts", file: "courts/route", method: "GET", needs: "auth", service: () => m.court.list },
  { name: "POST /courts", file: "courts/route", method: "POST", needs: "admin", body: { sport_id: 1, court_type: "court1", amount: 100 }, badBody: { sport_id: 1, court_type: "x", amount: 100 }, status: 201, service: () => m.court.create },
  { name: "GET /courts/:id", method: "GET", needs: "auth", ...idRoute("courts", () => m.court.getById) },
  { name: "PUT /courts/:id", method: "PUT", needs: "admin", body: { sport_id: 1, court_type: "court1", amount: 100 }, badBody: { amount: -1 }, ...idRoute("courts", () => m.court.update) },
  { name: "PATCH /courts/:id", method: "PATCH", needs: "admin", body: { amount: 100 }, badBody: {}, ...idRoute("courts", () => m.court.patch) },
  { name: "DELETE /courts/:id", method: "DELETE", needs: "admin", ...idRoute("courts", () => m.court.remove) },

  // ---- turfs
  { name: "GET /turfs", file: "turfs/route", method: "GET", needs: "auth", service: () => m.turf.list },
  { name: "POST /turfs", file: "turfs/route", method: "POST", needs: "admin", body: { email: "a@b.in", contact_number: "9876543210", location: "X" }, badBody: { email: "bad" }, status: 201, service: () => m.turf.create },
  { name: "GET /turfs/:id", method: "GET", needs: "auth", ...idRoute("turfs", () => m.turf.getById, { id: TURF }) },
  { name: "PUT /turfs/:id", method: "PUT", needs: "admin", body: { email: "a@b.in", contact_number: "9876543210", location: "X" }, badBody: { email: "bad" }, ...idRoute("turfs", () => m.turf.update, { id: TURF }) },
  { name: "PATCH /turfs/:id", method: "PATCH", needs: "admin", body: { location: "Y" }, badBody: {}, ...idRoute("turfs", () => m.turf.patch, { id: TURF }) },
  { name: "DELETE /turfs/:id", method: "DELETE", needs: "admin", ...idRoute("turfs", () => m.turf.remove, { id: TURF }) },

  // ---- closures
  { name: "GET /closures", file: "closures/route", method: "GET", needs: "auth", service: () => m.closure.list },
  { name: "POST /closures", file: "closures/route", method: "POST", needs: "admin", body: { turf_id: TURF, closure_date: "2026-12-25", closure_type: "Holiday", title: "X" }, badBody: { turf_id: "x" }, status: 201, service: () => m.closure.create },
  { name: "GET /closures/:id", method: "GET", needs: "auth", ...idRoute("closures", () => m.closure.getById) },
  { name: "PUT /closures/:id", method: "PUT", needs: "admin", body: { closure_date: "2026-12-25", closure_type: "Holiday", title: "X" }, badBody: { title: "" }, ...idRoute("closures", () => m.closure.update) },
  { name: "PATCH /closures/:id", method: "PATCH", needs: "admin", body: { title: "X" }, badBody: {}, ...idRoute("closures", () => m.closure.patch) },
  { name: "DELETE /closures/:id", method: "DELETE", needs: "admin", ...idRoute("closures", () => m.closure.remove) },

  // ---- blocked slots
  { name: "GET /blocked-slots", file: "blocked-slots/route", method: "GET", needs: "auth", service: () => m.blocked.list },
  { name: "POST /blocked-slots", file: "blocked-slots/route", method: "POST", needs: "admin", body: { turf_id: TURF, blocked_date: "2026-12-01", start_time: "10:00", end_time: "11:00" }, badBody: { turf_id: TURF, blocked_date: "2026-12-01", start_time: "11:00", end_time: "10:00" }, status: 201, service: () => m.blocked.create },
  { name: "GET /blocked-slots/:id", method: "GET", needs: "auth", ...idRoute("blocked-slots", () => m.blocked.getById) },
  { name: "PUT /blocked-slots/:id", method: "PUT", needs: "admin", body: { blocked_date: "2026-12-01", start_time: "10:00", end_time: "11:00" }, badBody: { start_time: "10:00" }, ...idRoute("blocked-slots", () => m.blocked.update) },
  { name: "PATCH /blocked-slots/:id", method: "PATCH", needs: "admin", body: { reason: "x" }, badBody: {}, ...idRoute("blocked-slots", () => m.blocked.patch) },
  { name: "DELETE /blocked-slots/:id", method: "DELETE", needs: "admin", ...idRoute("blocked-slots", () => m.blocked.remove) },

  // ---- price rules
  { name: "GET /price-rules", file: "price-rules/route", method: "GET", needs: "auth", service: () => m.rule.list },
  { name: "POST /price-rules", file: "price-rules/route", method: "POST", needs: "admin", body: { court_id: 1, start_time: "18:00", price: 100 }, badBody: { court_id: 1, start_time: "18:30", price: 100 }, status: 201, service: () => m.rule.create },
  { name: "POST /price-rules/bulk", file: "price-rules/bulk/route", method: "POST", needs: "admin", body: { court_id: 1, start_times: ["06:00"], price: 100 }, badBody: { court_id: 1, start_times: [], price: 100 }, service: () => m.rule.bulkUpsert },
  { name: "GET /price-rules/:id", method: "GET", needs: "auth", ...idRoute("price-rules", () => m.rule.getById) },
  { name: "PUT /price-rules/:id", method: "PUT", needs: "admin", body: { start_time: "18:00", price: 100 }, badBody: { start_time: "18:00" }, ...idRoute("price-rules", () => m.rule.update) },
  { name: "PATCH /price-rules/:id", method: "PATCH", needs: "admin", body: { price: 100 }, badBody: {}, ...idRoute("price-rules", () => m.rule.patch) },
  { name: "DELETE /price-rules/:id", method: "DELETE", needs: "admin", ...idRoute("price-rules", () => m.rule.remove) },

  // ---- price overrides
  { name: "GET /price-overrides", file: "price-overrides/route", method: "GET", needs: "auth", service: () => m.override.list },
  { name: "POST /price-overrides", file: "price-overrides/route", method: "POST", needs: "admin", body: { court_id: 1, slot_date: "2026-12-25", start_time: "18:00", price: 100 }, badBody: { court_id: 1 }, status: 201, service: () => m.override.create },
  { name: "GET /price-overrides/:id", method: "GET", needs: "auth", ...idRoute("price-overrides", () => m.override.getById) },
  { name: "PUT /price-overrides/:id", method: "PUT", needs: "admin", body: { slot_date: "2026-12-25", start_time: "18:00", price: 100 }, badBody: { price: 1 }, ...idRoute("price-overrides", () => m.override.update) },
  { name: "PATCH /price-overrides/:id", method: "PATCH", needs: "admin", body: { price: 100 }, badBody: {}, ...idRoute("price-overrides", () => m.override.patch) },
  { name: "DELETE /price-overrides/:id", method: "DELETE", needs: "admin", ...idRoute("price-overrides", () => m.override.remove) },

  // ---- time slots
  { name: "GET /time-slots", file: "time-slots/route", method: "GET", needs: "auth", service: () => m.slot.list },
  { name: "POST /time-slots", file: "time-slots/route", method: "POST", needs: "admin", body: { court_id: 1, slot_date: "2026-12-01", start_time: "06:00", end_time: "07:00", amount: 100 }, badBody: { court_id: 1, slot_date: "2026-12-01", start_time: "07:00", end_time: "06:00", amount: 100 }, status: 201, service: () => m.slotRepo.create },
  { name: "POST /time-slots/generate", file: "time-slots/generate/route", method: "POST", needs: "admin", body: { court_id: 1, from_date: "2026-12-01", to_date: "2026-12-02" }, badBody: { court_id: 1 }, status: 201, service: () => m.slot.generate },
  { name: "GET /time-slots/:id", method: "GET", needs: "auth", ...idRoute("time-slots", () => m.slot.getById) },
  { name: "PATCH /time-slots/:id", method: "PATCH", needs: "admin", body: { amount: 100 }, badBody: {}, ...idRoute("time-slots", () => m.slot.patch) },

  // ---- bookings (customer)
  { name: "GET /bookings", file: "bookings/route", method: "GET", needs: "auth", service: () => m.booking.list },
  { name: "POST /bookings", file: "bookings/route", method: "POST", needs: "auth", body: { slot_id: 1, user_name: "Ravi", phone_number: "9876543210", payment_type: "full", utr_number: "123456789012" }, badBody: { slot_id: 1, user_name: "Ravi", phone_number: "12345", payment_type: "full", utr_number: "123456789012" }, status: 201, service: () => m.booking.create },
  { name: "GET /bookings/my-bookings", file: "bookings/my-bookings/route", method: "GET", needs: "auth", service: () => m.booking.list },
  { name: "GET /bookings/:id", method: "GET", needs: "auth", ...idRoute("bookings", () => m.booking.getById) },
  { name: "PATCH /bookings/:id/cancel", method: "PATCH", needs: "auth", file: "bookings/[id]/cancel/route", id: "5", badId: "abc", body: { cancel_reason: "Plans changed" }, badBody: { cancel_reason: "no" }, skipJsonCheck: true, service: () => m.booking.cancel },

  // ---- bookings (admin)
  { name: "GET /admin/bookings", file: "admin/bookings/route", method: "GET", needs: "admin", service: () => m.booking.list },
  { name: "DELETE /admin/bookings", file: "admin/bookings/route", method: "DELETE", needs: "admin", body: { booking_ids: [1, "2"] }, badBody: { booking_ids: [] }, service: () => m.booking.deleteMany },
  { name: "GET /admin/bookings/:id", method: "GET", needs: "admin", file: "admin/bookings/[id]/route", id: "5", badId: "abc", service: () => m.booking.getById },
  { name: "PATCH /admin/bookings/:id/accept", method: "PATCH", needs: "admin", file: "admin/bookings/[id]/accept/route", id: "5", badId: "abc", service: () => m.booking.accept },
  { name: "PATCH /admin/bookings/:id/reject", method: "PATCH", needs: "admin", file: "admin/bookings/[id]/reject/route", id: "5", badId: "abc", body: { reason: "Bad UTR" }, badBody: { reason: "x" }, skipJsonCheck: true, service: () => m.booking.reject },
  { name: "PATCH /admin/bookings/:id/collect-payment", method: "PATCH", needs: "admin", file: "admin/bookings/[id]/collect-payment/route", id: "5", badId: "abc", body: { amount_received: 300 }, badBody: { amount_received: -5 }, skipJsonCheck: true, service: () => m.booking.collectPayment },
  { name: "GET /admin/dashboard", file: "admin/dashboard/route", method: "GET", needs: "admin", url: "/api/admin/dashboard?from=2026-12-01&to=2026-12-07", service: () => m.dashboard.getDashboardData },

  // ---- me
  { name: "GET /users/me", file: "users/me/route", method: "GET", needs: "auth", service: () => m.user.getByClerkId },
  { name: "DELETE /users/me", file: "users/me/route", method: "DELETE", needs: "auth", service: () => m.user.deleteMe },
];

function request(c: Case, overrides: { url?: string; body?: unknown; rawBody?: string } = {}) {
  const url = overrides.url ?? c.url ?? `/api/${c.file.replace("/[id]", "/5").replace("/route", "")}`;
  const init: { method: string; headers: Record<string, string>; body?: string } = {
    method: c.method,
    headers: { "content-type": "application/json" },
  };
  if (overrides.rawBody !== undefined) init.body = overrides.rawBody;
  else if ((overrides.body ?? c.body) !== undefined) init.body = JSON.stringify(overrides.body ?? c.body);
  return new NextRequest(new URL(url, "http://localhost:3000"), init);
}

async function call(c: Case, req: NextRequest, id = c.id) {
  const mod = (await import(`@/app/api/${c.file}`)) as Record<string, (...a: unknown[]) => Promise<Response>>;
  const res = await mod[c.method](req, { params: Promise.resolve({ id }) });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

beforeEach(() => {
  vi.resetAllMocks();
  m.role.current = "admin";
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe.each(cases)("$name", (c) => {
  const svc = () => c.service();

  it("returns 401 when not logged in and does not call the service", async () => {
    m.role.current = "none";
    const res = await call(c, request(c));
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: "Authentication required" });
    expect(svc()).not.toHaveBeenCalled();
  });

  if (c.needs === "admin") {
    it("returns 403 for a customer and does not call the service", async () => {
      m.role.current = "customer";
      const res = await call(c, request(c));
      expect(res.status).toBe(403);
      expect(res.body).toEqual({ success: false, message: "Admin access required" });
      expect(svc()).not.toHaveBeenCalled();
    });
  } else {
    it("allows a customer", async () => {
      m.role.current = "customer";
      svc().mockResolvedValue({ ok: true });
      const res = await call(c, request(c));
      expect(res.status).toBe(c.status ?? 200);
    });
  }

  it(`returns ${c.status ?? 200} with { success, message } on success`, async () => {
    svc().mockResolvedValue({ marker: "result" });
    m.assertCourtOwner.mockResolvedValue({});
    const res = await call(c, request(c));
    expect(res.status).toBe(c.status ?? 200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.message).toBe("string");
    expect(svc()).toHaveBeenCalledTimes(1);
  });

  it("maps a service NotFoundError to 404", async () => {
    svc().mockRejectedValue(new NotFoundError("Thing not found"));
    const res = await call(c, request(c));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: "Thing not found" });
  });

  it("maps a service ConflictError to 409", async () => {
    svc().mockRejectedValue(new ConflictError("Already exists"));
    const res = await call(c, request(c));
    expect(res.status).toBe(409);
  });

  it("hides unexpected errors behind a generic 500", async () => {
    svc().mockRejectedValue(new Error("secret db password"));
    const res = await call(c, request(c));
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: "Internal server error" });
  });

  if (c.badId) {
    it("returns 400 for an invalid id and does not call the service", async () => {
      const res = await call(c, request(c), c.badId);
      expect(res.status).toBe(400);
      expect(res.body.message).toBe("Validation failed");
      expect(svc()).not.toHaveBeenCalled();
    });
  }

  if (c.badBody !== undefined) {
    it("returns 400 with field errors for an invalid body and does not call the service", async () => {
      const res = await call(c, request(c, { body: c.badBody }));
      expect(res.status).toBe(400);
      expect(res.body.message).toBe("Validation failed");
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(svc()).not.toHaveBeenCalled();
    });

    if (!c.skipJsonCheck) {
      it("returns 400 'Invalid JSON body' for malformed JSON", async () => {
        const res = await call(c, request(c, { rawBody: "{not json" }));
        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Invalid JSON body");
        expect(svc()).not.toHaveBeenCalled();
      });
    }
  }
});

// ---------------------------------------------------------------------------
// Behaviour that the generic matrix cannot express
// ---------------------------------------------------------------------------
describe("route-specific behaviour", () => {
  it("PATCH cancel treats malformed JSON as an empty body (default reason)", async () => {
    m.role.current = "customer";
    m.booking.cancel.mockResolvedValue({});
    const r = new NextRequest(new URL("/api/bookings/5/cancel", "http://localhost:3000"), { method: "PATCH", body: "{oops" });
    const mod = await import("@/app/api/bookings/[id]/cancel/route");
    const res = await mod.PATCH(r, { params: Promise.resolve({ id: "5" }) });
    expect(res.status).toBe(200);
    expect(m.booking.cancel).toHaveBeenCalledWith(5, "Cancelled by customer", "clerk_1", false);
  });

  const callRoute = async (file: string, method: string, req: NextRequest, id = "5") => {
    const mod = (await import(`@/app/api/${file}`)) as Record<string, (...a: unknown[]) => Promise<Response>>;
    const res = await mod[method](req, { params: Promise.resolve({ id }) });
    return { status: res.status, body: (await res.json()) as Record<string, any> };
  };
  const req = (path: string, method = "GET", body?: unknown) =>
    new NextRequest(new URL(path, "http://localhost:3000"), {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  it("admin routes pass the Clerk id as the owner to services", async () => {
    m.closure.create.mockResolvedValue({});
    await callRoute(
      "closures/route",
      "POST",
      req("/api/closures", "POST", { turf_id: TURF, closure_date: "2026-12-25", closure_type: "Holiday", title: "X" }),
    );
    expect(m.closure.create).toHaveBeenCalledWith(expect.objectContaining({ turf_id: TURF }), "clerk_1");
  });

  it("GET /bookings passes isAdmin from the session", async () => {
    m.booking.list.mockResolvedValue({});
    m.role.current = "customer";
    await callRoute("bookings/route", "GET", req("/api/bookings"));
    expect(m.booking.list).toHaveBeenLastCalledWith(expect.anything(), "clerk_1", false);
    m.role.current = "admin";
    await callRoute("bookings/route", "GET", req("/api/bookings"));
    expect(m.booking.list).toHaveBeenLastCalledWith(expect.anything(), "clerk_1", true);
  });

  it("GET /bookings/my-bookings always uses the customer view, even for admins", async () => {
    m.booking.list.mockResolvedValue({});
    m.role.current = "admin";
    await callRoute("bookings/my-bookings/route", "GET", req("/api/bookings/my-bookings"));
    expect(m.booking.list).toHaveBeenCalledWith(expect.anything(), "clerk_1", false);
  });

  it("GET /admin/bookings/:id bypasses the ownership check (isAdmin = true)", async () => {
    m.booking.getById.mockResolvedValue({});
    await callRoute("admin/bookings/[id]/route", "GET", req("/api/admin/bookings/5"));
    expect(m.booking.getById).toHaveBeenCalledWith(5, "clerk_1", true);
  });

  it("query params are parsed with defaults and coerced", async () => {
    m.sport.list.mockResolvedValue({});
    await callRoute("sports/route", "GET", req("/api/sports?page=2&limit=5&search=%20foo%20"));
    expect(m.sport.list).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      search: "foo",
      sort_by: "sport_name",
      order: "asc",
    });
  });

  it.each([
    ["page=0"],
    ["limit=101"],
    ["order=sideways"],
    ["sort_by=password"],
  ])("rejects invalid list query %s with 400", async (qs) => {
    const res = await callRoute("sports/route", "GET", req(`/api/sports?${qs}`));
    expect(res.status).toBe(400);
    expect(m.sport.list).not.toHaveBeenCalled();
  });

  it("DELETE /admin/bookings coerces string ids to numbers", async () => {
    m.booking.deleteMany.mockResolvedValue({ deleted_count: 2, deleted_ids: [1, 2] });
    const res = await callRoute("admin/bookings/route", "DELETE", req("/api/admin/bookings", "DELETE", { booking_ids: ["1", 2] }));
    expect(m.booking.deleteMany).toHaveBeenCalledWith([1, 2]);
    expect(res.body.message).toBe("Successfully deleted 2 booking(s)");
  });

  it("PATCH reject uses the default reason when the body is empty or invalid JSON", async () => {
    m.booking.reject.mockResolvedValue({});
    const r = new NextRequest(new URL("/api/admin/bookings/5/reject", "http://localhost:3000"), { method: "PATCH", body: "oops" });
    await callRoute("admin/bookings/[id]/reject/route", "PATCH", r);
    expect(m.booking.reject).toHaveBeenCalledWith(5, "Invalid UTR / Transaction not found");
  });

  it("PATCH collect-payment works without a body", async () => {
    m.booking.collectPayment.mockResolvedValue({});
    const r = new NextRequest(new URL("/api/admin/bookings/5/collect-payment", "http://localhost:3000"), { method: "PATCH" });
    await callRoute("admin/bookings/[id]/collect-payment/route", "PATCH", r);
    expect(m.booking.collectPayment).toHaveBeenCalledWith(5, undefined);
  });

  it("PATCH cancel uses the default reason when no body is sent", async () => {
    m.role.current = "customer";
    m.booking.cancel.mockResolvedValue({});
    const r = new NextRequest(new URL("/api/bookings/5/cancel", "http://localhost:3000"), { method: "PATCH" });
    await callRoute("bookings/[id]/cancel/route", "PATCH", r);
    expect(m.booking.cancel).toHaveBeenCalledWith(5, "Cancelled by customer", "clerk_1", false);
  });

  it("POST /time-slots checks court ownership before inserting", async () => {
    m.assertCourtOwner.mockRejectedValue(new NotFoundError("Court not found"));
    const res = await callRoute(
      "time-slots/route",
      "POST",
      req("/api/time-slots", "POST", { court_id: 1, slot_date: "2026-12-01", start_time: "06:00", end_time: "07:00", amount: 100 }),
    );
    expect(res.status).toBe(404);
    expect(m.slotRepo.create).not.toHaveBeenCalled();
  });

  it("GET /admin/dashboard rejects from > to with 400", async () => {
    const res = await callRoute("admin/dashboard/route", "GET", req("/api/admin/dashboard?from=2026-12-10&to=2026-12-01"));
    expect(res.status).toBe(400);
    expect(m.dashboard.getDashboardData).not.toHaveBeenCalled();
  });

  it("DELETE /users/me returns the deleted account", async () => {
    m.user.deleteMe.mockResolvedValue({ user_id: 2 });
    const res = await callRoute("users/me/route", "DELETE", req("/api/users/me", "DELETE"));
    expect(res.body).toMatchObject({ success: true, message: "Account deleted successfully", data: { user_id: 2 } });
    expect(m.user.deleteMe).toHaveBeenCalledWith("clerk_1");
  });
});
