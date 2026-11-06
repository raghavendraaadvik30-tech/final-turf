import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createPriceRuleSchema,
  listPriceRulesQuerySchema,
} from "@/server/modules/price-rules/price-rule.schema";
import { priceRuleService } from "@/server/modules/price-rules/price-rule.service";

/**
 * @swagger
 * /api/price-rules:
 *   get:
 *     summary: List weekly price rules (logged-in users)
 *     tags: [Price Rules]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: court_id, schema: { type: integer } }
 *       - { in: query, name: sport_id, schema: { type: integer } }
 *       - { in: query, name: day_of_week, schema: { type: integer, minimum: 0, maximum: 6 }, description: 0 = Sunday ... 6 = Saturday }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [rule_id, day_of_week, start_time, price, created_at, updated_at], default: start_time }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: asc }
 *     responses:
 *       200: { description: Price rules fetched successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *   post:
 *     summary: Create a price rule (Admin only)
 *     description: day_of_week null (or missing) means the rule applies to every day.
 *     tags: [Price Rules]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [court_id, start_time, price]
 *             properties:
 *               court_id: { type: integer, example: 1 }
 *               day_of_week: { type: integer, nullable: true, minimum: 0, maximum: 6, example: 6 }
 *               start_time: { type: string, example: "18:00", description: Must be on the hour }
 *               price: { type: number, example: 600 }
 *     responses:
 *       201: { description: Price rule created successfully }
 *       400: { description: Validation failed }
 *       403: { description: Forbidden }
 *       404: { description: Court not found }
 *       409: { description: Price rule already exists for this court, day and time }
 */
export async function GET(req: NextRequest) {
  try {
    // Any logged-in user can view price rules (prices are public information)
    await requireAuth();

    // Read the URL query and validate it (defaults applied)
    const query = listPriceRulesQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await priceRuleService.list(query);
    return ok("Price rules fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only admins can create price rules. userId here is the Clerk id.
    const { userId } = await requireAdmin();

    const body = createPriceRuleSchema.parse(await req.json());

    const rule = await priceRuleService.create(body, userId);
    return created("Price rule created successfully", rule);
  } catch (error) {
    return handleApiError(error);
  }
}

