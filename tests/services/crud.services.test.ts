import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  sport: {
    create: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    update: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  court: {
    create: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    update: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  user: {
    create: vi.fn(),
    findById: vi.fn(),
    findByClerkId: vi.fn(),
    findAll: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    checkUserOwnsTurf: vi.fn(),
    deleteByClerkId: vi.fn(),
  },
  turf: {
    create: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    update: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  deleteClerkUser: vi.fn(),
  evictUserCaches: vi.fn(),
}));

vi.mock("@/server/modules/sports/sport.repository", () => ({ sportRepository: m.sport }));
vi.mock("@/server/modules/courts/court.repository", () => ({ courtRepository: m.court }));
vi.mock("@/server/modules/users/user.repository", () => ({ userRepository: m.user }));
vi.mock("@/server/modules/turfs/turf.repository", () => ({ turfRepository: m.turf }));
vi.mock("@/server/lib/guards", () => ({ evictUserCaches: m.evictUserCaches }));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { deleteUser: m.deleteClerkUser } }),
}));

import { ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { courtService } from "@/server/modules/courts/court.service";
import { sportService } from "@/server/modules/sports/sport.service";
import { turfService } from "@/server/modules/turfs/turf.service";
import { userService } from "@/server/modules/users/user.service";
import { assertTurfOwner } from "@/server/modules/turfs/turf.access";
import { assertCourtOwner } from "@/server/modules/courts/court.access";
import { adminUser, court, customerUser, OTHER_TURF_ID, turf, TURF_ID } from "../helpers/fixtures";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("pagination (shared by every list)", () => {
  it.each([
    [0, 10, 0],
    [1, 10, 1],
    [10, 10, 1],
    [11, 10, 2],
    [95, 20, 5],
  ])("total=%i limit=%i -> total_pages=%i", async (total, limit, pages) => {
    m.sport.findAll.mockResolvedValue({ sports: [], total });
    const res = await sportService.list({
      page: 1,
      limit,
      search: "",
      sort_by: "sport_name",
      order: "asc",
    });
    expect(res.pagination).toEqual({ page: 1, limit, total, total_pages: pages });
  });
});

describe("sportService", () => {
  const sport = { sport_id: 1, sport_name: "Cricket" };

  it("create delegates to the repository", async () => {
    m.sport.create.mockResolvedValue(sport);
    expect(await sportService.create({ sport_name: "Cricket" })).toBe(sport);
    expect(m.sport.create).toHaveBeenCalledWith({ sport_name: "Cricket" });
  });

  it("getById returns the sport", async () => {
    m.sport.findById.mockResolvedValue(sport);
    expect(await sportService.getById(1)).toBe(sport);
  });

  it("getById throws 404 when missing", async () => {
    m.sport.findById.mockResolvedValue(null);
    await expect(sportService.getById(9)).rejects.toThrow(new NotFoundError("Sport not found"));
  });

  it("list returns sports with pagination", async () => {
    m.sport.findAll.mockResolvedValue({ sports: [sport], total: 1 });
    const res = await sportService.list({
      page: 1,
      limit: 10,
      search: "",
      sort_by: "sport_name",
      order: "asc",
    });
    expect(res.sports).toEqual([sport]);
  });

  it.each(["update", "patch"] as const)("%s throws 404 when the sport is missing", async (method) => {
    m.sport.update.mockResolvedValue(null);
    m.sport.patch.mockResolvedValue(null);
    await expect(sportService[method](1, { sport_name: "X" })).rejects.toBeInstanceOf(NotFoundError);
  });

  it.each(["update", "patch"] as const)("%s returns the updated sport", async (method) => {
    m.sport.update.mockResolvedValue(sport);
    m.sport.patch.mockResolvedValue(sport);
    expect(await sportService[method](1, { sport_name: "Cricket" })).toBe(sport);
  });

  it("remove succeeds, or throws 404 when nothing was deleted", async () => {
    m.sport.delete.mockResolvedValueOnce(true);
    await expect(sportService.remove(1)).resolves.toBeUndefined();
    m.sport.delete.mockResolvedValueOnce(false);
    await expect(sportService.remove(1)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("courtService", () => {
  const input = { sport_id: 1, court_type: "court1" as const, amount: 100, is_available: true };

  it("create checks that the sport exists first", async () => {
    m.sport.findById.mockResolvedValue({ sport_id: 1 });
    m.court.create.mockResolvedValue(court);
    expect(await courtService.create(input)).toBe(court);
  });

  it("create throws 404 and does not insert when the sport is missing", async () => {
    m.sport.findById.mockResolvedValue(null);
    await expect(courtService.create(input)).rejects.toThrow("Sport not found");
    expect(m.court.create).not.toHaveBeenCalled();
  });

  it("getById returns the court or 404", async () => {
    m.court.findById.mockResolvedValueOnce(court);
    expect(await courtService.getById(10)).toBe(court);
    m.court.findById.mockResolvedValueOnce(null);
    await expect(courtService.getById(10)).rejects.toThrow("Court not found");
  });

  it("list builds pagination", async () => {
    m.court.findAll.mockResolvedValue({ courts: [court], total: 25 });
    const res = await courtService.list({
      page: 2,
      limit: 10,
      sort_by: "created_at",
      order: "desc",
    });
    expect(res.pagination.total_pages).toBe(3);
  });

  it("update checks the sport and throws 404 when the court is missing", async () => {
    m.sport.findById.mockResolvedValue({ sport_id: 1 });
    m.court.update.mockResolvedValue(null);
    await expect(courtService.update(10, input)).rejects.toThrow("Court not found");
  });

  it("update throws 404 when the sport is missing", async () => {
    m.sport.findById.mockResolvedValue(null);
    await expect(courtService.update(10, input)).rejects.toThrow("Sport not found");
    expect(m.court.update).not.toHaveBeenCalled();
  });

  it("patch skips the sport check when sport_id is not sent", async () => {
    m.court.patch.mockResolvedValue(court);
    await courtService.patch(10, { amount: 5 });
    expect(m.sport.findById).not.toHaveBeenCalled();
  });

  it("patch checks the sport when sport_id is sent", async () => {
    m.sport.findById.mockResolvedValue(null);
    await expect(courtService.patch(10, { sport_id: 99 })).rejects.toThrow("Sport not found");
  });

  it("patch throws 404 when the court is missing", async () => {
    m.court.patch.mockResolvedValue(null);
    await expect(courtService.patch(10, { amount: 5 })).rejects.toThrow("Court not found");
  });

  it("remove succeeds or throws 404", async () => {
    m.court.delete.mockResolvedValueOnce(true);
    await expect(courtService.remove(10)).resolves.toBeUndefined();
    m.court.delete.mockResolvedValueOnce(false);
    await expect(courtService.remove(10)).rejects.toThrow("Court not found");
  });
});

describe("userService", () => {
  it("create passes the clerk id", async () => {
    m.user.create.mockResolvedValue(customerUser);
    await userService.create({ clerk_id: "user_x" });
    expect(m.user.create).toHaveBeenCalledWith("user_x");
  });

  it("getById / getByClerkId return the user or 404", async () => {
    m.user.findById.mockResolvedValueOnce(customerUser);
    expect(await userService.getById(2)).toBe(customerUser);
    m.user.findById.mockResolvedValueOnce(null);
    await expect(userService.getById(2)).rejects.toThrow("User not found");

    m.user.findByClerkId.mockResolvedValueOnce(customerUser);
    expect(await userService.getByClerkId("u")).toBe(customerUser);
    m.user.findByClerkId.mockResolvedValueOnce(null);
    await expect(userService.getByClerkId("u")).rejects.toThrow("User not found");
  });

  it("list builds pagination", async () => {
    m.user.findAll.mockResolvedValue({ users: [customerUser], total: 1 });
    const res = await userService.list({
      page: 1,
      limit: 10,
      search: "",
      sort_by: "created_at",
      order: "desc",
    });
    expect(res.users).toEqual([customerUser]);
    expect(res.pagination.total_pages).toBe(1);
  });

  it("update and remove throw 404 when missing", async () => {
    m.user.update.mockResolvedValueOnce(null);
    await expect(userService.update(1, { clerk_id: "x" })).rejects.toThrow("User not found");
    m.user.update.mockResolvedValueOnce(customerUser);
    expect(await userService.update(1, { clerk_id: "x" })).toBe(customerUser);

    m.user.delete.mockResolvedValueOnce(false);
    await expect(userService.remove(1)).rejects.toThrow("User not found");
    m.user.delete.mockResolvedValueOnce(true);
    await expect(userService.remove(1)).resolves.toBeUndefined();
  });

  describe("deleteMe", () => {
    it("throws 404 when the user does not exist", async () => {
      m.user.findByClerkId.mockResolvedValue(null);
      await expect(userService.deleteMe("u")).rejects.toThrow("User not found");
      expect(m.deleteClerkUser).not.toHaveBeenCalled();
    });

    it("throws 403 for turf owners and deletes nothing", async () => {
      m.user.findByClerkId.mockResolvedValue(adminUser);
      m.user.checkUserOwnsTurf.mockResolvedValue(true);
      await expect(userService.deleteMe("u")).rejects.toBeInstanceOf(ForbiddenError);
      expect(m.deleteClerkUser).not.toHaveBeenCalled();
      expect(m.user.deleteByClerkId).not.toHaveBeenCalled();
    });

    it("deletes from Clerk and Postgres, then evicts the caches", async () => {
      m.user.findByClerkId.mockResolvedValue(customerUser);
      m.user.checkUserOwnsTurf.mockResolvedValue(false);
      m.deleteClerkUser.mockResolvedValue(undefined);
      m.user.deleteByClerkId.mockResolvedValue(customerUser);

      expect(await userService.deleteMe("user_customer_1")).toBe(customerUser);
      expect(m.deleteClerkUser).toHaveBeenCalledWith("user_customer_1");
      expect(m.evictUserCaches).toHaveBeenCalledWith("user_customer_1");
    });

    it("still deletes the DB row when the Clerk deletion fails", async () => {
      m.user.findByClerkId.mockResolvedValue(customerUser);
      m.user.checkUserOwnsTurf.mockResolvedValue(false);
      m.deleteClerkUser.mockRejectedValue(new Error("clerk down"));
      m.user.deleteByClerkId.mockResolvedValue(customerUser);

      await expect(userService.deleteMe("u")).resolves.toBe(customerUser);
      expect(m.user.deleteByClerkId).toHaveBeenCalled();
    });

    it("throws 404 when the DB row could not be deleted", async () => {
      m.user.findByClerkId.mockResolvedValue(customerUser);
      m.user.checkUserOwnsTurf.mockResolvedValue(false);
      m.user.deleteByClerkId.mockResolvedValue(null);
      await expect(userService.deleteMe("u")).rejects.toThrow("User record could not be deleted");
      expect(m.evictUserCaches).not.toHaveBeenCalled();
    });
  });
});

describe("turf ownership (assertTurfOwner and turfService)", () => {
  it("assertTurfOwner returns the owner for their own turf", async () => {
    m.user.findByClerkId.mockResolvedValue(adminUser);
    m.turf.findById.mockResolvedValue(turf);
    expect(await assertTurfOwner(TURF_ID, "u")).toBe(adminUser);
  });

  it("assertTurfOwner throws 404 when the admin has no user row", async () => {
    m.user.findByClerkId.mockResolvedValue(null);
    await expect(assertTurfOwner(TURF_ID, "u")).rejects.toThrow("User not found");
  });

  it("assertTurfOwner throws 404 when the turf is missing", async () => {
    m.user.findByClerkId.mockResolvedValue(adminUser);
    m.turf.findById.mockResolvedValue(null);
    await expect(assertTurfOwner(TURF_ID, "u")).rejects.toThrow("Turf not found");
  });

  it("assertTurfOwner throws 403 for another admin's turf", async () => {
    m.user.findByClerkId.mockResolvedValue(customerUser);
    m.turf.findById.mockResolvedValue(turf);
    await expect(assertTurfOwner(TURF_ID, "u")).rejects.toThrow(
      new ForbiddenError("You do not own this turf"),
    );
  });

  it("create sets the owner from the logged-in user", async () => {
    m.user.findByClerkId.mockResolvedValue(adminUser);
    m.turf.create.mockResolvedValue(turf);
    const input = { email: "a@b.in", contact_number: "9876543210", location: "X" };
    await turfService.create(input, "u");
    expect(m.turf.create).toHaveBeenCalledWith(adminUser.user_id, input);
  });

  it("create throws 404 when the admin has no user row", async () => {
    m.user.findByClerkId.mockResolvedValue(null);
    await expect(
      turfService.create({ email: "a@b.in", contact_number: "9876543210", location: "X" }, "u"),
    ).rejects.toThrow("User not found");
  });

  it("getById returns the turf or 404", async () => {
    m.turf.findById.mockResolvedValueOnce(turf);
    expect(await turfService.getById(TURF_ID)).toBe(turf);
    m.turf.findById.mockResolvedValueOnce(null);
    await expect(turfService.getById(OTHER_TURF_ID)).rejects.toThrow("Turf not found");
  });

  it("list builds pagination", async () => {
    m.turf.findAll.mockResolvedValue({ turfs: [turf], total: 3 });
    const res = await turfService.list({ page: 1, limit: 2, search: "", sort_by: "created_at", order: "desc" } as never);
    expect(res.pagination.total_pages).toBe(2);
  });

  describe.each([
    ["update", { email: "a@b.in", contact_number: "9876543210", location: "X" }],
    ["patch", { location: "Y" }],
  ] as const)("%s", (method, input) => {
    it("succeeds for the owner", async () => {
      m.user.findByClerkId.mockResolvedValue(adminUser);
      m.turf.findById.mockResolvedValue(turf);
      m.turf.update.mockResolvedValue(turf);
      m.turf.patch.mockResolvedValue(turf);
      expect(await turfService[method](TURF_ID, input as never, "u")).toBe(turf);
    });

    it("throws 403 for a non-owner and does not write", async () => {
      m.user.findByClerkId.mockResolvedValue(customerUser);
      m.turf.findById.mockResolvedValue(turf);
      await expect(turfService[method](TURF_ID, input as never, "u")).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      expect(m.turf.update).not.toHaveBeenCalled();
      expect(m.turf.patch).not.toHaveBeenCalled();
    });

    it("throws 404 when the row disappears during the update", async () => {
      m.user.findByClerkId.mockResolvedValue(adminUser);
      m.turf.findById.mockResolvedValue(turf);
      m.turf.update.mockResolvedValue(null);
      m.turf.patch.mockResolvedValue(null);
      await expect(turfService[method](TURF_ID, input as never, "u")).rejects.toThrow(
        "Turf not found",
      );
    });
  });

  describe("remove", () => {
    it("deletes for the owner", async () => {
      m.user.findByClerkId.mockResolvedValue(adminUser);
      m.turf.findById.mockResolvedValue(turf);
      m.turf.delete.mockResolvedValue(true);
      await expect(turfService.remove(TURF_ID, "u")).resolves.toBeUndefined();
    });

    it("throws 403 for a non-owner", async () => {
      m.user.findByClerkId.mockResolvedValue(customerUser);
      m.turf.findById.mockResolvedValue(turf);
      await expect(turfService.remove(TURF_ID, "u")).rejects.toBeInstanceOf(ForbiddenError);
      expect(m.turf.delete).not.toHaveBeenCalled();
    });

    it("throws 404 when nothing was deleted", async () => {
      m.user.findByClerkId.mockResolvedValue(adminUser);
      m.turf.findById.mockResolvedValue(turf);
      m.turf.delete.mockResolvedValue(false);
      await expect(turfService.remove(TURF_ID, "u")).rejects.toThrow("Turf not found");
    });
  });
});

describe("assertCourtOwner", () => {
  it("returns the court and the existing user", async () => {
    m.court.findById.mockResolvedValue(court);
    m.user.findByClerkId.mockResolvedValue(adminUser);
    expect(await assertCourtOwner(10, "u")).toEqual({ court, owner: adminUser });
  });

  it("throws 404 when the court is missing", async () => {
    m.court.findById.mockResolvedValue(null);
    await expect(assertCourtOwner(10, "u")).rejects.toThrow("Court not found");
  });

  it("creates the user when it does not exist yet", async () => {
    m.court.findById.mockResolvedValue(court);
    m.user.findByClerkId.mockResolvedValue(null);
    m.user.create.mockResolvedValue(adminUser);
    const res = await assertCourtOwner(10, "u");
    expect(m.user.create).toHaveBeenCalledWith("u");
    expect(res.owner).toBe(adminUser);
  });

  it("returns owner undefined when the user cannot be created", async () => {
    m.court.findById.mockResolvedValue(court);
    m.user.findByClerkId.mockResolvedValue(null);
    m.user.create.mockRejectedValue(new Error("db"));
    const res = await assertCourtOwner(10, "u");
    expect(res.court).toBe(court);
    expect(res.owner).toBeUndefined();
  });
});
