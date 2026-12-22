-- E-sports knockout brackets. Each row is one matchup slot inside a round for
-- a game (and league, used by MLBB Male/Female). Admin-entered, display only.
CREATE TABLE IF NOT EXISTS esports_brackets (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game       TEXT NOT NULL DEFAULT '',
    league     TEXT NOT NULL DEFAULT '',
    round      INT NOT NULL DEFAULT 1,
    slot       INT NOT NULL DEFAULT 0,
    team_a     TEXT NOT NULL DEFAULT '',
    team_b     TEXT NOT NULL DEFAULT '',
    score_a    INT NOT NULL DEFAULT 0,
    score_b    INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS esports_brackets_game_idx ON esports_brackets (game, league, round, slot);
