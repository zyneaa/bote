-- Append-only event log. Written during the same flush cycle as votes
-- (so the DB write pattern stays one batch per interval), but streamed to
-- admins in realtime over WebSocket straight from memory.
CREATE TABLE IF NOT EXISTS event_log (
    id         BIGSERIAL PRIMARY KEY,
    at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    kind       TEXT NOT NULL,
    message    TEXT NOT NULL,
    category   TEXT NOT NULL DEFAULT '',
    target_id  TEXT NOT NULL DEFAULT '',
    voter_hash TEXT NOT NULL DEFAULT '',
    actor      TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS event_log_at_idx ON event_log (at DESC);
CREATE INDEX IF NOT EXISTS event_log_voter_idx ON event_log (voter_hash);
