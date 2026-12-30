-- Only ADMIN receives these account-management capabilities.
INSERT INTO role_permissions (role,permission) VALUES
 ('ADMIN','account:read'), ('ADMIN','account:suspend'), ('ADMIN','account:reinstate'),
 ('ADMIN','staff:grant'), ('ADMIN','staff:remove')
ON CONFLICT DO NOTHING;

ALTER TABLE security_audit_events DROP CONSTRAINT security_audit_events_event_type_check;
ALTER TABLE security_audit_events ADD CONSTRAINT security_audit_events_event_type_check CHECK (event_type IN (
    'STAFF_LOGIN_SUCCEEDED','STAFF_LOGIN_DENIED','PASSWORD_RESET','PASSWORD_CHANGED','SESSION_REVOKED',
    'ACCOUNT_SUSPENDED','ACCOUNT_REINSTATED','STAFF_ROLE_GRANTED','STAFF_ROLE_REMOVED'));
ALTER TABLE security_audit_events ADD COLUMN actor_user_id uuid REFERENCES users(id);
ALTER TABLE security_audit_events ADD COLUMN affected_role varchar(32);
ALTER TABLE security_audit_events ADD COLUMN reason_code varchar(32);
ALTER TABLE security_audit_events ADD CONSTRAINT security_audit_admin_fields CHECK (
    (event_type IN ('ACCOUNT_SUSPENDED','ACCOUNT_REINSTATED') AND actor_user_id IS NOT NULL
        AND actor_user_id <> user_id AND affected_role IS NULL AND reason_code IS NOT NULL
        AND reason_code IN ('POLICY_VIOLATION','ACCOUNT_SECURITY','USER_REQUEST','REVIEW_COMPLETED'))
    OR (event_type IN ('STAFF_ROLE_GRANTED','STAFF_ROLE_REMOVED') AND actor_user_id IS NOT NULL
        AND actor_user_id <> user_id AND affected_role IS NOT NULL
        AND affected_role IN ('TEACHER_REVIEWER','MODERATOR','SUPPORT','AUDITOR') AND reason_code IS NULL)
    OR (event_type NOT IN ('ACCOUNT_SUSPENDED','ACCOUNT_REINSTATED','STAFF_ROLE_GRANTED','STAFF_ROLE_REMOVED')
        AND actor_user_id IS NULL AND affected_role IS NULL AND reason_code IS NULL)
);
