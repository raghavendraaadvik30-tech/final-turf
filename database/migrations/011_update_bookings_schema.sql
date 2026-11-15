-- 013_update_bookings_schema.sql
-- Add UTR tracking, cancellation tracking, and safety constraints to bookings

-- 1. Add missing columns to bookings
ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS utr_number VARCHAR(12),
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS cancel_reason TEXT;

-- 2. Add validation check constraints
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_booking_utr') THEN
        ALTER TABLE bookings
            ADD CONSTRAINT chk_booking_utr
            CHECK (utr_number IS NULL OR utr_number ~ '^[0-9]{12}$');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_paid_not_more_than_total') THEN
        ALTER TABLE bookings
            ADD CONSTRAINT chk_paid_not_more_than_total
            CHECK (amount_paid <= total_amount);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_booking_time') THEN
        ALTER TABLE bookings
            ADD CONSTRAINT chk_booking_time
            CHECK (end_time > start_time);
    END IF;
END $$;

-- 3. Replace rigid slot unique constraint with conditional unique index (allows re-booking of cancelled slots)
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS uq_booking_slot;
DROP INDEX IF EXISTS uq_active_booking_slot;
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_booking_slot
    ON bookings (slot_id)
    WHERE booking_status <> 'Cancelled';

-- 4. Unique UTR index (prevents duplicate UTR submission)
DROP INDEX IF EXISTS uq_booking_utr;
CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_utr
    ON bookings (utr_number)
    WHERE utr_number IS NOT NULL;

-- 5. Query performance indexes
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings (booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (booking_status);

