import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/server/lib/api-response";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  courtIdSchema,
  patchCourtSchema,
  updateCourtSchema,
} from "@/server/modules/courts/court.schema";
import { courtService } from "@/server/modules/courts/court.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAuth();
    const id = courtIdSchema.parse((await params).id);
    const court = await courtService.getById(id);
    return ok("Court fetched successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    const body = updateCourtSchema.parse(await req.json());
    const court = await courtService.update(id, body);
    return ok("Court updated successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    const body = patchCourtSchema.parse(await req.json());
    const court = await courtService.patch(id, body);
    return ok("Court updated successfully", court);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = courtIdSchema.parse((await params).id);
    await courtService.remove(id);
    return ok("Court deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}
