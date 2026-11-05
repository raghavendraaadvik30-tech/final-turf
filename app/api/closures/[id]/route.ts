import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  closureIdSchema,
  patchClosureSchema,
  updateClosureSchema,
} from "@/server/modules/closures/closure.schema";
import { closureService } from "@/server/modules/closures/closure.service";

// In Next.js 15/16, route params come as a Promise, so we await them
type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/closures/{id}:
 *   get:
 *     summary: Get closure by ID (logged-in users)
 *     tags: [Closures]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Closure fetched successfully }
 *       400: { description: Invalid closure id }
 *       404: { description: Closure not found }
 *   put:
 *     summary: Replace closure (Admin and turf owner only)
 *     tags: [Closures]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [closure_date, closure_type, title]
 *             properties:
 *               closure_date: { type: string, format: date, example: "2026-11-15" }
 *               closure_type: { type: string, enum: [Maintenance, Holiday] }
 *               title: { type: string }
 *               description: { type: string }
 *     responses:
 *       200: { description: Closure updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Closure not found }
 *       409: { description: Closure already exists on this date }
 *   patch:
 *     summary: Partially update closure (Admin and turf owner only)
 *     tags: [Closures]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               closure_date: { type: string, format: date }
 *               closure_type: { type: string, enum: [Maintenance, Holiday] }
 *               title: { type: string }
 *               description: { type: string, nullable: true, description: Send null to clear }
 *     responses:
 *       200: { description: Closure updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Closure not found }
 *       409: { description: Closure already exists on this date }
 *   delete:
 *     summary: Delete closure (Admin and turf owner only)
 *     tags: [Closures]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Closure deleted successfully }
 *       403: { description: You do not own this turf }
 *       404: { description: Closure not found }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = closureIdSchema.parse((await params).id); // "abc" -> 400 error
    const closure = await closureService.getById(id); // 404 if missing
    return ok("Closure fetched successfully", closure);
  } catch (error) {
    return handleApiError(error);
  }
}

// PUT = full replace. closure_date, closure_type and title are required.
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = closureIdSchema.parse((await params).id);
    const body = updateClosureSchema.parse(await req.json());
    const closure = await closureService.update(id, body, userId); // owner check inside
    return ok("Closure updated successfully", closure);
  } catch (error) {
    return handleApiError(error);
  }
}

// PATCH = partial update. Only the sent fields are validated and changed.
export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = closureIdSchema.parse((await params).id);
    const body = patchClosureSchema.parse(await req.json());
    const closure = await closureService.patch(id, body, userId); // owner check inside
    return ok("Closure updated successfully", closure);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = closureIdSchema.parse((await params).id);
    await closureService.remove(id, userId); // owner check inside
    return ok("Closure deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

