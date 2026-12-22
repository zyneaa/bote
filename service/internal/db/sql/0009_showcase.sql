-- Showcase content that is displayed only (no voting): student projects and
-- e-sports teams, plus a manual bracket-standings table.

-- Projects: each has a cover photo, a description, a team/author line, and a
-- gallery of 5-7 photos stored in project_photos.
CREATE TABLE IF NOT EXISTS projects (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    cover_photo TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    team        TEXT NOT NULL DEFAULT '',
    active      BOOLEAN NOT NULL DEFAULT true,
    sort_order  INT NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS project_photos (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    photo      TEXT NOT NULL DEFAULT '',
    sort_order INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS project_photos_project_idx ON project_photos (project_id);

-- E-sports teams: logo, game, roster (member list) and a roster photo.
CREATE TABLE IF NOT EXISTS esports_teams (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name         TEXT NOT NULL,
    logo         TEXT NOT NULL DEFAULT '',
    game         TEXT NOT NULL DEFAULT '',
    members      TEXT NOT NULL DEFAULT '',
    roster_photo TEXT NOT NULL DEFAULT '',
    active       BOOLEAN NOT NULL DEFAULT true,
    sort_order   INT NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Manual bracket standings rows (admin-entered, no match automation).
CREATE TABLE IF NOT EXISTS standings (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rank       INT NOT NULL DEFAULT 0,
    team       TEXT NOT NULL,
    played     INT NOT NULL DEFAULT 0,
    won        INT NOT NULL DEFAULT 0,
    lost       INT NOT NULL DEFAULT 0,
    points     INT NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0
);
