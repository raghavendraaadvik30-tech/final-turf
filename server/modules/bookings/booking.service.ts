import { NotFoundError } from "@/server/lib/errors";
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

  async getById(id: number): Promise<Booking> {
    const booking = await bookingRepository.findById(id);
    if (!booking) throw new NotFoundError("Booking not found");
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

    const { bookings, total } = await bookingRepository.findAll(query, filterUserId);
    return {
      bookings,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },
};

