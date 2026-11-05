import { z } from "zod";

// Reusable rule for sport_name:
// 1. trim removes leading/trailing spaces
// 2. min/max match the DB column VARCHAR(50)
// 3. transform collapses extra inner spaces: "Table   Tennis" -> "Table Tennis"
const sportNameField = z
  .string("sport_name is required")
  .trim()
  .min(1, "sport_name is required")
  .max(50, "sport_name must be at most 50 characters")
  .transform((value) => value.replace(/\s+/g, " "));

// Validates the :id from the URL. coerce converts "5" (string) to 5 (number).
export const sportIdSchema = z.coerce
  .number()
  .int("Invalid sport id")
  .positive("Invalid sport id");

// Request body for POST /api/sports
export const createSportSchema = z.object({
  sport_name: sportNameField,
});

// PUT replaces the whole record, so every field is required (same as create)
export const updateSportSchema = createSportSchema;

// PATCH updates only the fields that are sent, so every field is optional.
// But an empty body {} makes no sense, so we reject it.
export const patchSportSchema = createSportSchema
  .partial()
  .refine((data) => data.sport_name !== undefined, {
    message: "At least one field is required",
  });

// Query params for GET /api/sports. Defaults are applied when missing.
export const listSportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10), // max 100 per page
  search: z.string().trim().default(""), // searches sport_name
  // enum = whitelist, so only these columns can be used in ORDER BY
  sort_by: z.enum(["sport_id", "sport_name", "created_at"]).default("sport_name"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

// TypeScript types generated from the schemas above
export type CreateSportInput = z.infer<typeof createSportSchema>;
export type UpdateSportInput = z.infer<typeof updateSportSchema>;
export type PatchSportInput = z.infer<typeof patchSportSchema>;
export type ListSportsQuery = z.infer<typeof listSportsQuerySchema>;

