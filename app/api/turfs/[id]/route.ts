import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  patchTurfSchema,
  turfIdSchema,
  updateTurfSchema,
} from "@/server/modules/turfs/turf.schema";
import { turfService } from "@/server/modules/turfs/turf.service";

// In Next.js 15/16, route params come as a Promise, so we await them
type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/turfs/{id}:
 *   get:
 *     summary: Get turf by ID (logged-in users)
 *     tags: [Turfs]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string, format: uuid } }
 *     responses:
 *       200: { description: Turf fetched successfully }
 *       400: { description: Invalid turf id }
 *       404: { description: Turf not found }
 *   put:
 *     summary: Update turf (Admin and owner only)
 *     tags: [Turfs]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string, format: uuid } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, contact_number, location]
 *             properties:
 *               email: { type: string, example: arena@example.com }
 *               contact_number: { type: string, example: "9876543210" }
 *               location: { type: string, example: Chitradurga }
 *     responses:
 *       200: { description: Turf updated successfully }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf not found }
 *   patch:
 *     summary: Partially update turf (Admin and owner only)
 *     tags: [Turfs]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string, format: uuid } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email: { type: string, example: arena@example.com }
 *               contact_number: { type: string, example: "9876543210" }
 *               location: { type: string, example: Chitradurga }
 *     responses:
 *       200: { description: Turf updated successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf not found }
 *   delete:
 *     summary: Delete turf (Admin and owner only)
 *     tags: [Turfs]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string, format: uuid } }
 *     responses:
 *       200: { description: Turf deleted successfully }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf not found }
 *       409: { description: Turf has bookings }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = turfIdSchema.parse((await params).id); // invalid UUID -> 400
    const turf = await turfService.getById(id); // 404 if missing
    return ok("Turf fetched successfully", turf);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = turfIdSchema.parse((await params).id);
    const body = updateTurfSchema.parse(await req.json()); // trimmed + validated
    const turf = await turfService.update(id, body, userId); // owner check inside
    return ok("Turf updated successfully", turf);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = turfIdSchema.parse((await params).id);
    const body = patchTurfSchema.parse(await req.json()); // partial validation
    const turf = await turfService.patch(id, body, userId); // owner check inside
    return ok("Turf updated successfully", turf);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = turfIdSchema.parse((await params).id);
    await turfService.remove(id, userId); // owner check inside
    return ok("Turf deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}
