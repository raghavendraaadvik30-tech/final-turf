import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { dashboardQuerySchema } from "@/server/modules/dashboard/dashboard.schema";
import { dashboardService } from "@/server/modules/dashboard/dashboard.service";

/**
 * @swagger
 * /api/admin/dashboard:
 *   get:
 *     summary: Fetch real-time dashboard analytics, KPI metrics, daily trend, and sports breakdown
 *     tags: [Admin - Dashboard]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: "Start date (YYYY-MM-DD). Defaults to 6 days ago."
 *         example: "2026-11-04"
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: "End date (YYYY-MM-DD). Defaults to today."
 *         example: "2026-11-10"
 *     responses:
 *       200:
 *         description: Dashboard KPIs and charts fetched successfully
 *       400:
 *         description: Validation failed (e.g. from > to)
 *       403:
 *         description: Forbidden - Admin access required
 */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();

    const searchParams = Object.fromEntries(req.nextUrl.searchParams);
    const query = dashboardQuerySchema.parse(searchParams);

    const data = await dashboardService.getDashboardData(query);
    return ok("Admin dashboard analytics fetched successfully", data);
  } catch (error) {
    return handleApiError(error);
  }
}

