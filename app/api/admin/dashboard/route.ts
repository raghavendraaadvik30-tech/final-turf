import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin } from "@/server/lib/guards";
import { dashboardQuerySchema } from "@/server/modules/dashboard/dashboard.schema";
import { dashboardService } from "@/server/modules/dashboard/dashboard.service";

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

