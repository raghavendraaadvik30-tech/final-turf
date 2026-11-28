import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  closureRepo: {
    create: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    update: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  blockedRepo: {
    create: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    existsOverlap: vi.fn(),
    update: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  assertTurfOwner: vi.fn(),
  blockSlots: vi.fn(),
  unblockSlots: vi.fn(),
}));

vi.mock("@/server/modules/closures/closure.repository", () => ({ closureRepository: m.closureRepo }));
vi.mock("@/server/modules/blocked-slots/blocked-slot.repository", () => ({
  blockedSlotRepository: m.blockedRepo,
}));
vi.mock("@/server/modules/turfs/turf.access", () => ({ assertTurfOwner: m.assertTurfOwner }));
vi.mock("@/server/modules/time-slots/slot-sync", () => ({
  blockSlots: m.blockSlots,
  unblockSlots: m.unblockSlots,
}));

import { ConflictError, ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { blockedSlotService } from "@/server/modules/blocked-slots/blocked-slot.service";
import { closureService } from "@/server/modules/closures/closure.service";
import { adminUser, TURF_ID } from "../helpers/fixtures";

beforeEach(() => {
  vi.resetAllMocks();
  m.assertTurfOwner.mockResolvedValue(adminUser);
});

// ---------------------------------------------------------------------------
describe("closureService", () => {
  const closure = {
    closure_id: 1,
    turf_id: TURF_ID,
    closure_date: "2026-12-25",
    closure_type: "Holiday",
    title: "Christmas",
    description: null,
  };

  it("create checks ownership, saves created_by and blocks the date's slots", async () => {
    m.closureRepo.create.mockResolvedValue(closure);
    const input = {
      turf_id: TURF_ID,
      closure_date: "2026-12-25",
      closure_type: "Holiday" as const,
      title: "Christmas",
      description: null,
    };
    expect(await closureService.create(input, "clerk")).toBe(closure);
    expect(m.assertTurfOwner).toHaveBeenCalledWith(TURF_ID, "clerk");
    expect(m.closureRepo.create).toHaveBeenCalledWith(input, adminUser.user_id);
    expect(m.blockSlots).toHaveBeenCalledWith("Christmas", "2026-12-25");
  });

  it("create uses a fallback reason when the title is empty", async () => {
    m.closureRepo.create.mockResolvedValue({ ...closure, title: "" });
    await closureService.create({} as never, "clerk");
    expect(m.blockSlots).toHaveBeenCalledWith("Date Blocked by Admin", "2026-12-25");
  });

  it("create does not insert or block when the user does not own the turf", async () => {
    m.assertTurfOwner.mockRejectedValue(new ForbiddenError("You do not own this turf"));
    await expect(closureService.create({ turf_id: TURF_ID } as never, "clerk")).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(m.closureRepo.create).not.toHaveBeenCalled();
    expect(m.blockSlots).not.toHaveBeenCalled();
  });

  it("create propagates a duplicate-date conflict and does not block slots", async () => {
    m.closureRepo.create.mockRejectedValue(new ConflictError("exists"));
    await expect(closureService.create({} as never, "clerk")).rejects.toBeInstanceOf(ConflictError);
    expect(m.blockSlots).not.toHaveBeenCalled();
  });

  it("getById returns the closure or 404", async () => {
    m.closureRepo.findById.mockResolvedValueOnce(closure);
    expect(await closureService.getById(1)).toBe(closure);
    m.closureRepo.findById.mockResolvedValueOnce(null);
    await expect(closureService.getById(1)).rejects.toThrow("Closure not found");
  });

  it("list builds pagination", async () => {
    m.closureRepo.findAll.mockResolvedValue({ closures: [closure], total: 11 });
    const res = await closureService.list({ page: 1, limit: 10 } as never);
    expect(res.pagination).toEqual({ page: 1, limit: 10, total: 11, total_pages: 2 });
  });

  describe("update / patch", () => {
    it.each(["update", "patch"] as const)(
      "%s unblocks the old date and blocks the new date when the date changes",
      async (method) => {
        m.closureRepo.findById.mockResolvedValue(closure);
        const moved = { ...closure, closure_date: "2026-12-26" };
        m.closureRepo.update.mockResolvedValue(moved);
        m.closureRepo.patch.mockResolvedValue(moved);

        await closureService[method](1, { closure_date: "2026-12-26" } as never, "clerk");
        expect(m.unblockSlots).toHaveBeenCalledWith("2026-12-25");
        expect(m.blockSlots).toHaveBeenCalledWith("Christmas", "2026-12-26");
      },
    );

    it.each(["update", "patch"] as const)(
      "%s only re-blocks when the date is unchanged",
      async (method) => {
        m.closureRepo.findById.mockResolvedValue(closure);
        m.closureRepo.update.mockResolvedValue({ ...closure, title: "Xmas" });
        m.closureRepo.patch.mockResolvedValue({ ...closure, title: "Xmas" });

        await closureService[method](1, { title: "Xmas" } as never, "clerk");
        expect(m.unblockSlots).not.toHaveBeenCalled();
        expect(m.blockSlots).toHaveBeenCalledWith("Xmas", "2026-12-25");
      },
    );

    it.each(["update", "patch"] as const)("%s throws 404 when the closure is missing", async (method) => {
      m.closureRepo.findById.mockResolvedValue(null);
      await expect(closureService[method](1, {} as never, "clerk")).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it.each(["update", "patch"] as const)("%s throws 403 for a non-owner", async (method) => {
      m.closureRepo.findById.mockResolvedValue(closure);
      m.assertTurfOwner.mockRejectedValue(new ForbiddenError());
      await expect(closureService[method](1, {} as never, "clerk")).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      expect(m.closureRepo.update).not.toHaveBeenCalled();
      expect(m.closureRepo.patch).not.toHaveBeenCalled();
    });

    it.each(["update", "patch"] as const)(
      "%s throws 404 when the row disappears before the write",
      async (method) => {
        m.closureRepo.findById.mockResolvedValue(closure);
        m.closureRepo.update.mockResolvedValue(null);
        m.closureRepo.patch.mockResolvedValue(null);
        await expect(closureService[method](1, {} as never, "clerk")).rejects.toThrow(
          "Closure not found",
        );
        expect(m.blockSlots).not.toHaveBeenCalled();
      },
    );
  });

  describe("remove", () => {
    it("deletes the closure and releases the date's slots", async () => {
      m.closureRepo.findById.mockResolvedValue(closure);
      m.closureRepo.delete.mockResolvedValue(true);
      await closureService.remove(1, "clerk");
      expect(m.unblockSlots).toHaveBeenCalledWith("2026-12-25");
    });

    it("throws 404 when missing", async () => {
      m.closureRepo.findById.mockResolvedValue(null);
      await expect(closureService.remove(1, "clerk")).rejects.toBeInstanceOf(NotFoundError);
    });

    it("throws 403 for a non-owner and keeps the closure", async () => {
      m.closureRepo.findById.mockResolvedValue(closure);
      m.assertTurfOwner.mockRejectedValue(new ForbiddenError());
      await expect(closureService.remove(1, "clerk")).rejects.toBeInstanceOf(ForbiddenError);
      expect(m.closureRepo.delete).not.toHaveBeenCalled();
      expect(m.unblockSlots).not.toHaveBeenCalled();
    });

    it("throws 404 and does not unblock when nothing was deleted", async () => {
      m.closureRepo.findById.mockResolvedValue(closure);
      m.closureRepo.delete.mockResolvedValue(false);
      await expect(closureService.remove(1, "clerk")).rejects.toBeInstanceOf(NotFoundError);
      expect(m.unblockSlots).not.toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
describe("blockedSlotService", () => {
  const slot = {
    blocked_slot_id: 1,
    turf_id: TURF_ID,
    blocked_date: "2026-12-01",
    start_time: "10:00",
    end_time: "12:00",
    reason: "Rain",
    is_blocked: true,
  };
  const createInput = {
    turf_id: TURF_ID,
    blocked_date: "2026-12-01",
    start_time: "10:00",
    end_time: "12:00",
    reason: "Rain",
    is_blocked: true,
  };

  describe("create", () => {
    it("saves created_by and blocks the matching slots", async () => {
      m.blockedRepo.existsOverlap.mockResolvedValue(false);
      m.blockedRepo.create.mockResolvedValue(slot);

      expect(await blockedSlotService.create(createInput, "clerk")).toBe(slot);
      expect(m.blockedRepo.create).toHaveBeenCalledWith(createInput, adminUser.user_id);
      expect(m.blockSlots).toHaveBeenCalledWith("Rain", "2026-12-01", "10:00", "12:00");
    });

    it("uses 'Blocked Slot' as the reason when none is set", async () => {
      m.blockedRepo.existsOverlap.mockResolvedValue(false);
      m.blockedRepo.create.mockResolvedValue({ ...slot, reason: null });
      await blockedSlotService.create({ ...createInput, reason: null }, "clerk");
      expect(m.blockSlots).toHaveBeenCalledWith("Blocked Slot", "2026-12-01", "10:00", "12:00");
    });

    it("throws 409 on an overlapping active slot and writes nothing", async () => {
      m.blockedRepo.existsOverlap.mockResolvedValue(true);
      await expect(blockedSlotService.create(createInput, "clerk")).rejects.toThrow(
        "This time range overlaps with another blocked slot on the same date",
      );
      expect(m.blockedRepo.create).not.toHaveBeenCalled();
      expect(m.blockSlots).not.toHaveBeenCalled();
    });

    it("skips the overlap check and the slot sync for an inactive slot", async () => {
      m.blockedRepo.create.mockResolvedValue({ ...slot, is_blocked: false });
      await blockedSlotService.create({ ...createInput, is_blocked: false }, "clerk");
      expect(m.blockedRepo.existsOverlap).not.toHaveBeenCalled();
      expect(m.blockSlots).not.toHaveBeenCalled();
    });

    it("throws 403 for a non-owner", async () => {
      m.assertTurfOwner.mockRejectedValue(new ForbiddenError());
      await expect(blockedSlotService.create(createInput, "clerk")).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      expect(m.blockedRepo.create).not.toHaveBeenCalled();
    });
  });

  it("getById returns the slot or 404", async () => {
    m.blockedRepo.findById.mockResolvedValueOnce(slot);
    expect(await blockedSlotService.getById(1)).toBe(slot);
    m.blockedRepo.findById.mockResolvedValueOnce(null);
    await expect(blockedSlotService.getById(1)).rejects.toThrow("Blocked slot not found");
  });

  it("list returns blocked_slots and pagination", async () => {
    m.blockedRepo.findAll.mockResolvedValue({ blockedSlots: [slot], total: 21 });
    const res = await blockedSlotService.list({ page: 3, limit: 10 } as never);
    expect(res.blocked_slots).toEqual([slot]);
    expect(res.pagination).toEqual({ page: 3, limit: 10, total: 21, total_pages: 3 });
  });

  describe("update (PUT)", () => {
    const body = {
      blocked_date: "2026-12-02",
      start_time: "14:00",
      end_time: "16:00",
      reason: "Event",
      is_blocked: true,
    };

    it("excludes itself from the overlap check, then resyncs old and new windows", async () => {
      m.blockedRepo.findById.mockResolvedValue(slot);
      m.blockedRepo.existsOverlap.mockResolvedValue(false);
      m.blockedRepo.update.mockResolvedValue({ ...slot, ...body });

      await blockedSlotService.update(1, body, "clerk");

      expect(m.blockedRepo.existsOverlap).toHaveBeenCalledWith({
        turfId: TURF_ID,
        blockedDate: "2026-12-02",
        startTime: "14:00",
        endTime: "16:00",
        excludeId: 1,
      });
      expect(m.unblockSlots).toHaveBeenCalledWith("2026-12-01", "10:00", "12:00");
      expect(m.blockSlots).toHaveBeenCalledWith("Event", "2026-12-02", "14:00", "16:00");
    });

    it("only unblocks when the slot is switched off", async () => {
      m.blockedRepo.findById.mockResolvedValue(slot);
      m.blockedRepo.update.mockResolvedValue({ ...slot, is_blocked: false });
      await blockedSlotService.update(1, { ...body, is_blocked: false }, "clerk");
      expect(m.unblockSlots).toHaveBeenCalled();
      expect(m.blockSlots).not.toHaveBeenCalled();
    });

    it("throws 409 on overlap", async () => {
      m.blockedRepo.findById.mockResolvedValue(slot);
      m.blockedRepo.existsOverlap.mockResolvedValue(true);
      await expect(blockedSlotService.update(1, body, "clerk")).rejects.toBeInstanceOf(
        ConflictError,
      );
      expect(m.blockedRepo.update).not.toHaveBeenCalled();
    });

    it("throws 404 when missing and 403 for a non-owner", async () => {
      m.blockedRepo.findById.mockResolvedValueOnce(null);
      await expect(blockedSlotService.update(1, body, "clerk")).rejects.toBeInstanceOf(NotFoundError);

      m.blockedRepo.findById.mockResolvedValueOnce(slot);
      m.assertTurfOwner.mockRejectedValueOnce(new ForbiddenError());
      await expect(blockedSlotService.update(1, body, "clerk")).rejects.toBeInstanceOf(
        ForbiddenError,
      );
    });

    it("throws 404 when the row disappears before the write", async () => {
      m.blockedRepo.findById.mockResolvedValue(slot);
      m.blockedRepo.existsOverlap.mockResolvedValue(false);
      m.blockedRepo.update.mockResolvedValue(null);
      await expect(blockedSlotService.update(1, body, "clerk")).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe("patch (PATCH)", () => {
    beforeEach(() => {
      m.blockedRepo.findById.mockResolvedValue(slot);
      m.blockedRepo.existsOverlap.mockResolvedValue(false);
    });

    it("rejects an end_time that is not after the saved start_time (400)", async () => {
      await expect(blockedSlotService.patch(1, { end_time: "09:00" }, "clerk")).rejects.toMatchObject({
        statusCode: 400,
        message: "end_time must be after start_time",
      });
      expect(m.blockedRepo.patch).not.toHaveBeenCalled();
    });

    it("rejects a start_time that is not before the saved end_time (400)", async () => {
      await expect(blockedSlotService.patch(1, { start_time: "12:00" }, "clerk")).rejects.toMatchObject(
        { statusCode: 400 },
      );
    });

    it("merges the sent fields with the saved ones for the overlap check", async () => {
      m.blockedRepo.patch.mockResolvedValue({ ...slot, end_time: "13:00" });
      await blockedSlotService.patch(1, { end_time: "13:00" }, "clerk");
      expect(m.blockedRepo.existsOverlap).toHaveBeenCalledWith({
        turfId: TURF_ID,
        blockedDate: "2026-12-01",
        startTime: "10:00",
        endTime: "13:00",
        excludeId: 1,
      });
    });

    it("throws 409 on overlap", async () => {
      m.blockedRepo.existsOverlap.mockResolvedValue(true);
      await expect(blockedSlotService.patch(1, { reason: "x" }, "clerk")).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it("resyncs after a successful patch", async () => {
      m.blockedRepo.patch.mockResolvedValue({ ...slot, reason: "New" });
      await blockedSlotService.patch(1, { reason: "New" }, "clerk");
      expect(m.unblockSlots).toHaveBeenCalledWith("2026-12-01", "10:00", "12:00");
      expect(m.blockSlots).toHaveBeenCalledWith("New", "2026-12-01", "10:00", "12:00");
    });

    it("skips the overlap check when patching to inactive", async () => {
      m.blockedRepo.patch.mockResolvedValue({ ...slot, is_blocked: false });
      await blockedSlotService.patch(1, { is_blocked: false }, "clerk");
      expect(m.blockedRepo.existsOverlap).not.toHaveBeenCalled();
      expect(m.blockSlots).not.toHaveBeenCalled();
    });

    it("throws 404 when the row disappears before the write", async () => {
      m.blockedRepo.patch.mockResolvedValue(null);
      await expect(blockedSlotService.patch(1, { reason: "x" }, "clerk")).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });

  describe("remove", () => {
    it("deletes the slot and releases its window", async () => {
      m.blockedRepo.findById.mockResolvedValue(slot);
      m.blockedRepo.delete.mockResolvedValue(true);
      await blockedSlotService.remove(1, "clerk");
      expect(m.unblockSlots).toHaveBeenCalledWith("2026-12-01", "10:00", "12:00");
    });

    it("throws 404 / 403 / 404-on-delete-miss", async () => {
      m.blockedRepo.findById.mockResolvedValueOnce(null);
      await expect(blockedSlotService.remove(1, "clerk")).rejects.toBeInstanceOf(NotFoundError);

      m.blockedRepo.findById.mockResolvedValueOnce(slot);
      m.assertTurfOwner.mockRejectedValueOnce(new ForbiddenError());
      await expect(blockedSlotService.remove(1, "clerk")).rejects.toBeInstanceOf(ForbiddenError);
      expect(m.blockedRepo.delete).not.toHaveBeenCalled();

      m.blockedRepo.findById.mockResolvedValueOnce(slot);
      m.blockedRepo.delete.mockResolvedValueOnce(false);
      await expect(blockedSlotService.remove(1, "clerk")).rejects.toBeInstanceOf(NotFoundError);
      expect(m.unblockSlots).not.toHaveBeenCalled();
    });
  });
});
