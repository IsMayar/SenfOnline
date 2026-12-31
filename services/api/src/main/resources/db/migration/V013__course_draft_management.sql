-- Course authorization is independent from private teacher profile read access.
INSERT INTO role_permissions(role,permission) VALUES ('TEACHER','course:draft:manage') ON CONFLICT DO NOTHING;

-- Preserve objective order. A draft can omit objectives until future submission.
CREATE TABLE course_learning_objectives (
    course_id uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    position integer NOT NULL CHECK (position BETWEEN 1 AND 20),
    objective varchar(400) NOT NULL CHECK (btrim(objective) <> ''),
    PRIMARY KEY (course_id,position)
);
