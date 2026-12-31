-- A staging profile can only reference a matching approved review of its own application.
ALTER TABLE teacher_application_reviews ADD CONSTRAINT teacher_reviews_activation_reference
    UNIQUE (id, application_id, applicant_user_id, decision);

CREATE TABLE teacher_profiles (
    id uuid PRIMARY KEY,
    application_id uuid NOT NULL UNIQUE,
    teacher_user_id uuid NOT NULL UNIQUE,
    review_id uuid NOT NULL UNIQUE,
    review_decision varchar(20) NOT NULL DEFAULT 'APPROVED' CHECK (review_decision = 'APPROVED'),
    synthetic_only boolean NOT NULL DEFAULT true CHECK (synthetic_only),
    status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','REVOKED')),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    display_name varchar(120) NOT NULL CHECK (btrim(display_name) <> ''),
    activated_by uuid NOT NULL REFERENCES users(id),
    activated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_by uuid REFERENCES users(id),
    revoked_at timestamptz,
    revocation_reason varchar(40),
    FOREIGN KEY (application_id, teacher_user_id) REFERENCES teacher_applications(id, applicant_user_id),
    FOREIGN KEY (review_id, application_id, teacher_user_id, review_decision)
        REFERENCES teacher_application_reviews(id, application_id, applicant_user_id, decision),
    CHECK (activated_by <> teacher_user_id),
    CHECK ((status = 'ACTIVE' AND revoked_by IS NULL AND revoked_at IS NULL AND revocation_reason IS NULL)
        OR (status = 'REVOKED' AND revoked_by IS NOT NULL AND revoked_by <> teacher_user_id
            AND revoked_at IS NOT NULL AND revoked_at >= activated_at AND revocation_reason IS NOT NULL
            AND revocation_reason IN ('ELIGIBILITY_LOST','POLICY_VIOLATION','USER_REQUEST','REVIEW_REQUIRED')))
);

INSERT INTO role_permissions (role,permission) VALUES
    ('ADMIN','teacher:activate'), ('TEACHER','teacher:profile:read') ON CONFLICT DO NOTHING;

ALTER TABLE security_audit_events DROP CONSTRAINT security_audit_events_event_type_check;
ALTER TABLE security_audit_events ADD CONSTRAINT security_audit_events_event_type_check CHECK (event_type IN (
    'STAFF_LOGIN_SUCCEEDED','STAFF_LOGIN_DENIED','PASSWORD_RESET','PASSWORD_CHANGED','SESSION_REVOKED',
    'ACCOUNT_SUSPENDED','ACCOUNT_REINSTATED','STAFF_ROLE_GRANTED','STAFF_ROLE_REMOVED',
    'AGE_BAND_DECLARED','GUARDIAN_LINK_REQUESTED','GUARDIAN_LINK_REVOKED',
    'GUARDIAN_REVIEW_REQUESTED','GUARDIAN_REVIEW_STAGED','GUARDIAN_REVIEW_REJECTED','GUARDIAN_REVIEW_WITHDRAWN',
    'TEACHER_APPLICATION_APPROVED','TEACHER_APPLICATION_REJECTED','TEACHER_ACTIVATED','TEACHER_ACTIVATION_REVOKED'));
