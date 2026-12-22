-- Magic Chess: Go Go player profiles group players by semester. Optional text
-- field; empty for games that don't use it.
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS semester TEXT NOT NULL DEFAULT '';
