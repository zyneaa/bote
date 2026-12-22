-- Candidates no longer carry a free-text description; the candidate number
-- (sort_order, shown as #NN) takes its place on the selected card.
ALTER TABLE candidates DROP COLUMN IF EXISTS description;
