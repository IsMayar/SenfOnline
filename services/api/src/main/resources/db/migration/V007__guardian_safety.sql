-- Coarse self-declaration only; no exact date of birth or identity evidence.
ALTER TABLE users ADD COLUMN age_band varchar(16) NOT NULL DEFAULT 'UNKNOWN'
    CHECK (age_band IN ('UNKNOWN','UNDER_13','AGE_13_17','AGE_18_PLUS'));
ALTER TABLE users ADD COLUMN age_declared_at timestamptz;
ALTER TABLE users ADD CONSTRAINT users_age_declaration_check CHECK (
    (age_band = 'UNKNOWN' AND age_declared_at IS NULL)
    OR (age_band <> 'UNKNOWN' AND age_declared_at IS NOT NULL)
);

CREATE TABLE guardian_pairing_codes (
    id uuid PRIMARY KEY,
    student_user_id uuid NOT NULL REFERENCES users(id),
    token_hash char(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at timestamptz NOT NULL,
    used_at timestamptz,
    claimed_by uuid REFERENCES users(id),
    invalidated_at timestamptz,
    CHECK (expires_at > created_at),
    CHECK ((used_at IS NULL AND claimed_by IS NULL) OR
           (used_at IS NOT NULL AND claimed_by IS NOT NULL AND used_at >= created_at AND used_at < expires_at
            AND claimed_by <> student_user_id AND invalidated_at IS NULL)),
    CHECK (invalidated_at IS NULL OR invalidated_at >= created_at)
);
CREATE UNIQUE INDEX guardian_pairing_active_idx ON guardian_pairing_codes(student_user_id)
    WHERE used_at IS NULL AND invalidated_at IS NULL;
CREATE INDEX guardian_pairing_expiry_idx ON guardian_pairing_codes(expires_at);

ALTER TABLE guardian_links ADD COLUMN revoked_at timestamptz;
ALTER TABLE guardian_links ADD COLUMN revoked_by uuid REFERENCES users(id);
ALTER TABLE guardian_links ADD CONSTRAINT guardian_revocation_actor_check CHECK (
    (revoked_at IS NULL AND revoked_by IS NULL) OR
    (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND status = 'REVOKED'
     AND revoked_at >= created_at AND revoked_by IN (guardian_user_id, student_user_id))
);
CREATE INDEX guardian_links_guardian_idx ON guardian_links(guardian_user_id,status);

ALTER TABLE security_audit_events DROP CONSTRAINT security_audit_events_event_type_check;
ALTER TABLE security_audit_events ADD CONSTRAINT security_audit_events_event_type_check CHECK (event_type IN (
    'STAFF_LOGIN_SUCCEEDED','STAFF_LOGIN_DENIED','PASSWORD_RESET','PASSWORD_CHANGED','SESSION_REVOKED',
    'ACCOUNT_SUSPENDED','ACCOUNT_REINSTATED','STAFF_ROLE_GRANTED','STAFF_ROLE_REMOVED',
    'AGE_BAND_DECLARED','GUARDIAN_LINK_REQUESTED','GUARDIAN_LINK_REVOKED'));
