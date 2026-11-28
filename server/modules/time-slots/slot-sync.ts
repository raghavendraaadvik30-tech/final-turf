import { pool } from "@/server/db/pool";

// Keeps court_time_slots.is_available / blocked_reason in sync with
// turf_closures and turf_blocked_slots. Booked slots are never touched.
// Time ranges use a proper overlap test: slot.start < range.end AND slot.end > range.start.

function logSyncError(action: string, err: unknown) {
  console.error(`[slot-sync] ${action} failed:`, err);
}

const NOT_BOOKED = `
  NOT EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.slot_id = court_time_slots.slot_id
      AND b.booking_status <> 'Cancelled'
  )`;

const NOT_COVERED_BY_OTHER_RULES = `
  NOT EXISTS (
    SELECT 1 FROM turf_closures tc
    WHERE tc.closure_date = court_time_slots.slot_date
  )
  AND NOT EXISTS (
    SELECT 1 FROM turf_blocked_slots tbs
    WHERE tbs.blocked_date = court_time_slots.slot_date
      AND tbs.is_blocked = TRUE
      AND tbs.start_time < court_time_slots.end_time
      AND tbs.end_time > court_time_slots.start_time
  )`;

// Mark unbooked slots on a date (optionally limited to a time window) as blocked.
export async function blockSlots(
  reason: string,
  date: string,
  startTime?: string,
  endTime?: string,
): Promise<void> {
  const hasWindow = Boolean(startTime && endTime);
  try {
    await pool.query(
      `UPDATE court_time_slots
       SET is_available = FALSE,
           blocked_reason = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE slot_date = $2::DATE
         ${hasWindow ? "AND start_time < $4::TIME AND end_time > $3::TIME" : ""}
         AND ${NOT_BOOKED}`,
      hasWindow ? [reason, date, startTime, endTime] : [reason, date],
    );
  } catch (err) {
    logSyncError("blockSlots", err);
  }
}

// Restore unbooked slots on a date (optionally limited to a time window) to
// available, unless a closure or another active blocked slot still covers them.
export async function unblockSlots(
  date: string,
  startTime?: string,
  endTime?: string,
): Promise<void> {
  const hasWindow = Boolean(startTime && endTime);
  try {
    await pool.query(
      `UPDATE court_time_slots
       SET is_available = TRUE,
           blocked_reason = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE slot_date = $1::DATE
         ${hasWindow ? "AND start_time < $3::TIME AND end_time > $2::TIME" : ""}
         AND blocked_reason IS NOT NULL
         AND ${NOT_BOOKED}
         AND ${NOT_COVERED_BY_OTHER_RULES}`,
      hasWindow ? [date, startTime, endTime] : [date],
    );
  } catch (err) {
    logSyncError("unblockSlots", err);
  }
}
