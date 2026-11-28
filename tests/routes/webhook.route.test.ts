import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  verifyWebhook: vi.fn(),
  query: vi.fn(),
  evictRoleCache: vi.fn(),
  evictUserCaches: vi.fn(),
}));

vi.mock("@clerk/nextjs/webhooks", () => ({ verifyWebhook: m.verifyWebhook }));
vi.mock("@/server/db/pool", () => ({ pool: { query: m.query } }));
vi.mock("@/server/lib/guards", () => ({
  evictRoleCache: m.evictRoleCache,
  evictUserCaches: m.evictUserCaches,
}));

import { POST } from "@/app/api/webhooks/clerk/route";

const req = () =>
  new NextRequest(new URL("/api/webhooks/clerk", "http://localhost:3000"), {
    method: "POST",
    body: "{}",
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/webhooks/clerk", () => {
  it("user.created inserts the user idempotently", async () => {
    m.verifyWebhook.mockResolvedValue({ type: "user.created", data: { id: "user_1" } });
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      message: "Clerk user.created webhook processed successfully",
    });
    expect(m.query).toHaveBeenCalledWith(expect.stringContaining("ON CONFLICT (clerk_id) DO NOTHING"), ["user_1"]);
  });

  it("user.updated evicts only the role cache", async () => {
    m.verifyWebhook.mockResolvedValue({ type: "user.updated", data: { id: "user_1" } });
    expect((await POST(req())).status).toBe(200);
    expect(m.evictRoleCache).toHaveBeenCalledWith("user_1");
    expect(m.evictUserCaches).not.toHaveBeenCalled();
    expect(m.query).not.toHaveBeenCalled();
  });

  it("user.deleted evicts all caches and keeps booking history (no DB delete)", async () => {
    m.verifyWebhook.mockResolvedValue({ type: "user.deleted", data: { id: "user_1" } });
    expect((await POST(req())).status).toBe(200);
    expect(m.evictUserCaches).toHaveBeenCalledWith("user_1");
    expect(m.query).not.toHaveBeenCalled();
  });

  it.each(["user.updated", "user.deleted"])("%s without an id does not evict anything", async (type) => {
    m.verifyWebhook.mockResolvedValue({ type, data: {} });
    expect((await POST(req())).status).toBe(200);
    expect(m.evictRoleCache).not.toHaveBeenCalled();
    expect(m.evictUserCaches).not.toHaveBeenCalled();
  });

  it("ignores other event types with 200", async () => {
    m.verifyWebhook.mockResolvedValue({ type: "session.created", data: { id: "s_1" } });
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, message: "Event ignored" });
  });

  it("returns 400 when the signature verification fails and writes nothing", async () => {
    m.verifyWebhook.mockRejectedValue(new Error("Invalid signature"));
    const res = await POST(req());
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ success: false, message: "Webhook processing failed" });
    expect(m.query).not.toHaveBeenCalled();
  });

  it("returns 400 when the database insert fails", async () => {
    m.verifyWebhook.mockResolvedValue({ type: "user.created", data: { id: "user_1" } });
    m.query.mockRejectedValue(new Error("db down"));
    expect((await POST(req())).status).toBe(400);
  });
});
