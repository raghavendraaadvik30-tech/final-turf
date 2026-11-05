import { NotFoundError } from "@/server/lib/errors";
import { assertTurfOwner } from "@/server/modules/turfs/turf.access";
import { closureRepository } from "./closure.repository";
import type { Closure, PaginatedClosures } from "./closure.types";
import type {
  CreateClosureInput,
  ListClosuresQuery,
  PatchClosureInput,
  UpdateClosureInput,
} from "./closure.schema";

// Service layer: business rules live here.

// Loads a closure and makes sure its turf belongs to the logged-in admin.
async function getOwnedClosure(id: number, clerkId: string): Promise<Closure> {
  const closure = await closureService.getById(id);
  await assertTurfOwner(closure.turf_id, clerkId);
  return closure;
}

export const closureService = {
  // Admin must own the turf. The owner's user_id is saved in created_by.
  // A second closure on the same date gives 409 from the DB.
  async create(input: CreateClosureInput, clerkId: string): Promise<Closure> {
    const owner = await assertTurfOwner(input.turf_id, clerkId);
    return closureRepository.create(input, owner.user_id);
  },

  // Repository returns null when not found; service converts it to a 404 error
  async getById(id: number): Promise<Closure> {
    const closure = await closureRepository.findById(id);
    if (!closure) throw new NotFoundError("Closure not found");
    return closure;
  },

  // Builds the pagination info that the frontend needs
  async list(query: ListClosuresQuery): Promise<PaginatedClosures> {
    const { closures, total } = await closureRepository.findAll(query);
    return {
      closures,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },

  // PUT: replace the editable fields
  async update(
    id: number,
    input: UpdateClosureInput,
    clerkId: string,
  ): Promise<Closure> {
    await getOwnedClosure(id, clerkId); // 404 / 403 checks

    const closure = await closureRepository.update(id, input);
    if (!closure) throw new NotFoundError("Closure not found");
    return closure;
  },

  // PATCH: change only the fields that were sent
  async patch(
    id: number,
    input: PatchClosureInput,
    clerkId: string,
  ): Promise<Closure> {
    await getOwnedClosure(id, clerkId); // 404 / 403 checks

    const closure = await closureRepository.patch(id, input);
    if (!closure) throw new NotFoundError("Closure not found");
    return closure;
  },

  async remove(id: number, clerkId: string): Promise<void> {
    await getOwnedClosure(id, clerkId); // 404 / 403 checks
    const deleted = await closureRepository.delete(id);
    if (!deleted) throw new NotFoundError("Closure not found");
  },
};

