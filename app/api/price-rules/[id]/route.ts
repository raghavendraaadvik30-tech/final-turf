import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  patchPriceRuleSchema,
  priceRuleIdSchema,
  updatePriceRuleSchema,
} from "@/server/modules/price-rules/price-rule.schema";
import { priceRuleService } from "@/server/modules/price-rules/price-rule.service";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/price-rules/{id}:
 *   get:
 *     summary: Get price rule by ID (logged-in users)
 *     tags: [Price Rules]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Price rule fetched successfully }
 *       400: { description: Invalid price rule id }
 *       404: { description: Price rule not found }
 *   put:
 *     summary: Replace price rule (Admin only)
 *     tags: [Price Rules]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [start_time, price]
 *             properties:
 *               day_of_week: { type: integer, nullable: true, minimum: 0, maximum: 6 }
 *               start_time: { type: string, example: "19:00" }
 *               price: { type: number, example: 650 }
 *     responses:
 *       200: { description: Price rule updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: Forbidden }
 *       404: { description: Price rule not found }
 *       409: { description: Price rule already exists for this court, day and time }
 *   patch:
 *     summary: Partially update price rule (Admin only)
 *     tags: [Price Rules]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               day_of_week: { type: integer, nullable: true, minimum: 0, maximum: 6, description: Send null for every day }
 *               start_time: { type: string, example: "19:00" }
 *               price: { type: number, example: 650 }
 *     responses:
 *       200: { description: Price rule updated successfully }
 *       400: { description: Validation failed }
 *       403: { description: Forbidden }
 *       404: { description: Price rule not found }
 *       409: { description: Price rule already exists for this court, day and time }
 *   delete:
 *     summary: Delete price rule (Admin only)
 *     tags: [Price Rules]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Price rule deleted successfully }
 *       403: { description: Forbidden }
 *       404: { description: Price rule not found }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = priceRuleIdSchema.parse((await params).id);
    const rule = await priceRuleService.getById(id);
    return ok("Price rule fetched successfully", rule);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = priceRuleIdSchema.parse((await params).id);
    const body = updatePriceRuleSchema.parse(await req.json());
    const rule = await priceRuleService.update(id, body, userId);
    return ok("Price rule updated successfully", rule);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = priceRuleIdSchema.parse((await params).id);
    const body = patchPriceRuleSchema.parse(await req.json());
    const rule = await priceRuleService.patch(id, body, userId);
    return ok("Price rule updated successfully", rule);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await requireAdmin();
    const id = priceRuleIdSchema.parse((await params).id);
    await priceRuleService.remove(id, userId);
    return ok("Price rule deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

