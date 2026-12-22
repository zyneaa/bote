-- Candidate self-description, shown on the selected card under the name.
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
