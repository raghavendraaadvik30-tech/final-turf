import { ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { sportService } from "@/server/modules/sports/sport.service";
import { turfRepository } from "@/server/modules/turfs/turf.repository";
import { userService } from "@/server/modules/users/user.service";
import { courtRepository } from "./court.repository";
import type { Court, PaginatedCourts } from "./court.types";
import type {
  CreateCourtInput,
  ListCourtsQuery,
  PatchCourtInput,
  UpdateCourtInput,
} from "./court.schema";

// Service layer: business rules live here.

// Makes sure the turf exists and belongs to the logged-in admin.
// Throws 404 if the admin or turf is missing, 403 if the turf is someone else's.
async function assertTurfOwner(turfId: string, clerkId: string): Promise<void> {
  const owner = await userService.getByClerkId(clerkId);
  const turf = await turfRepository.findById(turfId);

  if (!turf) throw new NotFoundError("Turf not found");
  if (turf.user_id !== owner.user_id) {
    throw new ForbiddenError("You do not own this turf");
  }
}

// Throws 404 if the sport does not exist (clearer than a raw foreign key error)
async function assertSportExists(sportId: number): Promise<void> {
  await sportService.getById(sportId);
}

// Loads a court and makes sure its turf belongs to the logged-in admin.
async function getOwnedCourt(id: number, clerkId: string): Promise<Court> {
  const court = await courtService.getById(id);
  await assertTurfOwner(court.turf_id, clerkId);
  return court;
}

export const courtService = {
  // Admin must own the turf, and the sport must exist.
  async create(input: CreateCourtInput, clerkId: string): Promise<Court> {
    await assertTurfOwner(input.turf_id, clerkId);
    await assertSportExists(input.sport_id);
    return courtRepository.create(input);
  },

  // Repository returns null when not found; service converts it to a 404 error
  async getById(id: number): Promise<Court> {
    const court = await courtRepository.findById(id);
    if (!court) throw new NotFoundError("Court not found");
    return court;
  },

  // Builds the pagination info that the frontend needs
  async list(query: ListCourtsQuery): Promise<PaginatedCourts> {
    const { courts, total } = await courtRepository.findAll(query);
    return {
      courts,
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
    input: UpdateCourtInput,
    clerkId: string,
  ): Promise<Court> {
    await getOwnedCourt(id, clerkId); // 404 / 403 checks
    await assertSportExists(input.sport_id);

    const court = await courtRepository.update(id, input);
    if (!court) throw new NotFoundError("Court not found");
    return court;
  },

  // PATCH: change only the fields that were sent
  async patch(
    id: number,
    input: PatchCourtInput,
    clerkId: string,
  ): Promise<Court> {
    await getOwnedCourt(id, clerkId); // 404 / 403 checks

    // Check the sport only when the client is actually changing it
    if (input.sport_id !== undefined) {
      await assertSportExists(input.sport_id);
    }

    const court = await courtRepository.patch(id, input);
    if (!court) throw new NotFoundError("Court not found");
    return court;
  },

  async remove(id: number, clerkId: string): Promise<void> {
    await getOwnedCourt(id, clerkId); // 404 / 403 checks
    const deleted = await courtRepository.delete(id);
    if (!deleted) throw new NotFoundError("Court not found");
  },
};

