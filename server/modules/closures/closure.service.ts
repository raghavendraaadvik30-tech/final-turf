import { NotFoundError } from "@/server/lib/errors";
import { assertTurfOwner } from "@/server/modules/turfs/turf.access";
import { pool } from "@/server/db/pool";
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
    const closure = await closureRepository.create(input, owner.user_id);

    // Sync: Mark all unbooked slots on this date as unavailable / blocked
    await pool.query(
      `UPDATE court_time_slots
       SET is_available = FALSE,
           blocked_reason = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE slot_date = $2::DATE
         AND NOT EXISTS (
           SELECT 1 FROM bookings b
           WHERE b.slot_id = court_time_slots.slot_id
             AND b.booking_status <> 'Cancelled'
         )`,
      [input.title || "Date Blocked by Admin", input.closure_date],
    ).catch(() => {});

    return closure;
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
    const closure = await closureService.getById(id);
    await assertTurfOwner(closure.turf_id, clerkId);
    const deleted = await closureRepository.delete(id);
    if (!deleted) throw new NotFoundError("Closure not found");

    // Sync: Restore unbooked slots on this date back to available unless covered by an active blocked slot
    await pool.query(
      `UPDATE court_time_slots
       SET is_available = TRUE,
           blocked_reason = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE slot_date = $1::DATE
         AND NOT EXISTS (
           SELECT 1 FROM bookings b
           WHERE b.slot_id = court_time_slots.slot_id
             AND b.booking_status <> 'Cancelled'
         )
         AND NOT EXISTS (
           SELECT 1 FROM turf_blocked_slots tbs
           WHERE tbs.blocked_date = court_time_slots.slot_date
             AND tbs.is_blocked = TRUE
             AND court_time_slots.start_time >= tbs.start_time
             AND court_time_slots.start_time < tbs.end_time
         )`,
      [closure.closure_date],
    ).catch(() => {});
  },
};

