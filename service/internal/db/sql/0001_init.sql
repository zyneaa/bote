-- Schema for fresher welcome voting.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS students (
    student_id TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    nrc        TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admins (
    username      TEXT PRIMARY KEY,
    student_id    TEXT NOT NULL DEFAULT '',
    name          TEXT NOT NULL DEFAULT '',
    nrc           TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admins_student_id_idx ON admins (student_id);

-- Roles: fixed PRINCE, PRINCESS, KING, QUEEN. PERFORMANCE uses each performance row as candidate.
CREATE TABLE IF NOT EXISTS performances (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       TEXT NOT NULL UNIQUE,
    active     BOOLEAN NOT NULL DEFAULT true,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
INSERT INTO settings (key, value) VALUES ('allow_vote_changes', 'true')
ON CONFLICT (key) DO NOTHING;

-- One row per (voter, category). voter_hash is HMAC-SHA256(student_id|nrc, pepper).
CREATE TABLE IF NOT EXISTS votes (
    voter_hash TEXT NOT NULL,
    category   TEXT NOT NULL,
    target_id  TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (voter_hash, category)
);
CREATE INDEX IF NOT EXISTS votes_category_target_idx ON votes (category, target_id);

-- Denormalised tallies for fast result reads. Updated in the same flush transaction.
CREATE TABLE IF NOT EXISTS tallies (
    category  TEXT NOT NULL,
    target_id TEXT NOT NULL,
    votes     BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (category, target_id)
);
