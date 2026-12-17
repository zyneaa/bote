-- Enforce unique performance names so seeding is idempotent.
-- Dedupe any existing duplicates first, keeping the oldest row.
DELETE FROM performances a
USING performances b
WHERE a.name = b.name AND a.created_at > b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS performances_name_key ON performances (name);
