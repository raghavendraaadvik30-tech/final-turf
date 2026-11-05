import { NotFoundError } from "@/server/lib/errors";
import { sportRepository } from "./sport.repository";
import type { PaginatedSports, Sport } from "./sport.types";
import type {
  CreateSportInput,
  ListSportsQuery,
  PatchSportInput,
  UpdateSportInput,
} from "./sport.schema";

// Service layer: business rules live here.
// It calls the repository and decides what error to throw.
export const sportService = {
  async create(input: CreateSportInput): Promise<Sport> {
    return sportRepository.create(input);
  },

  // Repository returns null when not found; service converts it to a 404 error
  async getById(id: number): Promise<Sport> {
    const sport = await sportRepository.findById(id);
    if (!sport) throw new NotFoundError("Sport not found");
    return sport;
  },

  // Builds the pagination info that the frontend needs for page buttons
  async list(query: ListSportsQuery): Promise<PaginatedSports> {
    const { sports, total } = await sportRepository.findAll(query);
    return {
      sports,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        total_pages: Math.ceil(total / query.limit),
      },
    };
  },

  // PUT: replace the whole record
  async update(id: number, input: UpdateSportInput): Promise<Sport> {
    const sport = await sportRepository.update(id, input);
    if (!sport) throw new NotFoundError("Sport not found");
    return sport;
  },

  // PATCH: change only the fields that were sent
  async patch(id: number, input: PatchSportInput): Promise<Sport> {
    const sport = await sportRepository.patch(id, input);
    if (!sport) throw new NotFoundError("Sport not found");
    return sport;
  },

  async remove(id: number): Promise<void> {
    const deleted = await sportRepository.delete(id);
    if (!deleted) throw new NotFoundError("Sport not found");
  },
};

