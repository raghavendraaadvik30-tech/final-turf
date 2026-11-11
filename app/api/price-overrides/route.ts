import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createPriceOverrideSchema,
  listPriceOverridesQuerySchema,
} from "@/server/modules/price-overrides/price-override.schema";
import { priceOverrideService } from "@/server/modules/price-overrides/price-override.service";

/**
 * @swagger
 * /api/price-overrides:
 *   get:
 *     summary: List slot price overrides
 *     tags: [Price Overrides]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10 } }
 *       - { in: query, name: court_id, schema: { type: integer } }
 *       - { in: query, name: slot_date, schema: { type: string, format: date } }
 *     responses:
 *       200: { description: Overrides fetched successfully }
 *   post:
 *     summary: Create price override for specific date and time (Admin only)
 *     tags: [Price Overrides]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [court_id, slot_date, start_time, price]
 *             properties:
 *               court_id: { type: integer, example: 1 }
 *               slot_date: { type: string, format: date, example: "2026-11-20" }
 *               start_time: { type: string, example: "18:00:00" }
 *               price: { type: number, example: 1200 }
 *     responses:
 *       201: { description: Price override created successfully }
 *       403: { description: Admin access required }
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth();

    const query = listPriceOverridesQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await priceOverrideService.list(query);
    return ok("Price overrides fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();

    const body = createPriceOverrideSchema.parse(await req.json());

    const override = await priceOverrideService.create(body, userId);
    return created("Price override created successfully", override);
  } catch (error) {
    return handleApiError(error);
  }
}

