-- Double-elimination brackets: MLBB matches live in either the upper or the
-- lower bracket. Unlike MLBB, other games use the default '' (single bracket).
ALTER TABLE esports_brackets ADD COLUMN IF NOT EXISTS side TEXT NOT NULL DEFAULT 'upper';
