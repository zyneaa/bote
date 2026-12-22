-- Magic Chess: Go Go standings show per-game scores (Game-1/2/3) instead of
-- P/W/L. Added as three integer columns; used only where relevant.
ALTER TABLE standings ADD COLUMN IF NOT EXISTS game1 INT NOT NULL DEFAULT 0;
ALTER TABLE standings ADD COLUMN IF NOT EXISTS game2 INT NOT NULL DEFAULT 0;
ALTER TABLE standings ADD COLUMN IF NOT EXISTS game3 INT NOT NULL DEFAULT 0;
