import { z } from "zod";

// Validates the :id from the URL. coerce converts "5" (string) to 5 (number).
export const userIdSchema = z.coerce
  .number()
  .int("Invalid user id")
  .positive("Invalid user id");

// Request body for POST /api/users
export const createUserSchema = z.object({
  clerk_id: z
    .string("clerk_id is required")
    .trim() // removes leading/trailing spaces BEFORE validation
    .min(1, "clerk_id is required") // so "   " becomes "" and fails here
    .max(255, "clerk_id must be at most 255 characters"), // matches VARCHAR(255)
});

// Request body for PUT /api/users/:id (same rules as create)
export const updateUserSchema = createUserSchema;

// Query params for GET /api/users. Defaults are applied when missing.
export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10), // max 100 per page
  search: z.string().trim().default(""),
  // enum = whitelist, so only these columns can be used in ORDER BY
  sort_by: z
    .enum(["user_id", "clerk_id", "created_at", "updated_at"])
    .default("created_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

// TypeScript types generated from the schemas above
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;