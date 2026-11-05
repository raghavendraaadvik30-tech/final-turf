import { AppError, NotFoundError } from "@/server/lib/errors";
import { assertTurfOwner } from "@/server/modules/turfs/turf.access";
import { operatingHourRepository } from "./operating-hour.repository";
import type {
  OperatingHour,
  PaginatedOperatingHours,
} from "./operating-hour.types";
import type {
  CreateOperatingHourInput,
  ListOperatingHoursQuery,
  PatchOperatingHourInput,
  UpdateOperatingHourInput,
} from "./operating-hour.schema";

// Service layer: business rules live here.

// Loads a row and makes sure its turf belongs to the logged-in admin.
async function getOwnedOperatingHour(
  id: number,
  clerkId: string,
): Promise<OperatingHour> {
  const hours = await operatingHourService.getById(id);
  await assertTurfOwner(hours.turf_id, clerkId);
  return hours;
}

export const operatingHourService = {
  // Admin must own the turf. Duplicate day for the same turf gives 409 from the DB.
  async create(
    input: CreateOperatingHourInput,
    clerkId: string,
  ): Promise<OperatingHour> {
    await assertTurfOwner(input.turf_id, clerkId);
    return operatingHourRepository.create(input);
  },

  // Repository returns null when not found; service converts it to a 404 error
  async getById(id: number): Promise<OperatingHour> {
    const hours = await operatingHourRepository.findById(id);
    if (!hours) throw new NotFoundError("Operating hours not found");
    return hours;
  },

  // Builds the pagination info that the frontend needs
  async list(query: ListOperatingHoursQuery): Promise<PaginatedOperatingHours> {
    const { operatingHours, total } = await operatingHourRepository.findAll(query);
    return {
      operating_hours: operatingHours,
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
    input: UpdateOperatingHourInput,
    clerkId: string,
  ): Promise<OperatingHour> {
    await getOwnedOperatingHour(id, clerkId); // 404 / 403 checks

    const hours = await operatingHourRepository.update(id, input);
    if (!hours) throw new NotFoundError("Operating hours not found");
    return hours;
  },

  // PATCH: change only the fields that were sent
  async patch(
    id: number,
    input: PatchOperatingHourInput,
    clerkId: string,
  ): Promise<OperatingHour> {
    const existing = await getOwnedOperatingHour(id, clerkId); // 404 / 403 checks

    // If only one time was sent, compare it with the saved time.
    // Zod cannot do this because it does not know the saved values.
    const openingTime = input.opening_time ?? existing.opening_time;
    const closingTime = input.closing_time ?? existing.closing_time;
    if (openingTime === closingTime) {
      throw new AppError("opening_time and closing_time cannot be the same", 400);
    }

    const hours = await operatingHourRepository.patch(id, input);
    if (!hours) throw new NotFoundError("Operating hours not found");
    return hours;
  },

  async remove(id: number, clerkId: string): Promise<void> {
    await getOwnedOperatingHour(id, clerkId); // 404 / 403 checks
    const deleted = await operatingHourRepository.delete(id);
    if (!deleted) throw new NotFoundError("Operating hours not found");
  },
};

