import { z } from "zod";

const courtIdField = z
  .number("court_id is required")
  .int("court_id must be an integer")
  .positive("court_id must be a positive number");

const slotDateField = z
  .string("slot_date is required")
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "slot_date must be in YYYY-MM-DD format");

const startTimeField = z
  .string("start_time is required")
  .trim()
  .regex(
    /^([01]\d|2[0-3]):00$/,
    "start_time must be on the hour in HH:00 format (for example 18:00)",
  );

const priceField = z
  .number("price is required")
  .min(0, "price cannot be negative")
  .max(99_999_999.99, "price is too large")
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
    message: "price can have at most 2 decimal places",
  });

export const priceOverrideIdSchema = z.coerce
  .number()
  .int("Invalid price override id")
  .positive("Invalid price override id");

export const createPriceOverrideSchema = z.object({
  court_id: courtIdField,
  slot_date: slotDateField,
  start_time: startTimeField,
  price: priceField,
});

export const updatePriceOverrideSchema = z.strictObject({
  slot_date: slotDateField,
  start_time: startTimeField,
  price: priceField,
});

export const patchPriceOverrideSchema = z
  .strictObject({
    slot_date: slotDateField.optional(),
    start_time: startTimeField.optional(),
    price: priceField.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

export const listPriceOverridesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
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
  sort_by: z
    .enum(["override_id", "slot_date", "start_time", "price", "updated_at"])
    .default("slot_date"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

export type CreatePriceOverrideInput = z.infer<typeof createPriceOverrideSchema>;
export type UpdatePriceOverrideInput = z.infer<typeof updatePriceOverrideSchema>;
export type PatchPriceOverrideInput = z.infer<typeof patchPriceOverrideSchema>;
export type ListPriceOverridesQuery = z.infer<typeof listPriceOverridesQuerySchema>;

