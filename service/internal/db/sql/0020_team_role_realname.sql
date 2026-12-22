-- MLBB team profiles show the in-game role and the player's real name. Both are
-- optional text fields; empty for games that don't use them.
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT '';
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS real_name TEXT NOT NULL DEFAULT '';
