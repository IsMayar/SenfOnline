-- Explicitly synthetic review request policy, not a production legal-consent policy.
CREATE TABLE guardian_consent_policies (
    version varchar(64) PRIMARY KEY,
    staging_only boolean NOT NULL CHECK (staging_only),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO guardian_consent_policies (version,staging_only) VALUES ('SENF-GUARDIAN-REQUEST-STAGING-V1', true);

CREATE TABLE guardian_consent_records (
    id uuid PRIMARY KEY,
    link_id uuid NOT NULL REFERENCES guardian_links(id),
    policy_version varchar(64) NOT NULL REFERENCES guardian_consent_policies(version),
    status varchar(32) NOT NULL DEFAULT 'PENDING_REVIEW'
        CHECK (status IN ('PENDING_REVIEW','REVIEWED_STAGING','REJECTED','WITHDRAWN')),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    requested_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_by uuid REFERENCES users(id),
    reviewed_at timestamptz,
    decision_code varchar(40),
    withdrawn_by uuid REFERENCES users(id),
    withdrawn_at timestamptz,
    UNIQUE (link_id, policy_version),
    CHECK ((reviewed_by IS NULL AND reviewed_at IS NULL AND decision_code IS NULL) OR
           (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND decision_code IS NOT NULL
            AND reviewed_at >= requested_at AND decision_code IN ('STAGING_REVIEW_COMPLETE','RELATIONSHIP_UNCONFIRMED','INELIGIBLE'))),
    CHECK ((withdrawn_by IS NULL AND withdrawn_at IS NULL) OR
           (withdrawn_by IS NOT NULL AND withdrawn_at IS NOT NULL AND withdrawn_at >= requested_at)),
    CHECK ((status = 'PENDING_REVIEW' AND reviewed_at IS NULL AND withdrawn_at IS NULL) OR
           (status = 'REVIEWED_STAGING' AND reviewed_at IS NOT NULL AND decision_code = 'STAGING_REVIEW_COMPLETE' AND withdrawn_at IS NULL) OR
           (status = 'REJECTED' AND reviewed_at IS NOT NULL AND decision_code IN ('RELATIONSHIP_UNCONFIRMED','INELIGIBLE') AND withdrawn_at IS NULL) OR
           (status = 'WITHDRAWN' AND withdrawn_at IS NOT NULL))
);
CREATE INDEX guardian_consent_status_idx ON guardian_consent_records(status,requested_at);

INSERT INTO role_permissions (role,permission) VALUES ('ADMIN','guardian:review') ON CONFLICT DO NOTHING;
ALTER TABLE security_audit_events DROP CONSTRAINT security_audit_events_event_type_check;
ALTER TABLE security_audit_events ADD CONSTRAINT security_audit_events_event_type_check CHECK (event_type IN (
    'STAFF_LOGIN_SUCCEEDED','STAFF_LOGIN_DENIED','PASSWORD_RESET','PASSWORD_CHANGED','SESSION_REVOKED',
    'ACCOUNT_SUSPENDED','ACCOUNT_REINSTATED','STAFF_ROLE_GRANTED','STAFF_ROLE_REMOVED',
    'AGE_BAND_DECLARED','GUARDIAN_LINK_REQUESTED','GUARDIAN_LINK_REVOKED',
    'GUARDIAN_REVIEW_REQUESTED','GUARDIAN_REVIEW_STAGED','GUARDIAN_REVIEW_REJECTED','GUARDIAN_REVIEW_WITHDRAWN'));
