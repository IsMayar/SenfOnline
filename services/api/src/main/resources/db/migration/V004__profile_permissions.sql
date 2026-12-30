-- A preference only; it does not alter account eligibility or privileges.
ALTER TABLE users ADD COLUMN theme_preference varchar(16) NOT NULL DEFAULT 'SYSTEM'
    CHECK (theme_preference IN ('SYSTEM', 'LIGHT', 'DARK'));

-- Every currently recognized role may manage its own profile. No privileged
-- administration, teaching, guardian or learning permission is granted here.
INSERT INTO role_permissions (role, permission)
SELECT roles.role, permissions.permission
FROM (VALUES ('STUDENT'), ('TEACHER'), ('GUARDIAN'), ('ADMIN'),
             ('TEACHER_REVIEWER'), ('MODERATOR'), ('SUPPORT'), ('AUDITOR')) AS roles(role)
CROSS JOIN (VALUES ('profile:read'), ('profile:write')) AS permissions(permission)
ON CONFLICT DO NOTHING;
