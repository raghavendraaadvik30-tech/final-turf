import { z } from "zod";

// Reusable field rules ------------------------------------------------------

// Real calendar date in YYYY-MM-DD format ("2026-02-30" is rejected)
const dateField = (field: string) =>
  z
    .string(`${field} is required`)
    .trim()
    .pipe(z.iso.date(`${field} must be a valid date in YYYY-MM-DD format`));

// 24-hour time like "06:00" or "23:30"
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const timeField = (field: string) =>
  z
    .string(`${field} is required`)
    .trim()
    .regex(TIME_REGEX, `${field} must be in HH:MM (24-hour) format`);

const isBlockedField = z.boolean("is_blocked must be true or false");

// Optional text: trimmed, and an empty string or null both become null.
// When the field is missing (undefined) it stays undefined, which is
// exactly what PATCH needs ("not sent" is different from "set to null").
const reasonField = z
  .string("reason must be text")
  .trim()
  .max(5000, "reason must be at most 5000 characters")
  .nullable()
  .transform((value) => (value === "" ? null : value));

// Same rule as the DB CHECK (end_time > start_time).
// "HH:MM" strings can be compared directly (alphabetical order = time order).
// A slot cannot cross midnight. For that, create two slots.
function endIsAfterStart(data: { start_time: string; end_time: string }) {
  return data.end_time > data.start_time;
}
const END_AFTER_START_ERROR = {
  message: "end_time must be after start_time",
  path: ["end_time"],
};

// Validates the :id from the URL. coerce converts "5" (string) to 5 (number).
export const blockedSlotIdSchema = z.coerce
  .number()
  .int("Invalid blocked slot id")
  .positive("Invalid blocked slot id");

// Request body for POST /api/blocked-slots -----------------------------------
// created_by is NOT accepted here. The server sets it from the logged-in admin.
export const createBlockedSlotSchema = z
  .object({
    turf_id: z.uuid("Invalid turf id"),
    blocked_date: dateField("blocked_date"),
    start_time: timeField("start_time"),
    end_time: timeField("end_time"),
    reason: reasonField.optional().transform((value) => value ?? null),
    is_blocked: isBlockedField.default(true), // defaults to true when not sent
  })
  .refine(endIsAfterStart, END_AFTER_START_ERROR);

// PUT replaces the whole record, so date and times are required.
// A missing reason becomes null and a missing is_blocked becomes true.
// strictObject rejects unknown keys, so sending turf_id here gives a clear 400 error:
// a slot can never be moved to another turf.
export const updateBlockedSlotSchema = z
  .strictObject({
    blocked_date: dateField("blocked_date"),
    start_time: timeField("start_time"),
    end_time: timeField("end_time"),
    reason: reasonField.optional().transform((value) => value ?? null),
    is_blocked: isBlockedField.default(true),
  })
  .refine(endIsAfterStart, END_AFTER_START_ERROR);

// PATCH updates only the fields that are sent, so every field is optional.
// Send "reason": null to clear the reason.
// An empty body {} makes no sense, so we reject it.
// (If only one time is sent, the service compares it with the saved time.)
export const patchBlockedSlotSchema = z
  .strictObject({
    blocked_date: dateField("blocked_date").optional(),
    start_time: timeField("start_time").optional(),
    end_time: timeField("end_time").optional(),
    reason: reasonField.optional(),
    is_blocked: isBlockedField.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

// Query params for GET /api/blocked-slots (all filters are optional) -----------
export const listBlockedSlotsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    turf_id: z.uuid("Invalid turf id").optional(),
    // Query strings are text. z.coerce.boolean() would turn "false" into true,
    // so we accept only "true" / "false" and convert manually.
    is_blocked: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    search: z.string().trim().default(""), // searches reason
    from_date: dateField("from_date").optional(), // blocked_date >= from_date
    to_date: dateField("to_date").optional(), // blocked_date <= to_date
    // enum = whitelist, so only these columns can be used in ORDER BY
    sort_by: z
      .enum([
        "blocked_slot_id",
        "blocked_date",
        "start_time",
        "end_time",
        "created_at",
        "updated_at",
      ])
      .default("blocked_date"),
    order: z.enum(["asc", "desc"]).default("asc"),
  })
  .refine(
    (query) =>
      !query.from_date || !query.to_date || query.from_date <= query.to_date,
    { message: "from_date cannot be after to_date", path: ["to_date"] },
  );

// TypeScript types generated from the schemas above
export type CreateBlockedSlotInput = z.infer<typeof createBlockedSlotSchema>;
export type UpdateBlockedSlotInput = z.infer<typeof updateBlockedSlotSchema>;
export type PatchBlockedSlotInput = z.infer<typeof patchBlockedSlotSchema>;
export type ListBlockedSlotsQuery = z.infer<typeof listBlockedSlotsQuerySchema>;

