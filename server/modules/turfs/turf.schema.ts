import { z } from "zod";

// Indian-style phone: optional +, then 10 to 15 digits.
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;

// Validates the :id from the URL (turf_id is a UUID)
export const turfIdSchema = z.uuid("Invalid turf id");

// Request body for POST /api/turfs
export const createTurfSchema = z.object({
  email: z
    .string("email is required")
    .trim()
    .toLowerCase()
    .max(255, "email must be at most 255 characters")
    .pipe(z.email("Invalid email address")),

  contact_number: z
    .string("contact_number is required")
    .trim()
    .regex(PHONE_REGEX, "contact_number must be 10 to 15 digits"),

  location: z
    .string("location is required")
    .trim()
    .min(1, "location is required")
    .max(255, "location must be at most 255 characters"),
});

// PUT replaces all fields, so same rules as create
export const updateTurfSchema = createTurfSchema;

// Request body for PATCH /api/turfs/:id (all fields optional, but body cannot be empty)
export const patchTurfSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(255, "email must be at most 255 characters")
      .pipe(z.email("Invalid email address"))
      .optional(),

    contact_number: z
      .string()
      .trim()
      .regex(PHONE_REGEX, "contact_number must be 10 to 15 digits")
      .optional(),

    location: z
      .string()
      .trim()
      .min(1, "location must not be empty")
      .max(255, "location must be at most 255 characters")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Request body cannot be empty",
  });

// Query params for GET /api/turfs
export const listTurfsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().default(""), // searches location, email, or contact_number
  // enum = whitelist, so only these columns can be used in ORDER BY
  sort_by: z
    .enum(["location", "email", "contact_number", "created_at", "updated_at"])
    .default("created_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateTurfInput = z.infer<typeof createTurfSchema>;
export type UpdateTurfInput = z.infer<typeof updateTurfSchema>;
export type PatchTurfInput = z.infer<typeof patchTurfSchema>;
export type ListTurfsQuery = z.infer<typeof listTurfsQuerySchema>;
