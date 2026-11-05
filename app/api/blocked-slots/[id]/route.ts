import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  blockedSlotIdSchema,
  patchBlockedSlotSchema,
  updateBlockedSlotSchema,
} from "@/server/modules/blocked-slots/blocked-slot.schema";
import { blockedSlotService } from "@/server/modules/blocked-slots/blocked-slot.service";

// In Next.js 15/16, route params come as a Promise, so we await them
type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/blocked-slots/{id}:
 *   get:
 *     summary: Get blocked slot by ID (logged-in users)
 *     tags: [Blocked Slots]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Blocked slot fetched successfully }
 *       400: { description: Invalid blocked slot id }
 *       404: { description: Blocked slot not found }
 *   put:
 *     summary: Replace blocked slot (Admin and turf owner only)
 *     tags: [Blocked Slots]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [blocked_date, start_time, end_time]
 *             properties:
 *               blocked_date: { type: string, format: date, example: "2026-11-15" }
 *               start_time: { type: string, example: "17:00" }
 *               end_time: { type: string, example: "19:00" }
 *               reason: { type: string }
 *               is_blocked: { type: boolean, default: true }
 *     responses:
 *       200: { description: Blocked slot updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Blocked slot not found }
 *       409: { description: Overlaps with another blocked slot }
 *   patch:
 *     summary: Partially update blocked slot (Admin and turf owner only)
 *     tags: [Blocked Slots]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               blocked_date: { type: string, format: date }
 *               start_time: { type: string, example: "17:00" }
 *               end_time: { type: string, example: "19:00" }
 *               reason: { type: string, nullable: true, description: Send null to clear }
 *               is_blocked: { type: boolean, example: false }
 *     responses:
 *       200: { description: Blocked slot updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Blocked slot not found }
 *       409: { description: Overlaps with another blocked slot }
 *   delete:
 *     summary: Delete blocked slot (Admin and turf owner only)
 *     tags: [Blocked Slots]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Blocked slot deleted successfully }
 *       403: { description: You do not own this turf }
 *       404: { description: Blocked slot not found }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = blockedSlotIdSchema.parse((await params).id); // "abc" -> 400 error
    const slot = await blockedSlotService.getById(id); // 404 if missing
    return ok("Blocked slot fetched successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

// PUT = full replace. blocked_date, start_time and end_time are required.
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = blockedSlotIdSchema.parse((await params).id);
    const body = updateBlockedSlotSchema.parse(await req.json());
    const slot = await blockedSlotService.update(id, body, userId); // owner check inside
    return ok("Blocked slot updated successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

// PATCH = partial update. Only the sent fields are validated and changed.
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = blockedSlotIdSchema.parse((await params).id);
    const body = patchBlockedSlotSchema.parse(await req.json());
    const slot = await blockedSlotService.patch(id, body, userId); // owner check inside
    return ok("Blocked slot updated successfully", slot);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = blockedSlotIdSchema.parse((await params).id);
    await blockedSlotService.remove(id, userId); // owner check inside
    return ok("Blocked slot deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

