CREATE TABLE turf_operating_hours (
    operating_hours_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    turf_id UUID NOT NULL
        REFERENCES turfs(turf_id) ON DELETE CASCADE,

    day_of_week SMALLINT NOT NULL
        CHECK (day_of_week BETWEEN 0 AND 6),

    opening_time TIME NOT NULL,

    closing_time TIME NOT NULL,

    is_open BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT valid_operating_hours
        CHECK (opening_time <> closing_time),

    CONSTRAINT unique_turf_day
        UNIQUE (turf_id, day_of_week)
);

