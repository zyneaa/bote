-- Per-entry e-sports stats: each team or solo player carries its own W/L/Pts
-- (shown under the team name on the public detail page, editable in admin).
-- Magic Chess: Go Go entries are solo players and also store the commander
-- name they played with and the game/round number, e.g. "Game 3".
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS won INT NOT NULL DEFAULT 0;
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS lost INT NOT NULL DEFAULT 0;
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS points INT NOT NULL DEFAULT 0;
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS commander TEXT NOT NULL DEFAULT '';
ALTER TABLE esports_teams ADD COLUMN IF NOT EXISTS game_number TEXT NOT NULL DEFAULT '';
