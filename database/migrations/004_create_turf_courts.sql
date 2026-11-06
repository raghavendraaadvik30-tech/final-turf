CREATE TABLE turf_courts (
    court_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sport_id BIGINT NOT NULL,

    court_type VARCHAR(20) NOT NULL
        CHECK (court_type IN ('court1', 'court2', 'combined')),

    amount NUMERIC(10,2) NOT NULL
        CHECK (amount >= 0),

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_turf_courts_sport
        FOREIGN KEY (sport_id)
        REFERENCES sports(sport_id)
        ON DELETE RESTRICT,

    CONSTRAINT unique_sport_court_type
        UNIQUE (sport_id, court_type)
);
