import { z } from "zod";

export const bookingIdSchema = z.coerce
  .number()
  .int("Invalid booking id")
  .positive("Invalid booking id");

export const createBookingSchema = z
  .object({
    slot_id: z.coerce.number().int().positive("slot_id is required"),
    user_name: z.string().trim().min(2, "Name must be at least 2 characters"),
    phone_number: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Please enter a valid 10-digit Indian mobile number"),
    payment_type: z.enum(["advance", "full", "pay_at_turf"]).default("full"),
    utr_number: z
      .string()
      .trim()
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.payment_type === "advance" || data.payment_type === "full") {
      if (!data.utr_number || !/^[0-9]{12}$/.test(data.utr_number.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "12-digit UPI UTR number is required for Advance and Full payments",
          path: ["utr_number"],
        });
      }
    }
  });

export const cancelBookingSchema = z.object({
  cancel_reason: z
    .string()
    .trim()
    .min(3, "Cancellation reason must be at least 3 characters")
    .default("Cancelled by customer"),
});

export const updateBookingStatusSchema = z.object({
  booking_status: z.enum(["Pending", "Confirmed", "Cancelled", "Completed"]),
});

export const verifyPaymentSchema = z.object({
  notes: z.string().optional(),
});

export const rejectPaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(2, "Rejection reason is required")
    .default("Invalid UTR / Transaction not found"),
});

export const collectPaymentSchema = z.object({
  amount_received: z.coerce
    .number()
    .positive("Amount received must be greater than 0")
    .optional(),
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
    .enum(["Pending", "Confirmed", "Cancelled", "Completed"])
    .optional(),
  payment_status: z
    .enum(["Pending", "Advance Paid", "Paid", "Rejected", "Refunded"])
    .optional(),
  search: z.string().trim().optional(),
  sort_by: z
    .enum([
      "booking_id",
      "booking_date",
      "start_time",
      "total_amount",
      "created_at",
    ])
    .default("booking_date"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type CancelBookingInput = z.infer<typeof cancelBookingSchema>;
export type UpdateBookingStatusInput = z.infer<typeof updateBookingStatusSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type RejectPaymentInput = z.infer<typeof rejectPaymentSchema>;
export type CollectPaymentInput = z.infer<typeof collectPaymentSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;
