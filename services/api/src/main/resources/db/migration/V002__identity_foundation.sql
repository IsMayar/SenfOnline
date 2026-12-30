-- Identity owns account state, roles, sessions, verification and guardian links.
-- Raw passwords and tokens must never be persisted here.
CREATE TABLE users (
    id uuid PRIMARY KEY,
    email_normalized varchar(320) NOT NULL UNIQUE,
    password_hash text NOT NULL CHECK (length(password_hash) > 0),
    display_name varchar(120) NOT NULL CHECK (length(trim(display_name)) > 0),
    status varchar(32) NOT NULL DEFAULT 'PENDING_VERIFICATION'
        CHECK (status IN ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DELETION_REQUESTED')),
    locale varchar(16) NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'fa-AF', 'ps-AF', 'ar')),
    time_zone varchar(64) NOT NULL DEFAULT 'UTC',
    eligibility_state varchar(32) NOT NULL DEFAULT 'PENDING'
        CHECK (eligibility_state IN ('PENDING', 'ELIGIBLE', 'GUARDIAN_REQUIRED', 'RESTRICTED')),
    email_verified_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    CHECK (email_normalized = trim(email_normalized) AND length(email_normalized) > 0),
    CHECK (status <> 'ACTIVE' OR email_verified_at IS NOT NULL),
    CHECK (email_verified_at IS NULL OR email_verified_at >= created_at),
    CHECK (updated_at >= created_at)
);

CREATE TABLE user_roles (
    user_id uuid NOT NULL REFERENCES users(id),
    role varchar(32) NOT NULL CHECK (role IN
        ('STUDENT', 'TEACHER', 'GUARDIAN', 'ADMIN', 'TEACHER_REVIEWER', 'MODERATOR', 'SUPPORT', 'AUDITOR')),
    assigned_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role)
);

-- Permission mappings are management-controlled; registration does not write these.
CREATE TABLE role_permissions (
    role varchar(32) NOT NULL CHECK (role IN
        ('STUDENT', 'TEACHER', 'GUARDIAN', 'ADMIN', 'TEACHER_REVIEWER', 'MODERATOR', 'SUPPORT', 'AUDITOR')),
    permission varchar(100) NOT NULL CHECK (length(trim(permission)) > 0),
    PRIMARY KEY (role, permission)
);

CREATE TABLE auth_sessions (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id),
    family_id uuid NOT NULL,
    refresh_token_hash char(64) NOT NULL UNIQUE CHECK (refresh_token_hash ~ '^[0-9a-f]{64}$'),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    replaced_by uuid UNIQUE,
    device_label varchar(120),
    UNIQUE (id, user_id, family_id),
    FOREIGN KEY (replaced_by, user_id, family_id) REFERENCES auth_sessions(id, user_id, family_id),
    CHECK (expires_at > created_at),
    CHECK (revoked_at IS NULL OR revoked_at >= created_at),
    CHECK (replaced_by IS NULL OR (replaced_by <> id AND revoked_at IS NOT NULL))
);
CREATE INDEX auth_sessions_user_idx ON auth_sessions (user_id, created_at DESC);
CREATE INDEX auth_sessions_family_idx ON auth_sessions (family_id);
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions (expires_at) WHERE revoked_at IS NULL;

CREATE TABLE verification_tokens (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id),
    purpose varchar(32) NOT NULL CHECK (purpose IN ('VERIFY_EMAIL', 'RESET_PASSWORD')),
    token_hash char(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at timestamptz NOT NULL,
    used_at timestamptz,
    attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    CHECK (expires_at > created_at),
    CHECK (used_at IS NULL OR (used_at >= created_at AND used_at < expires_at))
);
CREATE INDEX verification_tokens_user_purpose_idx ON verification_tokens (user_id, purpose, expires_at);

CREATE TABLE guardian_links (
    id uuid PRIMARY KEY,
    guardian_user_id uuid NOT NULL REFERENCES users(id),
    student_user_id uuid NOT NULL REFERENCES users(id),
    status varchar(32) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'VERIFIED', 'REJECTED', 'REVOKED')),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verified_at timestamptz,
    policy_version varchar(64),
    UNIQUE (guardian_user_id, student_user_id),
    CHECK (guardian_user_id <> student_user_id),
    CHECK (status <> 'VERIFIED' OR (verified_at IS NOT NULL AND policy_version IS NOT NULL)),
    CHECK (verified_at IS NULL OR verified_at >= created_at)
);
CREATE INDEX guardian_links_student_idx ON guardian_links (student_user_id, status);
