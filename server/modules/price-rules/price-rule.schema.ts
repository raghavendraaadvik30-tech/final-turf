import { z } from "zod";

// Reusable field rules ------------------------------------------------------

const courtIdField = z
  .number("court_id is required")
  .int("court_id must be an integer")
  .positive("court_id must be a positive number");

const DAY_ERROR =
  "day_of_week must be between 0 (Sunday) and 6 (Saturday), or null for every day";

// 0 = Sunday ... 6 = Saturday. null means "every day".
const dayOfWeekField = z
  .number("day_of_week must be a number or null")
  .int(DAY_ERROR)
  .min(0, DAY_ERROR)
  .max(6, DAY_ERROR)
  .nullable();

// Bookings are 1-hour slots that start on the hour, so rules also start on the hour
const startTimeField = z
  .string("start_time is required")
  .trim()
  .regex(
    /^([01]\d|2[0-3]):00$/,
    "start_time must be on the hour in HH:00 format (for example 18:00)",
  );

// NUMERIC(10,2) -> max 8 digits before the decimal point and 2 after it.
const priceField = z
  .number("price is required")
  .min(0, "price cannot be negative")
  .max(99_999_999.99, "price is too large")
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
    message: "price can have at most 2 decimal places",
  });

// Validates the :id from the URL. coerce converts "5" (string) to 5 (number).
export const priceRuleIdSchema = z.coerce
  .number()
  .int("Invalid price rule id")
  .positive("Invalid price rule id");

// Request body for POST /api/price-rules -------------------------------------
// day_of_week is optional: missing or null means "every day".
export const createPriceRuleSchema = z.object({
  court_id: courtIdField,
  day_of_week: dayOfWeekField.optional().transform((value) => value ?? null),
  start_time: startTimeField,
  price: priceField,
});

// PUT replaces the whole record, so start_time and price are required
// (a missing day_of_week becomes null = every day).
// strictObject rejects unknown keys, so sending court_id here gives a clear 400 error:
// a rule can never be moved to another court.
export const updatePriceRuleSchema = z.strictObject({
  day_of_week: dayOfWeekField.optional().transform((value) => value ?? null),
  start_time: startTimeField,
  price: priceField,
});

// PATCH updates only the fields that are sent, so every field is optional.
// Send "day_of_week": null to make the rule apply to every day.
// An empty body {} makes no sense, so we reject it.
export const patchPriceRuleSchema = z
  .strictObject({
    day_of_week: dayOfWeekField.optional(),
    start_time: startTimeField.optional(),
    price: priceField.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

// Query params for GET /api/price-rules (all filters are optional) -------------
export const listPriceRulesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  court_id: z.coerce.number().int().positive().optional(),
  sport_id: z.coerce.number().int().positive().optional(),
  day_of_week: z.coerce.number().int().min(0).max(6).optional(),
  // enum = whitelist, so only these columns can be used in ORDER BY
  sort_by: z
    .enum(["rule_id", "day_of_week", "start_time", "price", "created_at", "updated_at"])
    .default("start_time"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

export const bulkPriceRuleSchema = z.object({
  court_id: courtIdField,
  day_of_week: dayOfWeekField.optional().transform((value) => value ?? null),
  start_times: z.array(startTimeField).min(1, "At least one start_time is required").max(24),
  price: priceField,
});

// TypeScript types generated from the schemas above
export type CreatePriceRuleInput = z.infer<typeof createPriceRuleSchema>;
export type UpdatePriceRuleInput = z.infer<typeof updatePriceRuleSchema>;
export type PatchPriceRuleInput = z.infer<typeof patchPriceRuleSchema>;
export type ListPriceRulesQuery = z.infer<typeof listPriceRulesQuerySchema>;
export type BulkPriceRuleInput = z.infer<typeof bulkPriceRuleSchema>;

