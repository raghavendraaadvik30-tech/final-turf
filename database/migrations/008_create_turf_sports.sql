CREATE TABLE turf_sports (
    turf_sport_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sport_id BIGINT NOT NULL,

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_turf_sports_sport
        FOREIGN KEY (sport_id)
        REFERENCES sports(sport_id)
        ON DELETE RESTRICT,

    CONSTRAINT unique_turf_sport
        UNIQUE (sport_id)
);
