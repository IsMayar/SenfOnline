-- Review lifecycle remains synthetic and non-public. Existing draft rows are preserved.
ALTER TABLE courses DROP CONSTRAINT courses_status_check;
ALTER TABLE courses ALTER COLUMN status TYPE varchar(24);
ALTER TABLE courses ADD CONSTRAINT courses_status_check CHECK
    (status IN ('DRAFT','SUBMITTED','CHANGES_REQUESTED','REJECTED','APPROVED','PUBLISHED'));
ALTER TABLE courses ADD COLUMN submitted_at timestamptz;
ALTER TABLE courses ADD COLUMN published_at timestamptz;
ALTER TABLE courses ADD CONSTRAINT courses_review_timestamps CHECK (
    ((status='DRAFT' AND submitted_at IS NULL) OR (status<>'DRAFT' AND submitted_at IS NOT NULL))
    AND ((status='PUBLISHED' AND published_at IS NOT NULL AND published_at>=submitted_at)
        OR (status<>'PUBLISHED' AND published_at IS NULL))
);
CREATE INDEX courses_review_queue_idx ON courses(status,submitted_at,id);

CREATE TABLE course_review_events (
    id uuid PRIMARY KEY,
    course_id uuid NOT NULL REFERENCES courses(id),
    reviewer_user_id uuid NOT NULL REFERENCES users(id),
    reviewed_version bigint NOT NULL CHECK (reviewed_version>=1),
    decision varchar(24) NOT NULL CHECK (decision IN ('APPROVED','REJECTED','CHANGES_REQUESTED','PUBLISHED')),
    reason_code varchar(40) NOT NULL,
    decided_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(course_id,reviewed_version),
    CHECK ((decision='APPROVED' AND reason_code='CONTENT_ACCEPTED')
        OR (decision='REJECTED' AND reason_code IN ('POLICY_VIOLATION','CONTENT_UNSUITABLE'))
        OR (decision='CHANGES_REQUESTED' AND reason_code IN ('DESCRIPTION_INCOMPLETE','OBJECTIVES_UNCLEAR','CONTENT_NEEDS_REVISION'))
        OR (decision='PUBLISHED' AND reason_code='APPROVED_FOR_STAGING'))
);

INSERT INTO role_permissions(role,permission) VALUES ('ADMIN','course:review') ON CONFLICT DO NOTHING;
