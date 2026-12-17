-- Candidates for role categories (PRINCE/PRINCESS/KING/QUEEN), with photos.
CREATE TABLE IF NOT EXISTS candidates (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category   TEXT NOT NULL,
    name       TEXT NOT NULL,
    photo      TEXT NOT NULL DEFAULT '',
    active     BOOLEAN NOT NULL DEFAULT true,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS candidates_category_idx ON candidates (category);

-- Performances get a photo too.
ALTER TABLE performances ADD COLUMN IF NOT EXISTS photo TEXT NOT NULL DEFAULT '';

-- Migrate away from the old anonymous role slots ("1".."6"): those target ids are
-- no longer valid, so drop any votes/tallies that still point at them.
DELETE FROM votes WHERE category IN ('KING','QUEEN','PRINCE','PRINCESS') AND target_id ~ '^[0-9]+$';
DELETE FROM tallies WHERE category IN ('KING','QUEEN','PRINCE','PRINCESS') AND target_id ~ '^[0-9]+$';
