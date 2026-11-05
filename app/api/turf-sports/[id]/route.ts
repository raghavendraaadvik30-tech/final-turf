import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  patchTurfSportSchema,
  turfSportIdSchema,
  updateTurfSportSchema,
} from "@/server/modules/turf-sports/turf-sport.schema";
import { turfSportService } from "@/server/modules/turf-sports/turf-sport.service";

// In Next.js 15/16, route params come as a Promise, so we await them
type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/turf-sports/{id}:
 *   get:
 *     summary: Get turf sport by ID (logged-in users)
 *     tags: [Turf Sports]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Turf sport fetched successfully }
 *       400: { description: Invalid turf sport id }
 *       404: { description: Turf sport not found }
 *   put:
 *     summary: Replace turf sport (Admin and turf owner only)
 *     tags: [Turf Sports]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sport_id]
 *             properties:
 *               sport_id: { type: integer, example: 2 }
 *               is_available: { type: boolean, default: true }
 *     responses:
 *       200: { description: Turf sport updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf sport or sport not found }
 *       409: { description: Sport already added, or courts exist for the old sport }
 *   patch:
 *     summary: Partially update turf sport (Admin and turf owner only)
 *     tags: [Turf Sports]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               sport_id: { type: integer }
 *               is_available: { type: boolean, example: false }
 *     responses:
 *       200: { description: Turf sport updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf sport or sport not found }
 *       409: { description: Sport already added, or courts exist for the old sport }
 *   delete:
 *     summary: Remove a sport from a turf (Admin and turf owner only)
 *     tags: [Turf Sports]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Turf sport deleted successfully }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf sport not found }
 *       409: { description: Turf still has courts for this sport }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = turfSportIdSchema.parse((await params).id); // "abc" -> 400 error
    const turfSport = await turfSportService.getById(id); // 404 if missing
    return ok("Turf sport fetched successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}

// PUT = full replace. sport_id is required.
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = turfSportIdSchema.parse((await params).id);
    const body = updateTurfSportSchema.parse(await req.json());
    const turfSport = await turfSportService.update(id, body, userId); // owner check inside
    return ok("Turf sport updated successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}

// PATCH = partial update. Only the sent fields are validated and changed.
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = turfSportIdSchema.parse((await params).id);
    const body = patchTurfSportSchema.parse(await req.json());
    const turfSport = await turfSportService.patch(id, body, userId); // owner check inside
    return ok("Turf sport updated successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = turfSportIdSchema.parse((await params).id);
    await turfSportService.remove(id, userId); // owner check inside
    return ok("Turf sport deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

