CREATE TABLE turf_closures (
    closure_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    turf_id UUID NOT NULL
        REFERENCES turfs(turf_id) ON DELETE CASCADE,

    closure_date DATE NOT NULL,

    closure_type VARCHAR(20) NOT NULL
        CHECK (
            closure_type IN ('Maintenance', 'Holiday')
        ),

    title VARCHAR(150) NOT NULL,

    description TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    created_by BIGINT REFERENCES users(user_id),

    CONSTRAINT unique_turf_closure_date
        UNIQUE (turf_id, closure_date)
);

