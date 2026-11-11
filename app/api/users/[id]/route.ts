import { NextRequest } from "next/server";
import { requireAdmin } from "@/server/lib/guards";
import {
  updateUserSchema,
  userIdSchema,
} from "@/server/modules/users/user.schema";
import { userService } from "@/server/modules/users/user.service";
import { handleApiError, ok } from "@/server/lib/api-response";

// In Next.js 15/16, route params come as a Promise, so we await them
type RouteContext = { params: Promise<{ id: string }> };

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Get user by ID (Admin only)
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: User fetched successfully }
 *       403: { description: Admin access required }
 *       404: { description: User not found }
 *   delete:
 *     summary: Delete user by ID (Admin only)
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: User deleted successfully }
 *       403: { description: Admin access required }
 *       404: { description: User not found }
 */
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin(); // admin only
    const id = userIdSchema.parse((await params).id); // "abc" -> 400 error
    const user = await userService.getById(id); // 404 if missing
    return ok("User fetched successfully", user);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = userIdSchema.parse((await params).id);
    const body = updateUserSchema.parse(await req.json()); // trimmed + validated
    const user = await userService.update(id, body);
    return ok("User updated successfully", user);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const id = userIdSchema.parse((await params).id);
    await userService.remove(id); // 404 if the user does not exist
    return ok("User deleted successfully");
  } catch (error) {
    return handleApiError(error);
  }
}