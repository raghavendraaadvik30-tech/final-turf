import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createCourtSchema,
  listCourtsQuerySchema,
} from "@/server/modules/courts/court.schema";
import { courtService } from "@/server/modules/courts/court.service";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();

    const query = listCourtsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await courtService.list(query);
    return ok("Courts fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();

    const body = createCourtSchema.parse(await req.json());

    const court = await courtService.create(body);
    return created("Court created successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}
