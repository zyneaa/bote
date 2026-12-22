-- SINGER is a new role-style category backed by the existing candidates table
-- (category is free-form TEXT, so no schema change is required). This file is a
-- no-op guard documenting the addition of the category; candidates rows with
-- category='SINGER' are managed like KING/QUEEN/PRINCE/PRINCESS.
--
-- Drop any legacy votes/tallies that point at non-candidate targets in SINGER
-- (mirrors the cleanup in 0003_candidates.sql).
DELETE FROM votes WHERE category = 'SINGER' AND target_id !~ '^[0-9a-fA-F-]{36}$';
DELETE FROM tallies WHERE category = 'SINGER' AND target_id !~ '^[0-9a-fA-F-]{36}$';
