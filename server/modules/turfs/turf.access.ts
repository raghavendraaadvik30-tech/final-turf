import { ForbiddenError, NotFoundError } from "@/server/lib/errors";
import { userService } from "@/server/modules/users/user.service";
import type { User } from "@/server/modules/users/user.types";
import { turfRepository } from "./turf.repository";

// Shared ownership check used by every module that belongs to a turf
// (courts, operating hours, closures, blocked slots...).
// Throws 404 if the admin or turf is missing, 403 if the turf is someone else's.
// Returns the owner (logged-in admin) so callers can use owner.user_id
// (for example to fill the created_by column).
export async function assertTurfOwner(
  turfId: string,
  clerkId: string,
): Promise<User> {
  const owner = await userService.getByClerkId(clerkId);
  const turf = await turfRepository.findById(turfId);

  if (!turf) throw new NotFoundError("Turf not found");
  if (turf.user_id !== owner.user_id) {
    throw new ForbiddenError("You do not own this turf");
  }

  return owner;
}
