import { requireAuth } from "@/server/lib/guards";
import { userService } from "@/server/modules/users/user.service";
import { handleApiError, ok } from "@/server/lib/api-response";

/**
 * @swagger
 * /api/users/me:
 *   get:
 *     summary: Get currently authenticated customer profile
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200: { description: User fetched successfully }
 *       401: { description: Unauthorized }
 *   delete:
 *     summary: Permanently delete currently authenticated user account
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200: { description: Account deleted successfully }
 *       401: { description: Unauthorized }
 */
export async function GET() {
  try {
    // Clerk gives the logged-in user's id; no id needed in the URL
    const { userId } = await requireAuth();

    // Find our DB row using that Clerk id
    const user = await userService.getByClerkId(userId);
    return ok("User fetched successfully", user);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  try {
    const { userId } = await requireAuth();
    const deleted = await userService.deleteMe(userId);
    return ok("Account deleted successfully", deleted);
  } catch (error) {
    return handleApiError(error);
  }
}