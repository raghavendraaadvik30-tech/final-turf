import {
  AppError,
  ConflictError,
  NotFoundError,
} from "@/server/lib/errors";
import { assertTurfOwner } from "@/server/modules/turfs/turf.access";
import { pool } from "@/server/db/pool";
import { blockedSlotRepository } from "./blocked-slot.repository";
import type { BlockedSlot, PaginatedBlockedSlots } from "./blocked-slot.types";
import type {
  CreateBlockedSlotInput,
  ListBlockedSlotsQuery,
  PatchBlockedSlotInput,
  UpdateBlockedSlotInput,
} from "./blocked-slot.schema";

// Service layer: business rules live here.

// Loads a blocked slot and makes sure its turf belongs to the logged-in admin.
async function getOwnedBlockedSlot(
  id: number,
  clerkId: string,
): Promise<BlockedSlot> {
  const slot = await blockedSlotService.getById(id);
  await assertTurfOwner(slot.turf_id, clerkId);
  return slot;
}

// Rejects a slot that overlaps another ACTIVE blocked slot of the same turf and date.
// Only active slots matter: when is_blocked is false the slot blocks nothing.
async function assertNoOverlap(
  slot: {
    turfId: string;
    blockedDate: string;
    startTime: string;
    endTime: string;
    isBlocked: boolean;
  },
  excludeId?: number,
): Promise<void> {
  if (!slot.isBlocked) return;

  const overlaps = await blockedSlotRepository.existsOverlap({
    turfId: slot.turfId,
    blockedDate: slot.blockedDate,
    startTime: slot.startTime,
    endTime: slot.endTime,
    excludeId,
  });

  if (overlaps) {
    throw new ConflictError(
      "This time range overlaps with another blocked slot on the same date",
    );
  }
}

export const blockedSlotService = {
  // Admin must own the turf. The owner's user_id is saved in created_by.
  async create(
    input: CreateBlockedSlotInput,
    clerkId: string,
  ): Promise<BlockedSlot> {
    const owner = await assertTurfOwner(input.turf_id, clerkId);

    await assertNoOverlap({
      turfId: input.turf_id,
      blockedDate: input.blocked_date,
      startTime: input.start_time,
      endTime: input.end_time,
      isBlocked: input.is_blocked,
    });

    const created = await blockedSlotRepository.create(input, owner.user_id);

    // Sync: Mark matching slots as unavailable in court_time_slots
    if (input.is_blocked) {
      await pool.query(
        `UPDATE court_time_slots
         SET is_available = FALSE,
             blocked_reason = $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE slot_date = $2::DATE
           AND start_time >= $3::TIME AND start_time < $4::TIME
           AND NOT EXISTS (
             SELECT 1 FROM bookings b
             WHERE b.slot_id = court_time_slots.slot_id
               AND b.booking_status <> 'Cancelled'
           )`,
        [input.reason || "Blocked Slot", input.blocked_date, input.start_time, input.end_time],
      ).catch(() => {});
    }

    return created;
  },

  // Repository returns null when not found; service converts it to a 404 error
  async getById(id: number): Promise<BlockedSlot> {
    const slot = await blockedSlotRepository.findById(id);
    if (!slot) throw new NotFoundError("Blocked slot not found");
    return slot;
  },

  // Builds the pagination info that the frontend needs
  async list(query: ListBlockedSlotsQuery): Promise<PaginatedBlockedSlots> {
    const { blockedSlots, total } = await blockedSlotRepository.findAll(query);
    return {
      blocked_slots: blockedSlots,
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
    input: UpdateBlockedSlotInput,
    clerkId: string,
  ): Promise<BlockedSlot> {
    const existing = await getOwnedBlockedSlot(id, clerkId); // 404 / 403 checks

    await assertNoOverlap(
      {
        turfId: existing.turf_id,
        blockedDate: input.blocked_date,
        startTime: input.start_time,
        endTime: input.end_time,
        isBlocked: input.is_blocked,
      },
      id, // do not compare the slot with itself
    );

    const slot = await blockedSlotRepository.update(id, input);
    if (!slot) throw new NotFoundError("Blocked slot not found");
    return slot;
  },

  // PATCH: change only the fields that were sent
  async patch(
    id: number,
    input: PatchBlockedSlotInput,
    clerkId: string,
  ): Promise<BlockedSlot> {
    const existing = await getOwnedBlockedSlot(id, clerkId); // 404 / 403 checks

    // Final values after the change = new value if sent, otherwise the saved one.
    // Zod cannot validate these because it does not know the saved values.
    const blockedDate = input.blocked_date ?? existing.blocked_date;
    const startTime = input.start_time ?? existing.start_time;
    const endTime = input.end_time ?? existing.end_time;
    const isBlocked = input.is_blocked ?? existing.is_blocked;

    if (endTime <= startTime) {
      throw new AppError("end_time must be after start_time", 400);
    }

    await assertNoOverlap(
      {
        turfId: existing.turf_id,
        blockedDate,
        startTime,
        endTime,
        isBlocked,
      },
      id,
    );

    const slot = await blockedSlotRepository.patch(id, input);
    if (!slot) throw new NotFoundError("Blocked slot not found");
    return slot;
  },

  async remove(id: number, clerkId: string): Promise<void> {
    const slot = await getOwnedBlockedSlot(id, clerkId); // 404 / 403 checks
    const deleted = await blockedSlotRepository.delete(id);
    if (!deleted) throw new NotFoundError("Blocked slot not found");

    // Sync: Restore unbooked slots in this time window unless covered by a closure or another active block
    await pool.query(
      `UPDATE court_time_slots
       SET is_available = TRUE,
           blocked_reason = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE slot_date = $1::DATE
         AND start_time >= $2::TIME AND start_time < $3::TIME
         AND NOT EXISTS (
           SELECT 1 FROM bookings b
           WHERE b.slot_id = court_time_slots.slot_id
             AND b.booking_status <> 'Cancelled'
         )
         AND NOT EXISTS (
           SELECT 1 FROM turf_closures tc
           WHERE tc.closure_date = court_time_slots.slot_date
         )
         AND NOT EXISTS (
           SELECT 1 FROM turf_blocked_slots tbs
           WHERE tbs.blocked_date = court_time_slots.slot_date
             AND tbs.is_blocked = TRUE
             AND court_time_slots.start_time >= tbs.start_time
             AND court_time_slots.start_time < tbs.end_time
         )`,
      [slot.blocked_date, slot.start_time, slot.end_time],
    ).catch(() => {});
  },
};

