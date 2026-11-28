import { describe, expect, it } from "vitest";
import {
  bookingIdSchema,
  cancelBookingSchema,
  collectPaymentSchema,
  createBookingSchema,
  listBookingsQuerySchema,
  rejectPaymentSchema,
  updateBookingStatusSchema,
} from "@/server/modules/bookings/booking.schema";

const baseBooking = {
  slot_id: 204,
  user_name: "John Doe",
  phone_number: "9876543210",
  payment_type: "full",
  utr_number: "123456789012",
};

describe("bookingIdSchema", () => {
  it("coerces a numeric string to a number", () => {
    expect(bookingIdSchema.parse("42")).toBe(42);
  });

  it.each(["abc", "0", "-3", "1.5"])("rejects %s", (value) => {
    expect(bookingIdSchema.safeParse(value).success).toBe(false);
  });
});

describe("createBookingSchema", () => {
  it("accepts a valid full-payment booking", () => {
    const parsed = createBookingSchema.parse(baseBooking);
    expect(parsed.payment_type).toBe("full");
    expect(parsed.utr_number).toBe("123456789012");
  });

  it("defaults payment_type to 'full'", () => {
    const parsed = createBookingSchema.parse({ ...baseBooking, payment_type: undefined });
    expect(parsed.payment_type).toBe("full");
  });

  it("requires a name of at least 2 characters", () => {
    const res = createBookingSchema.safeParse({ ...baseBooking, user_name: "A" });
    expect(res.success).toBe(false);
  });

  it.each(["1234567890", "5876543210", "98765", "98765432100", "+919876543210"])(
    "rejects invalid Indian mobile number %s",
    (phone) => {
      expect(createBookingSchema.safeParse({ ...baseBooking, phone_number: phone }).success).toBe(
        false,
      );
    },
  );

  it.each(["6000000000", "7123456789", "8123456789", "9123456789"])(
    "accepts valid Indian mobile number %s",
    (phone) => {
      expect(createBookingSchema.safeParse({ ...baseBooking, phone_number: phone }).success).toBe(
        true,
      );
    },
  );

  it("requires a 12-digit UTR for advance payments", () => {
    const res = createBookingSchema.safeParse({
      ...baseBooking,
      payment_type: "advance",
      utr_number: undefined,
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0].path).toEqual(["utr_number"]);
    }
  });

  it.each(["12345", "12345678901", "1234567890123", "12345678901a"])(
    "rejects malformed UTR %s for full payment",
    (utr) => {
      expect(
        createBookingSchema.safeParse({ ...baseBooking, utr_number: utr }).success,
      ).toBe(false);
    },
  );

  it("does not require a UTR for pay_at_turf", () => {
    const res = createBookingSchema.safeParse({
      slot_id: 204,
      user_name: "John Doe",
      phone_number: "9876543210",
      payment_type: "pay_at_turf",
    });
    expect(res.success).toBe(true);
  });

  it("coerces a numeric string slot_id", () => {
    expect(createBookingSchema.parse({ ...baseBooking, slot_id: "204" }).slot_id).toBe(204);
  });
});

describe("cancelBookingSchema", () => {
  it("defaults the reason when none is given", () => {
    expect(cancelBookingSchema.parse({}).cancel_reason).toBe("Cancelled by customer");
  });

  it("rejects a reason shorter than 3 characters", () => {
    expect(cancelBookingSchema.safeParse({ cancel_reason: "no" }).success).toBe(false);
  });
});

describe("updateBookingStatusSchema", () => {
  it.each(["Pending", "Confirmed", "Cancelled", "Completed"])("accepts %s", (status) => {
    expect(updateBookingStatusSchema.safeParse({ booking_status: status }).success).toBe(true);
  });

  it("rejects an unknown status", () => {
    expect(updateBookingStatusSchema.safeParse({ booking_status: "Done" }).success).toBe(false);
  });
});

describe("rejectPaymentSchema", () => {
  it("defaults the rejection reason", () => {
    expect(rejectPaymentSchema.parse({}).reason).toBe("Invalid UTR / Transaction not found");
  });
});

describe("collectPaymentSchema", () => {
  it("accepts a positive amount", () => {
    expect(collectPaymentSchema.parse({ amount_received: "500" }).amount_received).toBe(500);
  });

  it("allows an omitted amount", () => {
    expect(collectPaymentSchema.parse({}).amount_received).toBeUndefined();
  });

  it("rejects a non-positive amount", () => {
    expect(collectPaymentSchema.safeParse({ amount_received: 0 }).success).toBe(false);
  });
});

describe("listBookingsQuerySchema", () => {
  it("applies defaults for page, limit, sort and order", () => {
    expect(listBookingsQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 20,
      sort_by: "booking_date",
      order: "desc",
    });
  });

  it("caps limit at 100", () => {
    expect(listBookingsQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
  });

  it("rejects an invalid booking_date format", () => {
    expect(listBookingsQuerySchema.safeParse({ booking_date: "01-12-2026" }).success).toBe(false);
  });

  it("rejects an invalid sort column", () => {
    expect(listBookingsQuerySchema.safeParse({ sort_by: "user_name" }).success).toBe(false);
  });
});
