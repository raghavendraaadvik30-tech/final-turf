import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  patchSportSchema,
  sportIdSchema,
  updateSportSchema,
} from "@/server/modules/sports/sport.schema";
import { sportService } from "@/server/modules/sports/sport.service";

// In Next.js 15/16, route params come as a Promise, so we await them
type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/sports/{id}:
 *   get:
 *     summary: Get sport by ID (logged-in users)
 *     tags: [Sports]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Sport fetched successfully }
 *       400: { description: Invalid sport id }
 *       404: { description: Sport not found }
 *   put:
 *     summary: Replace sport (Admin only)
 *     tags: [Sports]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sport_name]
 *             properties:
 *               sport_name: { type: string, example: Volleyball }
 *     responses:
 *       200: { description: Sport updated successfully }
 *       404: { description: Sport not found }
 *       409: { description: Sport name already exists }
 *   patch:
 *     summary: Partially update sport (Admin only)
 *     tags: [Sports]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               sport_name: { type: string, example: Volleyball }
 *     responses:
 *       200: { description: Sport updated successfully }
 *       400: { description: At least one field is required }
 *       404: { description: Sport not found }
 *       409: { description: Sport name already exists }
 *   delete:
 *     summary: Delete sport (Admin only)
 *     tags: [Sports]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Sport deleted successfully }
 *       404: { description: Sport not found }
 *       409: { description: Sport is used by turfs or bookings }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = sportIdSchema.parse((await params).id); // "abc" -> 400 error
    const sport = await sportService.getById(id); // 404 if missing
    return ok("Sport fetched successfully", sport);
  } catch (error) {
    return handleApiError(error);
  }
}

// PUT = full replace. All fields are required.
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = sportIdSchema.parse((await params).id);
    const body = updateSportSchema.parse(await req.json()); // trimmed + validated
    const sport = await sportService.update(id, body);
    return ok("Sport updated successfully", sport);
  } catch (error) {
    return handleApiError(error);
  }
}

// PATCH = partial update. Only the sent fields are validated and changed.
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = sportIdSchema.parse((await params).id);
    const body = patchSportSchema.parse(await req.json());
    const sport = await sportService.patch(id, body);
    return ok("Sport updated successfully", sport);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = sportIdSchema.parse((await params).id);
    await sportService.remove(id); // 404 if the sport does not exist
    return ok("Sport deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

