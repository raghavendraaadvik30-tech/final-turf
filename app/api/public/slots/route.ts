import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/server/lib/api-response";
import { timeSlotRepository } from "@/server/modules/time-slots/time-slot.repository";
import { pool } from "@/server/db/pool";

const publicSlotsQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be in YYYY-MM-DD format")
    .optional(),
  slot_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "slot_date must be in YYYY-MM-DD format")
    .optional(),
  sport_id: z.coerce.number().int().positive().optional(),
  court_id: z.coerce.number().int().positive().optional(),
});

function getTodayIstYmd(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Slots are only auto-generated for this window so anonymous requests cannot
// insert rows for arbitrary dates.
const MAX_DAYS_AHEAD = 60;

function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function isRealDate(ymd: string): boolean {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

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
    const parsed = publicSlotsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );
    const todayIst = getTodayIstYmd();
    const targetDate = parsed.date || parsed.slot_date || todayIst;

    if (!isRealDate(targetDate)) {
      return NextResponse.json(
        { success: false, message: "Invalid date" },
        { status: 400 },
      );
    }

    // Past dates and dates beyond the booking window have nothing bookable
    if (targetDate < todayIst || targetDate > addDaysYmd(todayIst, MAX_DAYS_AHEAD)) {
      return NextResponse.json(
        {
          success: true,
          message: "Date is outside the booking window",
          data: { date: targetDate, slots: [] },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    // Run closure check and court ID lookup in parallel
    const closurePromise = pool.query<{ title: string; closure_type: string }>(
      `SELECT title, closure_type FROM turf_closures WHERE closure_date = $1::DATE LIMIT 1`,
      [targetDate],
    );

    const courtsPromise = parsed.court_id
      ? pool.query<{ court_id: string }>(
          `SELECT court_id FROM turf_courts WHERE court_id = $1`,
          [parsed.court_id],
        )
      : parsed.sport_id
      ? pool.query<{ court_id: string }>(
          `SELECT court_id FROM turf_courts WHERE sport_id = $1 ORDER BY court_id ASC LIMIT 50`,
          [parsed.sport_id],
        )
      : pool.query<{ court_id: string }>(
          `SELECT court_id FROM turf_courts ORDER BY court_id ASC LIMIT 50`,
        );

    const [closureCheck, courtsResult] = await Promise.all([
      closurePromise,
      courtsPromise,
    ]);

    if (closureCheck.rows.length > 0) {
      const closure = closureCheck.rows[0];
      return NextResponse.json(
        {
          success: true,
          message: "Turf is closed on this date",
          data: {
            date: targetDate,
            is_closed: true,
            closure_reason: closure.title || closure.closure_type || "Closed by Admin",
            slots: [],
          },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const courtIds = courtsResult.rows.map((c) => Number(c.court_id));
    if (courtIds.length === 0) {
      return NextResponse.json(
        {
          success: true,
          message: "Available slots fetched successfully",
          data: { date: targetDate, slots: [] },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    // Batch-insert missing 1-hour slots (6 AM - 10 PM) for any court with 0 slots on targetDate
    await timeSlotRepository.ensureMissingSlotsForDate(courtIds, targetDate);

    // 3. Fetch all slots for this date with live calculated price, booking status, and block status
    const queryConditions: string[] = [`ts.slot_date = $1::DATE`];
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
                   AND tbs.start_time < ts.end_time
                   AND tbs.end_time > ts.start_time
               )
             ) AS is_blocked_by_admin,
             tc.is_available AS court_is_available,
             ((ts.slot_date + ts.start_time) AT TIME ZONE 'Asia/Kolkata') <= NOW() AS is_past,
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
      court_is_available: boolean;
      is_past: boolean;
    }

    const availableSlots = (rows as SlotRow[]).map((r) => {
      const isPast = Boolean(r.is_past);
      const isBlocked = Boolean(r.is_blocked_by_admin) || r.court_is_available === false;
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
        is_available:
          !isPast && !isBlocked && !isBooked && !isConflictUnavailable && hasConfiguredPrice,
        is_past: isPast,
        is_booked: isBooked,
        is_conflict_unavailable: isConflictUnavailable,
        is_blocked: isBlocked,
        blocked_reason: r.blocked_reason,
      };
    });

    return NextResponse.json(
      {
        success: true,
        message: "Available slots fetched successfully",
        data: {
          date: targetDate,
          slots: availableSlots,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

