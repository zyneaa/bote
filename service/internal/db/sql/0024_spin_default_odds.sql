-- Lucky spin: default everyone to an equal 1% weight. Existing rows were seeded
-- with 0 by the earlier migration, so backfill those to 1 as well. Admins can
-- still override any voter (including back to 0 to exclude them).
ALTER TABLE students ALTER COLUMN odds SET DEFAULT 1;
UPDATE students SET odds = 1 WHERE odds = 0;
