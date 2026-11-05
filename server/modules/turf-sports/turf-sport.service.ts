import { ConflictError, NotFoundError } from "@/server/lib/errors";
import { sportService } from "@/server/modules/sports/sport.service";
import { assertTurfOwner } from "@/server/modules/turfs/turf.access";
import { turfSportRepository } from "./turf-sport.repository";
import type { PaginatedTurfSports, TurfSport } from "./turf-sport.types";
import type {
  CreateTurfSportInput,
  ListTurfSportsQuery,
  PatchTurfSportInput,
  UpdateTurfSportInput,
} from "./turf-sport.schema";

// Service layer: business rules live here.

// Loads a row and makes sure its turf belongs to the logged-in admin.
async function getOwnedTurfSport(
  id: number,
  clerkId: string,
): Promise<TurfSport> {
  const turfSport = await turfSportService.getById(id);
  await assertTurfOwner(turfSport.turf_id, clerkId);
  return turfSport;
}

// Throws 404 if the sport does not exist (clearer than a raw foreign key error)
async function assertSportExists(sportId: number): Promise<void> {
  await sportService.getById(sportId);
}

// A turf that still has courts for this sport cannot lose the sport link,
// because the courts would become invisible to customers (and bookings would break).
async function assertNoCourts(turfSport: TurfSport): Promise<void> {
  const hasCourts = await turfSportRepository.hasCourts(
    turfSport.turf_id,
    turfSport.sport_id,
  );
  if (hasCourts) {
    throw new ConflictError(
      "This turf still has courts for this sport. Delete those courts first, or set is_available to false instead",
    );
  }
}

export const turfSportService = {
  // Admin must own the turf, and the sport must exist.
  async create(
    input: CreateTurfSportInput,
    clerkId: string,
  ): Promise<TurfSport> {
    await assertTurfOwner(input.turf_id, clerkId);
    await assertSportExists(input.sport_id);
    return turfSportRepository.create(input);
  },

  // Repository returns null when not found; service converts it to a 404 error
  async getById(id: number): Promise<TurfSport> {
    const turfSport = await turfSportRepository.findById(id);
    if (!turfSport) throw new NotFoundError("Turf sport not found");
    return turfSport;
  },

  // Builds the pagination info that the frontend needs
  async list(query: ListTurfSportsQuery): Promise<PaginatedTurfSports> {
    const { turfSports, total } = await turfSportRepository.findAll(query);
    return {
      turf_sports: turfSports,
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
    input: UpdateTurfSportInput,
    clerkId: string,
  ): Promise<TurfSport> {
    const existing = await getOwnedTurfSport(id, clerkId); // 404 / 403 checks

    // Changing the sport is only allowed when no courts depend on the old sport
    if (input.sport_id !== existing.sport_id) {
      await assertSportExists(input.sport_id);
      await assertNoCourts(existing);
    }

    const turfSport = await turfSportRepository.update(id, input);
    if (!turfSport) throw new NotFoundError("Turf sport not found");
    return turfSport;
  },

  // PATCH: change only the fields that were sent
  async patch(
    id: number,
    input: PatchTurfSportInput,
    clerkId: string,
  ): Promise<TurfSport> {
    const existing = await getOwnedTurfSport(id, clerkId); // 404 / 403 checks

    // Same rule as PUT, but only when sport_id is sent and really changes
    if (input.sport_id !== undefined && input.sport_id !== existing.sport_id) {
      await assertSportExists(input.sport_id);
      await assertNoCourts(existing);
    }

    const turfSport = await turfSportRepository.patch(id, input);
    if (!turfSport) throw new NotFoundError("Turf sport not found");
    return turfSport;
  },

  async remove(id: number, clerkId: string): Promise<void> {
    const existing = await getOwnedTurfSport(id, clerkId); // 404 / 403 checks
    await assertNoCourts(existing);

    const deleted = await turfSportRepository.delete(id);
    if (!deleted) throw new NotFoundError("Turf sport not found");
  },
};

