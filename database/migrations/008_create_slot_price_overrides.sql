-- 2. Specific date price overrides
CREATE TABLE slot_price_overrides (
    override_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    court_id BIGINT NOT NULL
        REFERENCES turf_courts(court_id) ON DELETE CASCADE,

    slot_date DATE NOT NULL,

    start_time TIME NOT NULL,

    price NUMERIC(10,2) NOT NULL
        CHECK (price >= 0),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    created_by BIGINT
        REFERENCES users(user_id) ON DELETE SET NULL,

    CONSTRAINT uq_override
        UNIQUE (court_id, slot_date, start_time)
);

