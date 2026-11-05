CREATE TABLE turfs (
    turf_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id BIGINT,

    email VARCHAR(255) NOT NULL,

    contact_number VARCHAR(20) NOT NULL,

    location VARCHAR(255) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_turfs_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);
