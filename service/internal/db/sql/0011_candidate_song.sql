-- Singers hold two pieces of text: the singer's name (existing `name` column)
-- and the title of the song they will perform. Add a nullable `song` column,
-- used only by category='SINGER' (left empty for every other category).
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS song TEXT NOT NULL DEFAULT '';
