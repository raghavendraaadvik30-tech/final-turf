import { NotFoundError } from "@/server/lib/errors";
import { sportService } from "@/server/modules/sports/sport.service";
import { courtRepository } from "./court.repository";
import type { Court, PaginatedCourts } from "./court.types";
import type {
  CreateCourtInput,
  ListCourtsQuery,
  PatchCourtInput,
  UpdateCourtInput,
} from "./court.schema";

// Throws 404 if the sport does not exist (clearer than a raw foreign key error)
async function assertSportExists(sportId: number): Promise<void> {
  await sportService.getById(sportId);
}

export const courtService = {
  // Admin can create a court for a sport
  async create(input: CreateCourtInput): Promise<Court> {
    await assertSportExists(input.sport_id);
    return courtRepository.create(input);
  },

  async getById(id: number): Promise<Court> {
    const court = await courtRepository.findById(id);
    if (!court) throw new NotFoundError("Court not found");
    return court;
  },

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

  async update(id: number, input: UpdateCourtInput): Promise<Court> {
    await assertSportExists(input.sport_id);
    const court = await courtRepository.update(id, input);
    if (!court) throw new NotFoundError("Court not found");
    return court;
  },

  async patch(id: number, input: PatchCourtInput): Promise<Court> {
    if (input.sport_id !== undefined) {
      await assertSportExists(input.sport_id);
    }
    const court = await courtRepository.patch(id, input);
    if (!court) throw new NotFoundError("Court not found");
    return court;
  },

  async remove(id: number): Promise<void> {
    const deleted = await courtRepository.delete(id);
    if (!deleted) throw new NotFoundError("Court not found");
  },
};
