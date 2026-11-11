import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  patchTurfSportSchema,
  turfSportIdSchema,
  updateTurfSportSchema,
} from "@/server/modules/turf-sports/turf-sport.schema";
import { turfSportService } from "@/server/modules/turf-sports/turf-sport.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/turf-sports/{id}:
 *   get:
 *     summary: Get turf-sport mapping by ID
 *     tags: [Turf Sports]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Turf sport mapping fetched successfully }
 *       404: { description: Turf sport mapping not found }
 *   delete:
 *     summary: Delete turf-sport mapping (Admin only)
 *     tags: [Turf Sports]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Turf sport mapping deleted successfully }
 *       403: { description: Admin access required }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = turfSportIdSchema.parse((await params).id);
    const turfSport = await turfSportService.getById(id);
    return ok("Turf sport fetched successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = turfSportIdSchema.parse((await params).id);
    const body = updateTurfSportSchema.parse(await req.json());
    const turfSport = await turfSportService.update(id, body);
    return ok("Turf sport updated successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = turfSportIdSchema.parse((await params).id);
    const body = patchTurfSportSchema.parse(await req.json());
    const turfSport = await turfSportService.patch(id, body);
    return ok("Turf sport updated successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = turfSportIdSchema.parse((await params).id);
    await turfSportService.remove(id);
    return ok("Turf sport deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}
