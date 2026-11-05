import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  courtIdSchema,
  patchCourtSchema,
  updateCourtSchema,
} from "@/server/modules/courts/court.schema";
import { courtService } from "@/server/modules/courts/court.service";

// In Next.js 15/16, route params come as a Promise, so we await them
type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/courts/{id}:
 *   get:
 *     summary: Get court by ID (logged-in users)
 *     tags: [Courts]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Court fetched successfully }
 *       400: { description: Invalid court id }
 *       404: { description: Court not found }
 *   put:
 *     summary: Replace court (Admin and turf owner only)
 *     tags: [Courts]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sport_id, court_type, amount]
 *             properties:
 *               sport_id: { type: integer, example: 1 }
 *               court_type: { type: string, enum: [single, double, both] }
 *               amount: { type: number, example: 400 }
 *               is_available: { type: boolean, default: true }
 *     responses:
 *       200: { description: Court updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Court or sport not found }
 *       409: { description: Court already exists for this turf, sport and type }
 *   patch:
 *     summary: Partially update court (Admin and turf owner only)
 *     tags: [Courts]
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
 *               court_type: { type: string, enum: [single, double, both] }
 *               amount: { type: number, example: 450 }
 *               is_available: { type: boolean, example: false }
 *     responses:
 *       200: { description: Court updated successfully }
 *       400: { description: At least one field is required }
 *       403: { description: You do not own this turf }
 *       404: { description: Court or sport not found }
 *       409: { description: Court already exists for this turf, sport and type }
 *   delete:
 *     summary: Delete court (Admin and turf owner only)
 *     tags: [Courts]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Court deleted successfully }
 *       403: { description: You do not own this turf }
 *       404: { description: Court not found }
 *       409: { description: Court has bookings }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = courtIdSchema.parse((await params).id); // "abc" -> 400 error
    const court = await courtService.getById(id); // 404 if missing
    return ok("Court fetched successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

// PUT = full replace. sport_id, court_type and amount are required.
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    const body = updateCourtSchema.parse(await req.json());
    const court = await courtService.update(id, body, userId); // owner check inside
    return ok("Court updated successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

// PATCH = partial update. Only the sent fields are validated and changed.
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    const body = patchCourtSchema.parse(await req.json());
    const court = await courtService.patch(id, body, userId); // owner check inside
    return ok("Court updated successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    await courtService.remove(id, userId); // owner check inside
    return ok("Court deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

