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

