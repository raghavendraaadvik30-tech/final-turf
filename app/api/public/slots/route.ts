import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { timeSlotRepository } from "@/server/modules/time-slots/time-slot.repository";
import { courtRepository } from "@/server/modules/courts/court.repository";
import { pool } from "@/server/db/pool";

/**
 * @swagger
 * /api/public/slots:
 *   get:
 *     summary: Fetch available time slots for public booking calendar (No auth required)
 *     tags: [Public]
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Date for slot availability (YYYY-MM-DD)
 *         example: "2026-11-17"
 *       - in: query
 *         name: sport_id
 *         schema:
 *           type: integer
 *         description: Optional filter by sport ID
 *       - in: query
 *         name: court_id
 *         schema:
 *           type: integer
 *         description: Optional filter by court ID
 *     responses:
 *       200:
 *         description: Available slots and closure info fetched successfully
 */
export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const courtIdParam = searchParams.get("court_id");
    const sportIdParam = searchParams.get("sport_id");
    const dateParam = searchParams.get("date") || searchParams.get("slot_date");

    const todayStr = new Date().toISOString().slice(0, 10);
    const targetDate = dateParam || todayStr;

    // Check if the entire date is closed in turf_closures
    const closureCheck = await pool.query<{ title: string; closure_type: string }>(
      `SELECT title, closure_type FROM turf_closures WHERE closure_date = $1::DATE LIMIT 1`,
      [targetDate],
    );
    if (closureCheck.rows.length > 0) {
      const closure = closureCheck.rows[0];
      return ok("Turf is closed on this date", {
        date: targetDate,
        is_closed: true,
        closure_reason: closure.title || closure.closure_type || "Closed by Admin",
        slots: [],
      });
    }

    // 1. Resolve matching courts
    let courtIds: number[] = [];
    if (courtIdParam) {
      courtIds = [parseInt(courtIdParam, 10)];
    } else if (sportIdParam) {
      const courtsResult = await courtRepository.findAll({
        page: 1,
        limit: 50,
        sport_id: parseInt(sportIdParam, 10),
        sort_by: "court_id",
        order: "asc",
      });
      courtIds = courtsResult.courts.map((c) => c.court_id);
    } else {
      const courtsResult = await courtRepository.findAll({
        page: 1,
        limit: 50,
        sort_by: "court_id",
        order: "asc",
      });
      courtIds = courtsResult.courts.map((c) => c.court_id);
    }

    // 2. Ensure slots exist for this date for each court (auto-generate if missing)
    for (const courtId of courtIds) {
      const { rows } = await pool.query<{ count: string }>(
        `SELECT COUNT(*) FROM court_time_slots WHERE court_id = $1 AND slot_date = $2`,
        [courtId, targetDate],
      );
      if (Number(rows[0]?.count ?? 0) === 0) {
        // Auto-generate 1-hour slots from 6 AM to 10 PM
        for (let h = 6; h < 22; h++) {
          const startTime = `${String(h).padStart(2, "0")}:00`;
          const endTime = `${String(h + 1).padStart(2, "0")}:00`;
          const amount = await timeSlotRepository.calculatePrice(
            courtId,
            targetDate,
            startTime,
          );
          await timeSlotRepository.upsertGeneratedSlot(
            courtId,
            targetDate,
            startTime,
            endTime,
            amount,
          );
        }
      }
    }

    // 3. Fetch all slots for this date with live calculated price, booking status, and block status
    const queryConditions: string[] = [`ts.slot_date = $1`];
    const queryValues: unknown[] = [targetDate];

    if (courtIds.length > 0) {
      queryValues.push(courtIds);
      queryConditions.push(`ts.court_id = ANY($${queryValues.length}::BIGINT[])`);
    }

    const { rows } = await pool.query(`
      SELECT ts.slot_id, ts.court_id, tc.court_type, tc.sport_id, s.sport_name,
             TO_CHAR(ts.slot_date, 'YYYY-MM-DD') AS date,
             ts.start_time, ts.end_time,
             COALESCE(
               (SELECT po.price FROM slot_price_overrides po
                WHERE po.court_id = ts.court_id AND po.slot_date = ts.slot_date AND po.start_time = ts.start_time LIMIT 1),
               (SELECT pr.price FROM slot_price_rules pr
                WHERE pr.court_id = ts.court_id AND pr.day_of_week = EXTRACT(DOW FROM ts.slot_date)::SMALLINT AND pr.start_time = ts.start_time LIMIT 1),
               (SELECT pr.price FROM slot_price_rules pr
                WHERE pr.court_id = ts.court_id AND pr.day_of_week IS NULL AND pr.start_time = ts.start_time LIMIT 1),
               NULLIF(ts.amount, 0)
             ) AS calculated_amount,
             (
               ts.is_available = FALSE
               OR ts.blocked_reason IS NOT NULL
               OR EXISTS (
                 SELECT 1 FROM turf_blocked_slots tbs
                 WHERE tbs.blocked_date = ts.slot_date
                   AND tbs.is_blocked = TRUE
                   AND ts.start_time >= tbs.start_time
                   AND ts.start_time < tbs.end_time
               )
             ) AS is_blocked_by_admin,
             -- Direct booking on this physical court (across any sport)
             (
               CASE
                 WHEN tc.court_type = 'combined' THEN
                   EXISTS (
                     SELECT 1 FROM bookings b
                     JOIN court_time_slots cts ON cts.slot_id = b.slot_id
                     JOIN turf_courts c ON c.court_id = cts.court_id
                     WHERE cts.slot_date = ts.slot_date
                       AND cts.start_time = ts.start_time
                       AND c.court_type = 'combined'
                       AND b.booking_status <> 'Cancelled'
                   )
                 WHEN tc.court_type = 'court1' THEN
                   EXISTS (
                     SELECT 1 FROM bookings b
                     JOIN court_time_slots cts ON cts.slot_id = b.slot_id
                     JOIN turf_courts c ON c.court_id = cts.court_id
                     WHERE cts.slot_date = ts.slot_date
                       AND cts.start_time = ts.start_time
                       AND c.court_type = 'court1'
                       AND b.booking_status <> 'Cancelled'
                   )
                 WHEN tc.court_type = 'court2' THEN
                   EXISTS (
                     SELECT 1 FROM bookings b
                     JOIN court_time_slots cts ON cts.slot_id = b.slot_id
                     JOIN turf_courts c ON c.court_id = cts.court_id
                     WHERE cts.slot_date = ts.slot_date
                       AND cts.start_time = ts.start_time
                       AND c.court_type = 'court2'
                       AND b.booking_status <> 'Cancelled'
                   )
                 ELSE FALSE
               END
             ) AS is_booked,
             -- Conflicting court booking on single physical turf:
             -- - If Court 1 or Court 2: unavailable if Combined is booked
             -- - If Combined: unavailable if Court 1 or Court 2 is booked
             (
               CASE
                 WHEN tc.court_type IN ('court1', 'court2') THEN
                   EXISTS (
                     SELECT 1 FROM bookings b
                     JOIN court_time_slots cts ON cts.slot_id = b.slot_id
                     JOIN turf_courts c ON c.court_id = cts.court_id
                     WHERE cts.slot_date = ts.slot_date
                       AND cts.start_time = ts.start_time
                       AND c.court_type = 'combined'
                       AND b.booking_status <> 'Cancelled'
                   )
                 WHEN tc.court_type = 'combined' THEN
                   EXISTS (
                     SELECT 1 FROM bookings b
                     JOIN court_time_slots cts ON cts.slot_id = b.slot_id
                     JOIN turf_courts c ON c.court_id = cts.court_id
                     WHERE cts.slot_date = ts.slot_date
                       AND cts.start_time = ts.start_time
                       AND c.court_type IN ('court1', 'court2')
                       AND b.booking_status <> 'Cancelled'
                   )
                 ELSE FALSE
               END
             ) AS is_conflict_unavailable,
             ts.blocked_reason
      FROM court_time_slots ts
      JOIN turf_courts tc ON tc.court_id = ts.court_id
      JOIN sports s ON s.sport_id = tc.sport_id
      WHERE ${queryConditions.join(" AND ")}
      ORDER BY tc.sport_id ASC, tc.court_type ASC, ts.start_time ASC
    `, queryValues);

    interface SlotRow {
      slot_id: number | string;
      court_id: number | string;
      court_type: string;
      sport_id: number | string;
      sport_name: string;
      date: string;
      start_time: string;
      end_time: string;
      calculated_amount: number | string | null;
      is_blocked_by_admin: boolean;
      is_booked: boolean;
      is_conflict_unavailable: boolean;
      blocked_reason: string | null;
    }

    const availableSlots = (rows as SlotRow[]).map((r) => {
      const isBlocked = Boolean(r.is_blocked_by_admin);
      const isBooked = Boolean(r.is_booked);
      const isConflictUnavailable = Boolean(r.is_conflict_unavailable);
      const hasConfiguredPrice =
        r.calculated_amount !== null &&
        r.calculated_amount !== undefined &&
        Number(r.calculated_amount) > 0;

      return {
        slot_id: Number(r.slot_id),
        court_id: Number(r.court_id),
        court_type: r.court_type,
        sport_id: Number(r.sport_id),
        sport_name: r.sport_name,
        date: r.date,
        start_time: r.start_time.slice(0, 5),
        end_time: r.end_time.slice(0, 5),
        amount: hasConfiguredPrice ? Number(r.calculated_amount) : null,
        is_available: !isBlocked && !isBooked && !isConflictUnavailable && hasConfiguredPrice,
        is_booked: isBooked,
        is_conflict_unavailable: isConflictUnavailable,
        is_blocked: isBlocked,
        blocked_reason: r.blocked_reason,
      };
    });

    return ok("Available slots fetched successfully", {
      date: targetDate,
      slots: availableSlots,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

