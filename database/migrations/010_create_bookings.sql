-- 4. Customer bookings table linked to court_time_slots
CREATE TABLE IF NOT EXISTS bookings (
    booking_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    slot_id BIGINT NOT NULL
        REFERENCES court_time_slots(slot_id) ON DELETE RESTRICT,

    court_id BIGINT NOT NULL
        REFERENCES turf_courts(court_id) ON DELETE RESTRICT,

    user_id BIGINT
        REFERENCES users(user_id) ON DELETE SET NULL,

    user_name VARCHAR(100),

    phone_number VARCHAR(20),

    booking_date DATE NOT NULL,

    start_time TIME NOT NULL,

    end_time TIME NOT NULL,

    total_amount NUMERIC(10,2) NOT NULL
        CHECK (total_amount >= 0),

    amount_paid NUMERIC(10,2) NOT NULL DEFAULT 0
        CHECK (amount_paid >= 0),

    payment_type VARCHAR(20) NOT NULL DEFAULT 'full'
        CHECK (payment_type IN ('advance', 'full')),

    payment_status VARCHAR(20) NOT NULL DEFAULT 'Pending'
        CHECK (payment_status IN ('Pending', 'Advance Paid', 'Paid', 'Refunded')),

    booking_status VARCHAR(20) NOT NULL DEFAULT 'Confirmed'
        CHECK (booking_status IN ('Confirmed', 'Pending', 'Cancelled', 'Completed')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_booking_slot
        UNIQUE (slot_id)
);

