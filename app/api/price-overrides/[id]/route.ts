import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  patchPriceOverrideSchema,
  priceOverrideIdSchema,
  updatePriceOverrideSchema,
} from "@/server/modules/price-overrides/price-override.schema";
import { priceOverrideService } from "@/server/modules/price-overrides/price-override.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/price-overrides/{id}:
 *   get:
 *     summary: Get price override by ID
 *     tags: [Price Overrides]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Override fetched successfully }
 *       404: { description: Override not found }
 *   put:
 *     summary: Update price override (Admin only)
 *     tags: [Price Overrides]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [court_id, slot_date, start_time, price]
 *             properties:
 *               court_id: { type: integer }
 *               slot_date: { type: string, format: date }
 *               start_time: { type: string }
 *               price: { type: number }
 *     responses:
 *       200: { description: Override updated successfully }
 *       403: { description: Admin access required }
 *   delete:
 *     summary: Delete price override (Admin only)
 *     tags: [Price Overrides]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Override deleted successfully }
 *       403: { description: Admin access required }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = priceOverrideIdSchema.parse((await params).id);
    const override = await priceOverrideService.getById(id);
    return ok("Price override fetched successfully", override);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = priceOverrideIdSchema.parse((await params).id);
    const body = updatePriceOverrideSchema.parse(await req.json());
    const override = await priceOverrideService.update(id, body, userId);
    return ok("Price override updated successfully", override);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = priceOverrideIdSchema.parse((await params).id);
    const body = patchPriceOverrideSchema.parse(await req.json());
    const override = await priceOverrideService.patch(id, body, userId);
    return ok("Price override updated successfully", override);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = priceOverrideIdSchema.parse((await params).id);
    await priceOverrideService.remove(id, userId);
    return ok("Price override deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

