import { ConflictError, NotFoundError } from "@/server/lib/errors";
import { sportService } from "@/server/modules/sports/sport.service";
import { turfSportRepository } from "./turf-sport.repository";
import type { PaginatedTurfSports, TurfSport } from "./turf-sport.types";
import type {
  CreateTurfSportInput,
  ListTurfSportsQuery,
  PatchTurfSportInput,
  UpdateTurfSportInput,
} from "./turf-sport.schema";

// Throws 404 if the sport does not exist
async function assertSportExists(sportId: number): Promise<void> {
  await sportService.getById(sportId);
}

// A sport that still has courts cannot be removed/changed
async function assertNoCourts(turfSport: TurfSport): Promise<void> {
  const hasCourts = await turfSportRepository.hasCourts(
    undefined,
    turfSport.sport_id,
  );
  if (hasCourts) {
    throw new ConflictError(
      "This sport still has courts configured. Delete those courts first, or set is_available to false instead",
    );
  }
}

export const turfSportService = {
  async create(input: CreateTurfSportInput): Promise<TurfSport> {
    await assertSportExists(input.sport_id);
    return turfSportRepository.create(input);
  },

  async getById(id: number): Promise<TurfSport> {
    const turfSport = await turfSportRepository.findById(id);
    if (!turfSport) throw new NotFoundError("Turf sport not found");
    return turfSport;
  },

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

  async update(
    id: number,
    input: UpdateTurfSportInput,
  ): Promise<TurfSport> {
    const existing = await turfSportService.getById(id);

    if (input.sport_id !== existing.sport_id) {
      await assertSportExists(input.sport_id);
      await assertNoCourts(existing);
    }

    const turfSport = await turfSportRepository.update(id, input);
    if (!turfSport) throw new NotFoundError("Turf sport not found");
    return turfSport;
  },

  async patch(
    id: number,
    input: PatchTurfSportInput,
  ): Promise<TurfSport> {
    const existing = await turfSportService.getById(id);

    if (input.sport_id !== undefined && input.sport_id !== existing.sport_id) {
      await assertSportExists(input.sport_id);
      await assertNoCourts(existing);
    }

    const turfSport = await turfSportRepository.patch(id, input);
    if (!turfSport) throw new NotFoundError("Turf sport not found");
    return turfSport;
  },

  async remove(id: number): Promise<void> {
    const existing = await turfSportService.getById(id);
    await assertNoCourts(existing);

    const deleted = await turfSportRepository.delete(id);
    if (!deleted) throw new NotFoundError("Turf sport not found");
  },
};
