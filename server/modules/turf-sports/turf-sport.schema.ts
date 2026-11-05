import { z } from "zod";

// Reusable field rules ------------------------------------------------------

const sportIdField = z
  .number("sport_id is required")
  .int("sport_id must be an integer")
  .positive("sport_id must be a positive number");

const isAvailableField = z.boolean("is_available must be true or false");

// Validates the :id from the URL. coerce converts "5" (string) to 5 (number).
export const turfSportIdSchema = z.coerce
  .number()
  .int("Invalid turf sport id")
  .positive("Invalid turf sport id");

// Request body for POST /api/turf-sports -------------------------------------
export const createTurfSportSchema = z.object({
  turf_id: z.uuid("Invalid turf id"),
  sport_id: sportIdField,
  is_available: isAvailableField.default(true), // defaults to true when not sent
});

// PUT replaces the whole record, so sport_id is required (is_available defaults to true).
// strictObject rejects unknown keys, so sending turf_id here gives a clear 400 error:
// a link can never be moved to another turf.
export const updateTurfSportSchema = z.strictObject({
  sport_id: sportIdField,
  is_available: isAvailableField.default(true),
});

// PATCH updates only the fields that are sent, so every field is optional.
// An empty body {} makes no sense, so we reject it.
export const patchTurfSportSchema = z
  .strictObject({
    sport_id: sportIdField.optional(),
    is_available: isAvailableField.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

// Query params for GET /api/turf-sports (all filters are optional) -------------
export const listTurfSportsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  turf_id: z.uuid("Invalid turf id").optional(),
  sport_id: z.coerce.number().int().positive().optional(),
  // Query strings are text. z.coerce.boolean() would turn "false" into true,
  // so we accept only "true" / "false" and convert manually.
  is_available: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  search: z.string().trim().default(""), // searches sport_name
  // enum = whitelist, so only these columns can be used in ORDER BY
  sort_by: z
    .enum(["turf_sport_id", "sport_name", "created_at"])
    .default("sport_name"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

// TypeScript types generated from the schemas above
export type CreateTurfSportInput = z.infer<typeof createTurfSportSchema>;
export type UpdateTurfSportInput = z.infer<typeof updateTurfSportSchema>;
export type PatchTurfSportInput = z.infer<typeof patchTurfSportSchema>;
export type ListTurfSportsQuery = z.infer<typeof listTurfSportsQuerySchema>;

