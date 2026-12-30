-- Domain migrations begin in M1. This table validates the migration pipeline.
CREATE TABLE platform_schema_baseline (
    id integer PRIMARY KEY CHECK (id = 1),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO platform_schema_baseline (id) VALUES (1);
