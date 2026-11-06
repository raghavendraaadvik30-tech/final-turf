import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createPriceOverrideSchema,
  listPriceOverridesQuerySchema,
} from "@/server/modules/price-overrides/price-override.schema";
import { priceOverrideService } from "@/server/modules/price-overrides/price-override.service";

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

