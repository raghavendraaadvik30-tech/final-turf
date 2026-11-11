import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  courtIdSchema,
  patchCourtSchema,
  updateCourtSchema,
} from "@/server/modules/courts/court.schema";
import { courtService } from "@/server/modules/courts/court.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/courts/{id}:
 *   get:
 *     summary: Get court by ID
 *     tags: [Courts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200: { description: Court fetched successfully }
 *       404: { description: Court not found }
 *   put:
 *     summary: Update court (Admin only)
 *     tags: [Courts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sport_id, court_type, amount, is_available]
 *             properties:
 *               sport_id: { type: integer }
 *               court_type: { type: string, enum: [court1, court2, combined] }
 *               amount: { type: number }
 *               is_available: { type: boolean }
 *     responses:
 *       200: { description: Court updated successfully }
 *       403: { description: Admin access required }
 *       404: { description: Court not found }
 *   patch:
 *     summary: Partially update court (Admin only)
 *     tags: [Courts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount: { type: number }
 *               is_available: { type: boolean }
 *     responses:
 *       200: { description: Court updated successfully }
 *   delete:
 *     summary: Delete court (Admin only)
 *     tags: [Courts]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200: { description: Court deleted successfully }
 *       403: { description: Admin access required }
 *       404: { description: Court not found }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = courtIdSchema.parse((await params).id);
    const court = await courtService.getById(id);
    return ok("Court fetched successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    const body = updateCourtSchema.parse(await req.json());
    const court = await courtService.update(id, body);
    return ok("Court updated successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    const body = patchCourtSchema.parse(await req.json());
    const court = await courtService.patch(id, body);
    return ok("Court updated successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    await courtService.remove(id);
    return ok("Court deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}
