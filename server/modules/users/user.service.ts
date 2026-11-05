import { NotFoundError } from "@/server/lib/errors";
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
};