import { z } from "zod";

export const bookingIdSchema = z.coerce
  .number()
  .int("Invalid booking id")
  .positive("Invalid booking id");

export const createBookingSchema = z.object({
  slot_id: z.coerce.number().int().positive("slot_id is required"),
  user_name: z.string().trim().min(2, "Name must be at least 2 characters"),
  phone_number: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Please enter a valid 10-digit Indian mobile number"),
  payment_type: z.enum(["advance", "full"]).default("full"),
});

export const listBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  court_id: z.coerce.number().int().positive().optional(),
  booking_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "booking_date must be YYYY-MM-DD")
    .optional(),
  booking_status: z
    .enum(["Confirmed", "Pending", "Cancelled", "Completed"])
    .optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;

