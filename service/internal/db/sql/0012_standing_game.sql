-- Bracket standings are now per e-sports game. Add a `game` column holding one
-- of the fixed games (Mobile Legends: Bang Bang / Magic Chess: Go Go /
-- eFootball). Existing rows default to empty and are grouped as "unassigned".
ALTER TABLE standings ADD COLUMN IF NOT EXISTS game TEXT NOT NULL DEFAULT '';
