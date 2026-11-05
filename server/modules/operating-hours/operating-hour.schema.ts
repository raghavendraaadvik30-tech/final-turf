import { z } from "zod";

// Reusable field rules ------------------------------------------------------

// 24-hour time like "06:00" or "23:30"
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const timeField = (field: string) =>
  z
    .string(`${field} is required`)
    .trim()
    .regex(TIME_REGEX, `${field} must be in HH:MM (24-hour) format`);

// Matches the DB CHECK (day_of_week BETWEEN 0 AND 6)
const dayOfWeekField = z
  .number("day_of_week is required")
  .int("day_of_week must be an integer")
  .min(0, "day_of_week must be between 0 (Sunday) and 6 (Saturday)")
  .max(6, "day_of_week must be between 0 (Sunday) and 6 (Saturday)");

const isOpenField = z.boolean("is_open must be true or false");

// Same rule as the DB CHECK (opening_time <> closing_time).
// Overnight timing like 18:00 to 02:00 is allowed.
function timesAreDifferent(data: { opening_time: string; closing_time: string }) {
  return data.opening_time !== data.closing_time;
}
const SAME_TIME_ERROR = {
  message: "opening_time and closing_time cannot be the same",
  path: ["closing_time"],
};

// Validates the :id from the URL. coerce converts "5" (string) to 5 (number).
export const operatingHourIdSchema = z.coerce
  .number()
  .int("Invalid operating hours id")
  .positive("Invalid operating hours id");

// Request body for POST /api/operating-hours ---------------------------------
export const createOperatingHourSchema = z
  .object({
    turf_id: z.uuid("Invalid turf id"),
    day_of_week: dayOfWeekField,
    opening_time: timeField("opening_time"),
    closing_time: timeField("closing_time"),
    is_open: isOpenField.default(true), // defaults to true when not sent
  })
  .refine(timesAreDifferent, SAME_TIME_ERROR);

// PUT replaces the whole record, so all fields are required (is_open defaults to true).
// strictObject rejects unknown keys, so sending turf_id here gives a clear 400 error:
// a row can never be moved to another turf.
export const updateOperatingHourSchema = z
  .strictObject({
    day_of_week: dayOfWeekField,
    opening_time: timeField("opening_time"),
    closing_time: timeField("closing_time"),
    is_open: isOpenField.default(true),
  })
  .refine(timesAreDifferent, SAME_TIME_ERROR);

// PATCH updates only the fields that are sent, so every field is optional.
// An empty body {} makes no sense, so we reject it.
// (If only one time is sent, the service compares it with the saved time.)
export const patchOperatingHourSchema = z
  .strictObject({
    day_of_week: dayOfWeekField.optional(),
    opening_time: timeField("opening_time").optional(),
    closing_time: timeField("closing_time").optional(),
    is_open: isOpenField.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

// Query params for GET /api/operating-hours (all filters are optional) ---------
export const listOperatingHoursQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  turf_id: z.uuid("Invalid turf id").optional(),
  day_of_week: z.coerce.number().int().min(0).max(6).optional(),
  // Query strings are text. z.coerce.boolean() would turn "false" into true,
  // so we accept only "true" / "false" and convert manually.
  is_open: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  // enum = whitelist, so only these columns can be used in ORDER BY
  sort_by: z
    .enum([
      "operating_hours_id",
      "day_of_week",
      "opening_time",
      "closing_time",
      "created_at",
      "updated_at",
    ])
    .default("day_of_week"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

// TypeScript types generated from the schemas above
export type CreateOperatingHourInput = z.infer<typeof createOperatingHourSchema>;
export type UpdateOperatingHourInput = z.infer<typeof updateOperatingHourSchema>;
export type PatchOperatingHourInput = z.infer<typeof patchOperatingHourSchema>;
export type ListOperatingHoursQuery = z.infer<
  typeof listOperatingHoursQuerySchema
>;

