import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createBlockedSlotSchema,
  listBlockedSlotsQuerySchema,
} from "@/server/modules/blocked-slots/blocked-slot.schema";
import { blockedSlotService } from "@/server/modules/blocked-slots/blocked-slot.service";

/**
 * @swagger
 * /api/blocked-slots:
 *   get:
 *     summary: List blocked slots (logged-in users)
 *     tags: [Blocked Slots]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: turf_id, schema: { type: string, format: uuid } }
 *       - { in: query, name: is_blocked, schema: { type: boolean } }
 *       - { in: query, name: search, schema: { type: string }, description: Search by reason }
 *       - { in: query, name: from_date, schema: { type: string, format: date }, description: "blocked_date >= from_date (YYYY-MM-DD)" }
 *       - { in: query, name: to_date, schema: { type: string, format: date }, description: "blocked_date <= to_date (YYYY-MM-DD)" }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [blocked_slot_id, blocked_date, start_time, end_time, created_at, updated_at], default: blocked_date }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: asc }
 *     responses:
 *       200: { description: Blocked slots fetched successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *   post:
 *     summary: Create blocked slot (Admin and turf owner only)
 *     tags: [Blocked Slots]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [turf_id, blocked_date, start_time, end_time]
 *             properties:
 *               turf_id: { type: string, format: uuid }
 *               blocked_date: { type: string, format: date, example: "2026-11-14" }
 *               start_time: { type: string, example: "18:00" }
 *               end_time: { type: string, example: "20:00" }
 *               reason: { type: string, example: Private tournament }
 *               is_blocked: { type: boolean, default: true }
 *     responses:
 *       201: { description: Blocked slot created successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf not found }
 *       409: { description: Overlaps with another blocked slot }
 */
export async function GET(req: NextRequest) {
  try {
    // Any logged-in user can view blocked slots (customers need them while booking)
    await requireAuth();

    // Read the URL query and validate it (defaults applied)
    const query = listBlockedSlotsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await blockedSlotService.list(query);
    return ok("Blocked slots fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only admins can create blocked slots. userId here is the Clerk id.
    const { userId } = await requireAdmin();

    const body = createBlockedSlotSchema.parse(await req.json());

    const slot = await blockedSlotService.create(body, userId);
    return created("Blocked slot created successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

