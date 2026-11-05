import { z } from "zod";

// Reusable field rules ------------------------------------------------------

const courtTypeField = z.enum(["single", "double", "both"], {
  error: "court_type must be single, double or both",
});

const sportIdField = z
  .number("sport_id is required")
  .int("sport_id must be an integer")
  .positive("sport_id must be a positive number");

// NUMERIC(10,2) -> max 8 digits before the decimal point and 2 after it.
// The refine checks that there are at most 2 decimal places (e.g. 200.50 is ok, 200.555 is not).
const amountField = z
  .number("amount is required")
  .min(0, "amount cannot be negative")
  .max(99_999_999.99, "amount is too large")
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
    message: "amount can have at most 2 decimal places",
  });

const isAvailableField = z.boolean("is_available must be true or false");

// Validates the :id from the URL. coerce converts "5" (string) to 5 (number).
export const courtIdSchema = z.coerce
  .number()
  .int("Invalid court id")
  .positive("Invalid court id");

// Request body for POST /api/courts ------------------------------------------
export const createCourtSchema = z.object({
  turf_id: z.uuid("Invalid turf id"),
  sport_id: sportIdField,
  court_type: courtTypeField,
  amount: amountField,
  is_available: isAvailableField.default(true), // defaults to true when not sent
});

// PUT replaces the whole record, so all fields are required (is_available defaults to true).
// strictObject rejects unknown keys, so sending turf_id here gives a clear 400 error:
// a court can never be moved to another turf.
export const updateCourtSchema = z.strictObject({
  sport_id: sportIdField,
  court_type: courtTypeField,
  amount: amountField,
  is_available: isAvailableField.default(true),
});

// PATCH updates only the fields that are sent, so every field is optional.
// An empty body {} makes no sense, so we reject it.
export const patchCourtSchema = z
  .strictObject({
    sport_id: sportIdField.optional(),
    court_type: courtTypeField.optional(),
    amount: amountField.optional(),
    is_available: isAvailableField.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

// Query params for GET /api/courts (all filters are optional) ------------------
export const listCourtsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  turf_id: z.uuid("Invalid turf id").optional(),
  sport_id: z.coerce.number().int().positive().optional(),
  court_type: courtTypeField.optional(),
  // Query strings are text. z.coerce.boolean() would turn "false" into true,
  // so we accept only "true" / "false" and convert manually.
  is_available: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  // enum = whitelist, so only these columns can be used in ORDER BY
  sort_by: z
    .enum([
      "court_id",
      "sport_name",
      "court_type",
      "amount",
      "created_at",
      "updated_at",
    ])
    .default("created_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

// TypeScript types generated from the schemas above
export type CreateCourtInput = z.infer<typeof createCourtSchema>;
export type UpdateCourtInput = z.infer<typeof updateCourtSchema>;
export type PatchCourtInput = z.infer<typeof patchCourtSchema>;
export type ListCourtsQuery = z.infer<typeof listCourtsQuerySchema>;

