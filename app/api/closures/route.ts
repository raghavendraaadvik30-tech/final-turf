import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createClosureSchema,
  listClosuresQuerySchema,
} from "@/server/modules/closures/closure.schema";
import { closureService } from "@/server/modules/closures/closure.service";

/**
 * @swagger
 * /api/closures:
 *   get:
 *     summary: List closures (logged-in users)
 *     tags: [Closures]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10, maximum: 100 } }
 *       - { in: query, name: turf_id, schema: { type: string, format: uuid } }
 *       - { in: query, name: closure_type, schema: { type: string, enum: [Maintenance, Holiday] } }
 *       - { in: query, name: search, schema: { type: string }, description: Search by title }
 *       - { in: query, name: from_date, schema: { type: string, format: date }, description: "closure_date >= from_date (YYYY-MM-DD)" }
 *       - { in: query, name: to_date, schema: { type: string, format: date }, description: "closure_date <= to_date (YYYY-MM-DD)" }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [closure_id, closure_date, closure_type, title, created_at, updated_at], default: closure_date }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc], default: asc }
 *     responses:
 *       200: { description: Closures fetched successfully }
 *       400: { description: Validation failed }
 *       401: { description: Unauthorized }
 *   post:
 *     summary: Create closure (Admin and turf owner only)
 *     tags: [Closures]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [turf_id, closure_date, closure_type, title]
 *             properties:
 *               turf_id: { type: string, format: uuid }
 *               closure_date: { type: string, format: date, example: "2026-11-14" }
 *               closure_type: { type: string, enum: [Maintenance, Holiday], example: Holiday }
 *               title: { type: string, example: Diwali Holiday }
 *               description: { type: string, example: Turf is closed for the festival }
 *     responses:
 *       201: { description: Closure created successfully }
 *       400: { description: Validation failed }
 *       403: { description: You do not own this turf }
 *       404: { description: Turf not found }
 *       409: { description: Closure already exists on this date }
 */
export async function GET(req: NextRequest) {
  try {
    // Any logged-in user can view closures (customers need them while booking)
    await requireAuth();

    // Read the URL query and validate it (defaults applied)
    const query = listClosuresQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await closureService.list(query);
    return ok("Closures fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // Only admins can create closures. userId here is the Clerk id.
    const { userId } = await requireAdmin();

    const body = createClosureSchema.parse(await req.json());

    const closure = await closureService.create(body, userId);
    return created("Closure created successfully", closure);
  } catch (error) {
    return handleApiError(error);
  }
}

