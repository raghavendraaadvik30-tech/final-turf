-- 012_add_slot_date_time_index.sql
-- Optimizes cross-court availability and conflict lookups for single physical turf

CREATE INDEX IF NOT EXISTS idx_court_time_slots_lookup
    ON court_time_slots (slot_date, start_time, court_id);

CREATE INDEX IF NOT EXISTS idx_bookings_active_lookup
    ON bookings (booking_date, start_time, court_id)
    WHERE booking_status <> 'Cancelled';

