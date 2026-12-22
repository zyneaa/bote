-- MLBB is played as two leagues, Male and Female. Each team stores which
-- league it belongs to; other games leave this empty.
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS league TEXT NOT NULL DEFAULT '';
