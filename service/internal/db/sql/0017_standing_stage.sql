-- Standings can belong to a stage. Magic Chess: Go Go uses two stages:
-- 'group' (Group Stage) and 'final' (Final). Other games use 'group' by default.
ALTER TABLE standings ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'group';
