-- Private application data. Review outcomes do not grant roles or publish profiles.
CREATE TABLE teacher_applications (
    id uuid PRIMARY KEY,
    applicant_user_id uuid NOT NULL UNIQUE REFERENCES users(id),
    status varchar(20) NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT','SUBMITTED','APPROVED','REJECTED','WITHDRAWN')),
    version bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
    headline varchar(160),
    biography varchar(2000),
    qualifications_summary varchar(2000),
    years_experience integer CHECK (years_experience BETWEEN 0 AND 80),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at timestamptz,
    decided_at timestamptz,
    withdrawn_at timestamptz,
    UNIQUE (id, applicant_user_id),
    CHECK (updated_at >= created_at),
    CHECK (submitted_at IS NULL OR submitted_at >= created_at),
    CHECK (decided_at IS NULL OR decided_at >= submitted_at),
    CHECK (withdrawn_at IS NULL OR withdrawn_at >= created_at),
    CHECK (
        (status = 'DRAFT' AND submitted_at IS NULL AND decided_at IS NULL AND withdrawn_at IS NULL) OR
        (status = 'SUBMITTED' AND submitted_at IS NOT NULL AND decided_at IS NULL AND withdrawn_at IS NULL) OR
        (status IN ('APPROVED','REJECTED') AND submitted_at IS NOT NULL AND decided_at IS NOT NULL AND withdrawn_at IS NULL) OR
        (status = 'WITHDRAWN' AND decided_at IS NULL AND withdrawn_at IS NOT NULL
            AND (submitted_at IS NULL OR withdrawn_at >= submitted_at))
    ),
    CHECK (submitted_at IS NULL OR (
        headline IS NOT NULL AND btrim(headline) <> '' AND
        biography IS NOT NULL AND btrim(biography) <> '' AND
        qualifications_summary IS NOT NULL AND btrim(qualifications_summary) <> '' AND
        years_experience IS NOT NULL))
);
CREATE INDEX teacher_applications_review_queue_idx ON teacher_applications(status, submitted_at);

-- Free-text language and subject labels, not restricted to the UI languages.
CREATE TABLE teacher_application_subjects (
    application_id uuid NOT NULL REFERENCES teacher_applications(id) ON DELETE CASCADE,
    subject varchar(120) NOT NULL CHECK (btrim(subject) <> '' AND subject = btrim(subject)),
    PRIMARY KEY (application_id, subject)
);
CREATE UNIQUE INDEX teacher_application_subject_unique_idx
    ON teacher_application_subjects(application_id, lower(subject));

CREATE TABLE teacher_application_languages (
    application_id uuid NOT NULL REFERENCES teacher_applications(id) ON DELETE CASCADE,
    language varchar(120) NOT NULL CHECK (btrim(language) <> '' AND language = btrim(language)),
    PRIMARY KEY (application_id, language)
);
CREATE UNIQUE INDEX teacher_application_language_unique_idx
    ON teacher_application_languages(application_id, lower(language));

-- Future review service must write the decision and advance the application in
-- one transaction, checking the submitted version and current authorization.
CREATE TABLE teacher_application_reviews (
    id uuid PRIMARY KEY,
    application_id uuid NOT NULL,
    applicant_user_id uuid NOT NULL,
    reviewer_user_id uuid NOT NULL REFERENCES users(id),
    submitted_version bigint NOT NULL CHECK (submitted_version >= 0),
    decision varchar(20) NOT NULL CHECK (decision IN ('APPROVED','REJECTED')),
    decision_code varchar(40) NOT NULL,
    reviewed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (application_id, applicant_user_id)
        REFERENCES teacher_applications(id, applicant_user_id),
    UNIQUE (application_id, submitted_version),
    CHECK (reviewer_user_id <> applicant_user_id),
    CHECK ((decision = 'APPROVED' AND decision_code = 'QUALIFICATIONS_ACCEPTED') OR
           (decision = 'REJECTED' AND decision_code IN ('QUALIFICATIONS_INSUFFICIENT','INELIGIBLE','INFORMATION_INCOMPLETE')))
);
