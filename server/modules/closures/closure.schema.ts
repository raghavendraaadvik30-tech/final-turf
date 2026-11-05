import { z } from "zod";

// Reusable field rules ------------------------------------------------------

// Real calendar date in YYYY-MM-DD format ("2026-02-30" is rejected)
const dateField = (field: string) =>
  z
    .string(`${field} is required`)
    .trim()
    .pipe(z.iso.date(`${field} must be a valid date in YYYY-MM-DD format`));

// Same values as the DB CHECK (closure_type IN ('Maintenance', 'Holiday')).
// Values are case-sensitive.
const closureTypeField = z.enum(["Maintenance", "Holiday"], {
  error: "closure_type must be Maintenance or Holiday",
});

const titleField = z
  .string("title is required")
  .trim()
  .min(1, "title is required")
  .max(150, "title must be at most 150 characters");

// Optional text: trimmed, and an empty string or null both become null.
// When the field is missing (undefined) it stays undefined, which is
// exactly what PATCH needs ("not sent" is different from "set to null").
const descriptionField = z
  .string("description must be text")
  .trim()
  .max(5000, "description must be at most 5000 characters")
  .nullable()
  .transform((value) => (value === "" ? null : value));

// Validates the :id from the URL. coerce converts "5" (string) to 5 (number).
export const closureIdSchema = z.coerce
  .number()
  .int("Invalid closure id")
  .positive("Invalid closure id");

// Request body for POST /api/closures ----------------------------------------
// created_by is NOT accepted here. The server sets it from the logged-in admin.
export const createClosureSchema = z.object({
  turf_id: z.uuid("Invalid turf id"),
  closure_date: dateField("closure_date"),
  closure_type: closureTypeField,
  title: titleField,
  description: descriptionField.optional().transform((value) => value ?? null),
});

// PUT replaces the whole record, so date, type and title are required.
// A missing description becomes null.
// strictObject rejects unknown keys, so sending turf_id here gives a clear 400 error:
// a closure can never be moved to another turf.
export const updateClosureSchema = z.strictObject({
  closure_date: dateField("closure_date"),
  closure_type: closureTypeField,
  title: titleField,
  description: descriptionField.optional().transform((value) => value ?? null),
});

// PATCH updates only the fields that are sent, so every field is optional.
// Send "description": null to clear the description.
// An empty body {} makes no sense, so we reject it.
export const patchClosureSchema = z
  .strictObject({
    closure_date: dateField("closure_date").optional(),
    closure_type: closureTypeField.optional(),
    title: titleField.optional(),
    description: descriptionField.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

// Query params for GET /api/closures (all filters are optional) ----------------
export const listClosuresQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    turf_id: z.uuid("Invalid turf id").optional(),
    closure_type: closureTypeField.optional(),
    search: z.string().trim().default(""), // searches title
    from_date: dateField("from_date").optional(), // closure_date >= from_date
    to_date: dateField("to_date").optional(), // closure_date <= to_date
    // enum = whitelist, so only these columns can be used in ORDER BY
    sort_by: z
      .enum([
        "closure_id",
        "closure_date",
        "closure_type",
        "title",
        "created_at",
        "updated_at",
      ])
      .default("closure_date"),
    order: z.enum(["asc", "desc"]).default("asc"),
  })
  // YYYY-MM-DD strings can be compared directly (alphabetical order = date order)
  .refine(
    (query) =>
      !query.from_date || !query.to_date || query.from_date <= query.to_date,
    { message: "from_date cannot be after to_date", path: ["to_date"] },
  );

// TypeScript types generated from the schemas above
export type CreateClosureInput = z.infer<typeof createClosureSchema>;
export type UpdateClosureInput = z.infer<typeof updateClosureSchema>;
export type PatchClosureInput = z.infer<typeof patchClosureSchema>;
export type ListClosuresQuery = z.infer<typeof listClosuresQuerySchema>;

