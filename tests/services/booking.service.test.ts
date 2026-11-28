import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  repo: {
    createWithTransaction: vi.fn(),
    findById: vi.fn(),
    findAll: vi.fn(),
    getAdminStats: vi.fn(),
    cancelBooking: vi.fn(),
    acceptBooking: vi.fn(),
    rejectBooking: vi.fn(),
    collectPayment: vi.fn(),
    updateBookingStatus: vi.fn(),
    deleteMany: vi.fn(),
  },
  user: { getByClerkId: vi.fn(), create: vi.fn() },
}));

vi.mock("@/server/modules/bookings/booking.repository", () => ({ bookingRepository: m.repo }));
vi.mock("@/server/modules/users/user.service", () => ({ userService: m.user }));

import { ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { bookingService } from "@/server/modules/bookings/booking.service";
import { customerUser, makeBooking } from "../helpers/fixtures";

const input = {
  slot_id: 500,
  user_name: "Ravi",
  phone_number: "9876543210",
  payment_type: "full" as const,
  utr_number: "123456789012",
};
const query = {
  page: 1,
  limit: 20,
  sort_by: "booking_date" as const,
  order: "desc" as const,
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("bookingService.create", () => {
  it("links the booking to the existing user", async () => {
    m.user.getByClerkId.mockResolvedValue(customerUser);
    m.repo.createWithTransaction.mockResolvedValue(makeBooking());
    await bookingService.create(input, "clerk_1");
    expect(m.repo.createWithTransaction).toHaveBeenCalledWith(input, customerUser.user_id);
  });

  it("creates the user row when it does not exist yet", async () => {
    m.user.getByClerkId.mockRejectedValue(new NotFoundError("User not found"));
    m.user.create.mockResolvedValue(customerUser);
    m.repo.createWithTransaction.mockResolvedValue(makeBooking());
    await bookingService.create(input, "clerk_1");
    expect(m.user.create).toHaveBeenCalledWith({ clerk_id: "clerk_1" });
    expect(m.repo.createWithTransaction).toHaveBeenCalledWith(input, customerUser.user_id);
  });

  it("still books (as a guest) when the user cannot be created", async () => {
    m.user.getByClerkId.mockRejectedValue(new Error("db"));
    m.user.create.mockRejectedValue(new Error("db"));
    m.repo.createWithTransaction.mockResolvedValue(makeBooking());
    await bookingService.create(input, "clerk_1");
    expect(m.repo.createWithTransaction).toHaveBeenCalledWith(input, null);
  });

  it("books as a guest when no clerk id is given", async () => {
    m.repo.createWithTransaction.mockResolvedValue(makeBooking());
    await bookingService.create(input);
    expect(m.user.getByClerkId).not.toHaveBeenCalled();
    expect(m.repo.createWithTransaction).toHaveBeenCalledWith(input, null);
  });

  it("propagates repository errors (e.g. slot already booked)", async () => {
    m.repo.createWithTransaction.mockRejectedValue(new Error("conflict"));
    await expect(bookingService.create(input)).rejects.toThrow("conflict");
  });
});

describe("bookingService.getById", () => {
  it("throws 404 when the booking does not exist", async () => {
    m.repo.findById.mockResolvedValue(null);
    await expect(bookingService.getById(1, "c", false)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("lets an admin view any booking without a user lookup", async () => {
    const booking = makeBooking({ user_id: 999 });
    m.repo.findById.mockResolvedValue(booking);
    expect(await bookingService.getById(1, "admin", true)).toBe(booking);
    expect(m.user.getByClerkId).not.toHaveBeenCalled();
  });

  it("lets the owner view their booking", async () => {
    const booking = makeBooking({ user_id: customerUser.user_id });
    m.repo.findById.mockResolvedValue(booking);
    m.user.getByClerkId.mockResolvedValue(customerUser);
    expect(await bookingService.getById(1, "c", false)).toBe(booking);
  });

  it("throws 403 for someone else's booking", async () => {
    m.repo.findById.mockResolvedValue(makeBooking({ user_id: 999 }));
    m.user.getByClerkId.mockResolvedValue(customerUser);
    await expect(bookingService.getById(1, "c", false)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("throws 403 when no clerk id is given", async () => {
    m.repo.findById.mockResolvedValue(makeBooking());
    await expect(bookingService.getById(1, undefined, false)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("throws 403 for a guest booking (user_id null)", async () => {
    m.repo.findById.mockResolvedValue(makeBooking({ user_id: null }));
    await expect(bookingService.getById(1, "c", false)).rejects.toBeInstanceOf(ForbiddenError);
    expect(m.user.getByClerkId).not.toHaveBeenCalled();
  });

  it("throws 403 (not 404) when the viewer has no user row", async () => {
    m.repo.findById.mockResolvedValue(makeBooking());
    m.user.getByClerkId.mockRejectedValue(new NotFoundError("User not found"));
    await expect(bookingService.getById(1, "c", false)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("bookingService.list", () => {
  const found = { bookings: [makeBooking()], total: 45 };

  it("admin sees everything with stats and no user filter", async () => {
    const stats = { total_bookings: 45 };
    m.repo.findAll.mockResolvedValue(found);
    m.repo.getAdminStats.mockResolvedValue(stats);

    const res = await bookingService.list(query, "admin", true);
    expect(m.repo.findAll).toHaveBeenCalledWith(query, undefined);
    expect(res.stats).toBe(stats);
    expect(res.pagination).toEqual({ page: 1, limit: 20, total: 45, total_pages: 3 });
  });

  it("customer is filtered by their user id and gets no stats", async () => {
    m.user.getByClerkId.mockResolvedValue(customerUser);
    m.repo.findAll.mockResolvedValue(found);

    const res = await bookingService.list(query, "c", false);
    expect(m.repo.findAll).toHaveBeenCalledWith(query, customerUser.user_id);
    expect(res.stats).toBeUndefined();
    expect(m.repo.getAdminStats).not.toHaveBeenCalled();
  });

  it("customer without a user row gets an empty list and the DB is not queried", async () => {
    m.user.getByClerkId.mockRejectedValue(new NotFoundError("User not found"));
    const res = await bookingService.list(query, "c", false);
    expect(res.bookings).toEqual([]);
    expect(res.pagination).toEqual({ page: 1, limit: 20, total: 0, total_pages: 0 });
    expect(m.repo.findAll).not.toHaveBeenCalled();
  });
});

describe("bookingService.cancel", () => {
  it("checks ownership for customers before cancelling", async () => {
    m.repo.findById.mockResolvedValue(makeBooking({ user_id: customerUser.user_id }));
    m.user.getByClerkId.mockResolvedValue(customerUser);
    m.repo.cancelBooking.mockResolvedValue(makeBooking({ booking_status: "Cancelled" }));

    await bookingService.cancel(1, "Plans changed", "c", false);
    expect(m.repo.cancelBooking).toHaveBeenCalledWith(1, "Plans changed");
  });

  it("blocks a customer from cancelling someone else's booking", async () => {
    m.repo.findById.mockResolvedValue(makeBooking({ user_id: 999 }));
    m.user.getByClerkId.mockResolvedValue(customerUser);
    await expect(bookingService.cancel(1, "x y z", "c", false)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(m.repo.cancelBooking).not.toHaveBeenCalled();
  });

  it("lets an admin cancel without an ownership check", async () => {
    m.repo.cancelBooking.mockResolvedValue(makeBooking({ booking_status: "Cancelled" }));
    await bookingService.cancel(1, "Maintenance", "admin", true);
    expect(m.repo.findById).not.toHaveBeenCalled();
    expect(m.repo.cancelBooking).toHaveBeenCalledWith(1, "Maintenance");
  });
});

describe("bookingService admin actions", () => {
  it("accept and verifyPayment both call acceptBooking", async () => {
    m.repo.acceptBooking.mockResolvedValue(makeBooking());
    await bookingService.accept(1);
    await bookingService.verifyPayment(1);
    expect(m.repo.acceptBooking).toHaveBeenCalledTimes(2);
    expect(m.repo.acceptBooking).toHaveBeenCalledWith(1);
  });

  it("reject and rejectPayment both call rejectBooking with the reason", async () => {
    m.repo.rejectBooking.mockResolvedValue(makeBooking());
    await bookingService.reject(1, "Bad UTR");
    await bookingService.rejectPayment(2, "No money");
    expect(m.repo.rejectBooking).toHaveBeenNthCalledWith(1, 1, "Bad UTR");
    expect(m.repo.rejectBooking).toHaveBeenNthCalledWith(2, 2, "No money");
  });

  it("collectPayment passes the amount, or undefined", async () => {
    m.repo.collectPayment.mockResolvedValue(makeBooking());
    await bookingService.collectPayment(1, 300);
    await bookingService.collectPayment(1);
    expect(m.repo.collectPayment).toHaveBeenNthCalledWith(1, 1, 300);
    expect(m.repo.collectPayment).toHaveBeenNthCalledWith(2, 1, undefined);
  });

  it("updateStatus delegates", async () => {
    m.repo.updateBookingStatus.mockResolvedValue(makeBooking());
    await bookingService.updateStatus(1, "Completed");
    expect(m.repo.updateBookingStatus).toHaveBeenCalledWith(1, "Completed");
  });

  it("deleteMany delegates and returns the result", async () => {
    const result = { deleted_count: 2, deleted_ids: [1, 2] };
    m.repo.deleteMany.mockResolvedValue(result);
    expect(await bookingService.deleteMany([1, 2])).toBe(result);
  });
});
