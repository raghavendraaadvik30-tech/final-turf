-- 013_fix_bookings_payment_columns.sql
-- Aligns the bookings table with the application code:
--   * booking.repository.ts reads/writes bookings.payment_rejection_reason
--   * payment_type 'pay_at_turf' is accepted by the API (createBookingSchema)
--   * payment_status 'Rejected' is written when an admin rejects a booking
-- Without this migration every booking query fails ("column does not exist")
-- and pay-at-turf bookings / admin rejections violate CHECK constraints.
-- Idempotent: safe to run on databases that were already patched manually.

ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS payment_rejection_reason TEXT;

-- Widen payment_type to include pay_at_turf
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_payment_type_check;
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_booking_payment_type;
ALTER TABLE bookings
    ADD CONSTRAINT chk_booking_payment_type
    CHECK (payment_type IN ('advance', 'full', 'pay_at_turf'));

-- Widen payment_status to include Rejected
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_payment_status_check;
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_booking_payment_status;
ALTER TABLE bookings
    ADD CONSTRAINT chk_booking_payment_status
    CHECK (payment_status IN ('Pending', 'Advance Paid', 'Paid', 'Rejected', 'Refunded'));
