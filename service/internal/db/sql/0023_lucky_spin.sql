-- Lucky spin: each voter gets a win weight (0-100%). Voters default to 1 so
-- everyone has an equal base chance unless an admin raises/lowers it. 0 = never
-- wins, 100 = full weight. The spin picks one winner weighted by this value.
ALTER TABLE students ADD COLUMN IF NOT EXISTS odds INT NOT NULL DEFAULT 1;
