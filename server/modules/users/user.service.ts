import { ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { clerkClient } from "@clerk/nextjs/server";
import { userRepository } from "./user.repository";
import type { PaginatedUsers, User } from "./user.types";
import type {
  CreateUserInput,
  ListUsersQuery,
  UpdateUserInput,
} from "./user.schema";

// Service layer: business rules live here.
// It calls the repository and decides what error to throw.
export const userService = {
  async create(input: CreateUserInput): Promise<User> {
    return userRepository.create(input.clerk_id);
  },

  // Repository returns null when not found; service converts it to a 404 error
  async getById(id: number): Promise<User> {
    const user = await userRepository.findById(id);
    if (!user) throw new NotFoundError("User not found");
    return user;
  },

  async getByClerkId(clerkId: string): Promise<User> {
    let user = await userRepository.findByClerkId(clerkId);
    if (
      !user &&
      process.env.NODE_ENV === "development" &&
      (clerkId === "user_dev_admin" || clerkId === "user_test_001")
    ) {
      user = await userRepository.create(clerkId);
    }
    if (!user) throw new NotFoundError("User not found");
    return user;
  },

  // Builds the pagination info that the frontend needs for page buttons
  async list(query: ListUsersQuery): Promise<PaginatedUsers> {
    const { users, total } = await userRepository.findAll(query);
    return {
      users,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },

  async update(id: number, input: UpdateUserInput): Promise<User> {
    const user = await userRepository.update(id, input.clerk_id);
    if (!user) throw new NotFoundError("User not found");
    return user;
  },

  async remove(id: number): Promise<void> {
    const deleted = await userRepository.delete(id);
    if (!deleted) throw new NotFoundError("User not found");
  },

  async deleteMe(clerkId: string): Promise<User> {
    const user = await userRepository.findByClerkId(clerkId);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    const ownsTurf = await userRepository.checkUserOwnsTurf(clerkId);
    if (ownsTurf) {
      throw new ForbiddenError(
        "Turf owners cannot delete their account from the customer profile. Please transfer or remove turf ownership first.",
      );
    }

    // Delete user from Clerk Backend SDK
    try {
      const client = await clerkClient();
      await client.users.deleteUser(clerkId);
    } catch (err) {
      console.error("[Clerk Delete User Error]", err);
    }

    // Delete user from Postgres (bookings.user_id SET NULL automatically)
    const deleted = await userRepository.deleteByClerkId(clerkId);
    if (!deleted) {
      throw new NotFoundError("User record could not be deleted");
    }

    return deleted;
  },
};