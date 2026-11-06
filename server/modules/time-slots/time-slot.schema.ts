import { z } from "zod";

const courtIdField = z
  .number("court_id is required")
  .int("court_id must be an integer")
  .positive("court_id must be a positive number");

const slotDateField = z
  .string("slot_date is required")
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "slot_date must be in YYYY-MM-DD format");

const timeField = z
  .string("time is required")
  .trim()
  .regex(
    /^([01]\d|2[0-3]):[0-5]\d$/,
    "time must be in HH:MM format (for example 06:00 or 18:00)",
  );

const amountField = z
  .number("amount is required")
  .min(0, "amount cannot be negative")
  .max(99_999_999.99, "amount is too large")
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
    message: "amount can have at most 2 decimal places",
  });

export const timeSlotIdSchema = z.coerce
  .number()
  .int("Invalid time slot id")
  .positive("Invalid time slot id");

export const createTimeSlotSchema = z
  .object({
    court_id: courtIdField,
    slot_date: slotDateField,
    start_time: timeField,
    end_time: timeField,
    amount: amountField,
    is_available: z.boolean().default(true),
    blocked_reason: z.string().nullable().optional(),
  })
  .refine((data) => data.end_time > data.start_time, {
    message: "end_time must be later than start_time",
    path: ["end_time"],
  });

export const patchTimeSlotSchema = z
  .strictObject({
    amount: amountField.optional(),
    is_available: z.boolean().optional(),
    blocked_reason: z.string().nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

export const generateSlotsSchema = z.object({
  court_id: courtIdField,
  from_date: slotDateField,
  to_date: slotDateField,
  start_hour: z.coerce.number().int().min(0).max(23).default(6),
  end_hour: z.coerce.number().int().min(1).max(24).default(22),
});

export const listTimeSlotsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  court_id: z.coerce.number().int().positive().optional(),
  sport_id: z.coerce.number().int().positive().optional(),
  slot_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "slot_date must be YYYY-MM-DD")
    .optional(),
  from_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "from_date must be YYYY-MM-DD")
    .optional(),
  to_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "to_date must be YYYY-MM-DD")
    .optional(),
  is_available: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  sort_by: z
    .enum(["slot_id", "slot_date", "start_time", "amount", "created_at"])
    .default("start_time"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

export type CreateTimeSlotInput = z.infer<typeof createTimeSlotSchema>;
export type PatchTimeSlotInput = z.infer<typeof patchTimeSlotSchema>;
export type GenerateSlotsInput = z.infer<typeof generateSlotsSchema>;
export type ListTimeSlotsQuery = z.infer<typeof listTimeSlotsQuerySchema>;

