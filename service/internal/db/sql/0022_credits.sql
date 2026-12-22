-- Event credits: name, semester, job title. Sorted by sort_order then name.
CREATE TABLE IF NOT EXISTS credits (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL,
    semester   TEXT NOT NULL DEFAULT '',
    job_title  TEXT NOT NULL DEFAULT '',
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
