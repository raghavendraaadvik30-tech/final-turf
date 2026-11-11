import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/server/lib/guards";
import {
  createUserSchema,
  listUsersQuerySchema,
} from "@/server/modules/users/user.schema";
import { userService } from "@/server/modules/users/user.service";
import { created, handleApiError, ok } from "@/server/lib/api-response";
import { ForbiddenError } from "@/server/lib/errors";

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: List registered users (Admin only)
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 10 } }
 *       - { in: query, name: search, schema: { type: string } }
 *     responses:
 *       200: { description: Users fetched successfully }
 *       403: { description: Admin access required }
 *   post:
 *     summary: Register or sync a user
 *     tags: [Users]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [clerk_id]
 *             properties:
 *               clerk_id: { type: string, example: "user_2test123456" }
 *     responses:
 *       201: { description: User created successfully }
 */
export async function GET(req: NextRequest) {
  try {
    // 1. Only admins can see the full user list
    await requireAdmin();

    // 2. Read ?page=&limit=&search=... from the URL and validate (defaults applied)
    const query = listUsersQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams),
    );

    // 3. Fetch data and send the response
    const result = await userService.list(query);
    return ok("Users fetched successfully", result);
  } catch (error) {
    // Any error above is converted to a proper JSON response
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    // 1. Must be logged in
    const { userId, isAdmin } = await requireAuth();

    // 2. Validate body. clerk_id is trimmed automatically by the schema.
    const body = createUserSchema.parse(await req.json());

    // 3. A normal user can create ONLY their own record
    //    (clerk_id in body must match the logged-in Clerk id)
    if (!isAdmin && body.clerk_id !== userId) {
      throw new ForbiddenError("You can only create your own user");
    }

    // 4. Create and return 201
    const user = await userService.create(body);
    return created("User created successfully", user);
  } catch (error) {
    return handleApiError(error);
  }
}