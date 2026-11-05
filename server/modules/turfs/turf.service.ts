import { ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { userService } from "@/server/modules/users/user.service";
import { turfRepository } from "./turf.repository";
import type { PaginatedTurfs, Turf } from "./turf.types";
import type {
  CreateTurfInput,
  ListTurfsQuery,
  PatchTurfInput,
  UpdateTurfInput,
} from "./turf.schema";

// Service layer: business rules live here.

// Loads a turf and makes sure the logged-in admin is its owner.
// Throws 404 if the turf is missing, 403 if it belongs to someone else.
async function getOwnedTurf(id: string, clerkId: string): Promise<Turf> {
  const owner = await userService.getByClerkId(clerkId);
  const turf = await turfRepository.findById(id);

  if (!turf) throw new NotFoundError("Turf not found");
  if (turf.user_id !== owner.user_id) {
    throw new ForbiddenError("You do not own this turf");
  }
  return turf;
}

export const turfService = {
  // The owner is the logged-in admin. We never accept user_id from the body,
  // so nobody can create a turf on behalf of another user.
  async create(input: CreateTurfInput, clerkId: string): Promise<Turf> {
    // Throws 404 "User not found" if this admin has no row in the users table
    const owner = await userService.getByClerkId(clerkId);
    return turfRepository.create(owner.user_id, input);
  },

  async getById(id: string): Promise<Turf> {
    const turf = await turfRepository.findById(id);
    if (!turf) throw new NotFoundError("Turf not found");
    return turf;
  },

  // Builds the pagination info that the frontend needs
  async list(query: ListTurfsQuery): Promise<PaginatedTurfs> {
    const { turfs, total } = await turfRepository.findAll(query);
    return {
      turfs,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },

  async update(
    id: string,
    input: UpdateTurfInput,
    clerkId: string,
  ): Promise<Turf> {
    await getOwnedTurf(id, clerkId); // owner check
    const turf = await turfRepository.update(id, input);
    if (!turf) throw new NotFoundError("Turf not found");
    return turf;
  },

  async patch(
    id: string,
    input: PatchTurfInput,
    clerkId: string,
  ): Promise<Turf> {
    await getOwnedTurf(id, clerkId); // owner check
    const turf = await turfRepository.patch(id, input);
    if (!turf) throw new NotFoundError("Turf not found");
    return turf;
  },

  async remove(id: string, clerkId: string): Promise<void> {
    await getOwnedTurf(id, clerkId); // owner check
    const deleted = await turfRepository.delete(id);
    if (!deleted) throw new NotFoundError("Turf not found");
  },
};

