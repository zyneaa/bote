-- MLBB teams store their roster as a JSON array of {name, real_name, role}.
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS players JSONB NOT NULL DEFAULT '[]'::jsonb;
