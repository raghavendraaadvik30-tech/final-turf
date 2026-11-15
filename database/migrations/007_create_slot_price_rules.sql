-- 1. Weekly recurring price rules
CREATE TABLE slot_price_rules (
    rule_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    court_id BIGINT NOT NULL
        REFERENCES turf_courts(court_id) ON DELETE CASCADE,

    day_of_week SMALLINT
        CHECK (day_of_week BETWEEN 0 AND 6),

    start_time TIME NOT NULL,

    price NUMERIC(10,2) NOT NULL
        CHECK (price >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX uq_price_rule
ON slot_price_rules (
    court_id,
    COALESCE(day_of_week, -1),
    start_time
);

