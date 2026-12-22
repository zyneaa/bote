-- Project members: one member per line as "name | year | roll" so the admin can
-- enter them as plain text. Rendered on the project detail page.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS members TEXT NOT NULL DEFAULT '';
