-- Preserve token history while preventing a superseded token from being consumed.
ALTER TABLE verification_tokens ADD COLUMN invalidated_at timestamptz;
ALTER TABLE verification_tokens ADD CONSTRAINT verification_token_invalidation
    CHECK (invalidated_at IS NULL OR invalidated_at >= created_at);
CREATE INDEX verification_tokens_pending_idx ON verification_tokens (user_id, purpose)
    WHERE used_at IS NULL AND invalidated_at IS NULL;

-- Durable fixed-window counters work across horizontally scaled API instances.
CREATE TABLE registration_rate_limits (
    scope varchar(40) NOT NULL,
    subject_hash char(64) NOT NULL CHECK (subject_hash ~ '^[0-9a-f]{64}$'),
    window_start timestamptz NOT NULL,
    hits integer NOT NULL CHECK (hits > 0),
    PRIMARY KEY (scope, subject_hash, window_start)
);
CREATE INDEX registration_rate_limits_age_idx ON registration_rate_limits (window_start);
