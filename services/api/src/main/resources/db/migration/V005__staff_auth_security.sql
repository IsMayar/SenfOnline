-- Enrolled staff factors are retained for historical session bindings.
CREATE TABLE staff_mfa_factors (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id),
    secret_nonce bytea NOT NULL CHECK (octet_length(secret_nonce) = 12),
    secret_ciphertext bytea NOT NULL CHECK (octet_length(secret_ciphertext) = 36),
    last_used_step bigint NOT NULL DEFAULT -1 CHECK (last_used_step >= -1),
    confirmed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at timestamptz,
    UNIQUE (id, user_id),
    CHECK (revoked_at IS NULL OR revoked_at >= confirmed_at)
);
CREATE UNIQUE INDEX staff_mfa_active_factor_idx ON staff_mfa_factors(user_id) WHERE revoked_at IS NULL;
ALTER TABLE auth_sessions ADD COLUMN mfa_factor_id uuid;
ALTER TABLE auth_sessions ADD CONSTRAINT auth_sessions_staff_factor
    FOREIGN KEY (mfa_factor_id, user_id) REFERENCES staff_mfa_factors(id, user_id);

-- Application writes only; no API for modifying or deleting audit events.
CREATE TABLE security_audit_events (
    id uuid PRIMARY KEY,
    event_type varchar(48) NOT NULL CHECK (event_type IN (
        'STAFF_LOGIN_SUCCEEDED', 'STAFF_LOGIN_DENIED', 'PASSWORD_RESET',
        'PASSWORD_CHANGED', 'SESSION_REVOKED')),
    user_id uuid NOT NULL REFERENCES users(id),
    occurred_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX security_audit_user_time_idx ON security_audit_events(user_id, occurred_at DESC);
