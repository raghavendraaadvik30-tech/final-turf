import { ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { userService } from "@/server/modules/users/user.service";
import { bookingRepository } from "./booking.repository";
import type { Booking, PaginatedBookings } from "./booking.types";
import type { CreateBookingInput, ListBookingsQuery } from "./booking.schema";

export const bookingService = {
  async create(input: CreateBookingInput, clerkId?: string): Promise<Booking> {
    let userId: number | null = null;
    if (clerkId) {
      try {
        const user = await userService.getByClerkId(clerkId);
        userId = user.user_id;
      } catch {
        try {
          const user = await userService.create({ clerk_id: clerkId });
          userId = user.user_id;
        } catch {
          // ignore
        }
      }
    }

    return bookingRepository.createWithTransaction(input, userId);
  },

  async getById(id: number, clerkId?: string, isAdmin = false): Promise<Booking> {
    const booking = await bookingRepository.findById(id);
    if (!booking) throw new NotFoundError("Booking not found");

    if (!isAdmin) {
      if (!clerkId || booking.user_id === null) {
        throw new ForbiddenError(
          "You do not have permission to view this booking",
        );
      }
      try {
        const user = await userService.getByClerkId(clerkId);
        if (booking.user_id !== user.user_id) {
          throw new ForbiddenError(
            "You do not have permission to view this booking",
          );
        }
      } catch (err) {
        if (err instanceof ForbiddenError) throw err;
        throw new ForbiddenError(
          "You do not have permission to view this booking",
        );
      }
    }

    return booking;
  },

  async list(
    query: ListBookingsQuery,
    clerkId?: string,
    isAdmin = false,
  ): Promise<PaginatedBookings> {
    let filterUserId: number | undefined;

    if (!isAdmin && clerkId) {
      try {
        const user = await userService.getByClerkId(clerkId);
        filterUserId = user.user_id;
      } catch {
        return {
          bookings: [],
          pagination: { page: 1, limit: query.limit, total: 0, total_pages: 0 },
        };
      }
    }

    const { bookings, total } = await bookingRepository.findAll(
      query,
      filterUserId,
    );
    const stats = isAdmin ? await bookingRepository.getAdminStats() : undefined;

    return {
      bookings,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
      stats,
    };
  },

  async cancel(
    id: number,
    cancelReason: string,
    clerkId?: string,
    isAdmin = false,
  ): Promise<Booking> {
    if (!isAdmin && clerkId) {
      await this.getById(id, clerkId, false);
    }
    return bookingRepository.cancelBooking(id, cancelReason);
  },

  async accept(id: number): Promise<Booking> {
    return bookingRepository.acceptBooking(id);
  },

  async reject(id: number, reason: string): Promise<Booking> {
    return bookingRepository.rejectBooking(id, reason);
  },

  async collectPayment(id: number, amountReceived?: number): Promise<Booking> {
    return bookingRepository.collectPayment(id, amountReceived);
  },

  async verifyPayment(id: number): Promise<Booking> {
    return bookingRepository.acceptBooking(id);
  },

  async rejectPayment(id: number, reason: string): Promise<Booking> {
    return bookingRepository.rejectBooking(id, reason);
  },

  async updateStatus(
    id: number,
    status: "Confirmed" | "Pending" | "Cancelled" | "Completed",
  ): Promise<Booking> {
    return bookingRepository.updateBookingStatus(id, status);
  },

  async deleteMany(
    bookingIds: number[],
  ): Promise<{ deleted_count: number; deleted_ids: number[] }> {
    return bookingRepository.deleteMany(bookingIds);
  },
};
