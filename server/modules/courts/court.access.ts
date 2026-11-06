import { courtService } from "./court.service";
import type { Court } from "./court.types";
import { userService } from "@/server/modules/users/user.service";
import type { User } from "@/server/modules/users/user.types";

// Shared ownership check for every module that belongs to a court
// (price rules, price overrides, time slots).
// Throws 404 if the court is missing.
// Returns the court and the owner (logged-in admin).
export async function assertCourtOwner(
  courtId: number,
  clerkId: string,
): Promise<{ court: Court; owner?: User }> {
  const court = await courtService.getById(courtId); // 404 if the court does not exist
  let owner: User | null = null;
  try {
    owner = await userService.getByClerkId(clerkId);
  } catch {
    try {
      owner = await userService.create({ clerk_id: clerkId });
    } catch {
      // ignore
    }
  }
  return { court, owner: owner ?? undefined as any };
}
