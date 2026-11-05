CREATE TABLE turf_sports (
    turf_sport_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    turf_id UUID NOT NULL,

    sport_id BIGINT NOT NULL,

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_turf_sports_turf
        FOREIGN KEY (turf_id)
        REFERENCES turfs(turf_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_turf_sports_sport
        FOREIGN KEY (sport_id)
        REFERENCES sports(sport_id)
        ON DELETE RESTRICT,

    CONSTRAINT unique_turf_sport
        UNIQUE (turf_id, sport_id)
);

