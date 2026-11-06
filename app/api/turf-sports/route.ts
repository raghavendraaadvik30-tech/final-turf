import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createTurfSportSchema,
  listTurfSportsQuerySchema,
} from "@/server/modules/turf-sports/turf-sport.schema";
import { turfSportService } from "@/server/modules/turf-sports/turf-sport.service";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();

    const query = listTurfSportsQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    const result = await turfSportService.list(query);
    return ok("Turf sports fetched successfully", result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();

    const body = createTurfSportSchema.parse(await req.json());

    const turfSport = await turfSportService.create(body);
    return created("Turf sport created successfully", turfSport);
  } catch (error) {
    return handleApiError(error);
  }
}
