INSERT INTO users (clerk_id)
VALUES
    ('user_test_001'),
    ('user_test_002')
ON CONFLICT (clerk_id) DO NOTHING;