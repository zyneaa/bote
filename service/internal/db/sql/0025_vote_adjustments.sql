-- Manual vote adjustments: admin can add or remove votes for a candidate
-- without touching individual voter ballots. Kept as a per-target delta so the
-- flusher's recount (votes + delta) never loses a manual tweak.
CREATE TABLE IF NOT EXISTS vote_adjustments (
    category  TEXT NOT NULL,
    target_id TEXT NOT NULL,
    delta     BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (category, target_id)
);
