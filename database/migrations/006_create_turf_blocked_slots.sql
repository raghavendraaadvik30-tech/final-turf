CREATE TABLE turf_blocked_slots (
    blocked_slot_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    turf_id UUID NOT NULL
        REFERENCES turfs(turf_id) ON DELETE CASCADE,

    blocked_date DATE NOT NULL,

    start_time TIME NOT NULL,

    end_time TIME NOT NULL,

    reason TEXT,

    is_blocked BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    created_by BIGINT REFERENCES users(user_id),

    CONSTRAINT valid_blocked_slot
        CHECK (end_time > start_time)
);

