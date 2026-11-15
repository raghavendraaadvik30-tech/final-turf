-- 3. Actual bookable time slots
CREATE TABLE court_time_slots (
    slot_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    court_id BIGINT NOT NULL
        REFERENCES turf_courts(court_id) ON DELETE CASCADE,

    slot_date DATE NOT NULL,

    start_time TIME NOT NULL,

    end_time TIME NOT NULL,

    amount NUMERIC(10,2) NOT NULL DEFAULT 0
        CHECK (amount >= 0),

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    blocked_reason TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT valid_slot_time
        CHECK (end_time > start_time),

    CONSTRAINT unique_court_date_time
        UNIQUE (court_id, slot_date, start_time)
);

