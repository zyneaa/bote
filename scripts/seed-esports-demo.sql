-- Demo e-sports data: teams, per-team W/L/Pts, MLBB leagues, MCGG commanders,
-- and knockout brackets. Safe to re-run (skips rows that already exist by name).

-- MCGG standings use stages A (Group A), B (Group B) and final, with per-game
-- scores (game1/game2/game3) instead of P/W/L.
INSERT INTO standings (rank, team, game, stage, played, won, lost, points, game1, game2, game3) VALUES
  (1, 'Zenn',  'Magic Chess: Go Go', 'A', 3, 3, 0, 9,  8, 7, 6),
  (2, 'Rikku', 'Magic Chess: Go Go', 'A', 3, 2, 1, 6,  7, 5, 4),
  (3, 'Marlo', 'Magic Chess: Go Go', 'A', 3, 1, 2, 3,  5, 4, 3),
  (1, 'Tess',  'Magic Chess: Go Go', 'B', 3, 2, 1, 6,  6, 5, 4),
  (2, 'Kira',  'Magic Chess: Go Go', 'B', 3, 1, 2, 3,  5, 4, 2),
  (1, 'Zenn',  'Magic Chess: Go Go', 'final', 3, 2, 1, 6, 8, 6, 5),
  (2, 'Tess',  'Magic Chess: Go Go', 'final', 3, 1, 2, 3, 6, 5, 4);

-- eFootball: group stage split into Group A / Group B with P/W/L columns.
INSERT INTO standings (rank, team, game, stage, played, won, lost, points) VALUES
  (1, 'Dan the Striker', 'eFootball', 'A', 3, 3, 0, 9),
  (2, 'Coco Midfield',   'eFootball', 'A', 3, 2, 1, 6),
  (3, 'Rio Keeper',      'eFootball', 'A', 3, 0, 3, 0),
  (1, 'Ace Striker',     'eFootball', 'B', 3, 2, 1, 6),
  (2, 'Neo Winger',      'eFootball', 'B', 3, 1, 2, 3);

INSERT INTO esports_teams (name, logo, game, members, roster_photo, won, lost, points, commander, game_number, semester, league, active, sort_order) VALUES
  -- MLBB Male
  ('Crimson Wolves', '', 'Mobile Legends: Bang Bang', 'Ace, Blaze, Cyrus, Draco, Echo', '', 5, 0, 15, '', '', '', 'Male', true, 1),
  ('Iron Vipers',    '', 'Mobile Legends: Bang Bang', 'Fang, Ghost, Hazard, Ivy, Joker', '', 3, 2, 9,  '', '', '', 'Male', true, 2),
  ('Storm Titans',   '', 'Mobile Legends: Bang Bang', 'Kane, Lance, Mira, Nova, Onyx',   '', 2, 3, 6,  '', '', '', 'Male', true, 3),
  ('Shadow Ravens',  '', 'Mobile Legends: Bang Bang', 'Pike, Quill, Raze, Sable, Tank',  '', 0, 5, 0,  '', '', '', 'Male', true, 4),
  -- MLBB Female
  ('Golden Amazons', '', 'Mobile Legends: Bang Bang', 'Aria, Belle, Cleo, Dawn, Ember', '', 4, 1, 12, '', '', '', 'Female', true, 1),
  ('Neon Vixens',    '', 'Mobile Legends: Bang Bang', 'Faye, Gwen, Halo, Iris, Jade',   '', 3, 2, 9,  '', '', '', 'Female', true, 2),
  ('Frost Sirens',   '', 'Mobile Legends: Bang Bang', 'Kira, Luna, Misty, Nyx, Opal',   '', 1, 4, 3,  '', '', '', 'Female', true, 3),
  -- Magic Chess: Go Go (solo players: in-game name + real name + semester)
  ('Zenn',  '', 'Magic Chess: Go Go', 'Zenn Aung',  '', 4, 1, 12, '', '', 'Semester 1', '', true, 1),
  ('Rikku', '', 'Magic Chess: Go Go', 'Rikku Naing', '', 3, 2, 9,  '', '', 'Semester 1', '', true, 2),
  ('Marlo', '', 'Magic Chess: Go Go', 'Marlo Kyaw', '', 2, 3, 6,  '', '', 'Semester 2', '', true, 3),
  ('Tess',  '', 'Magic Chess: Go Go', 'Tess Win',   '', 1, 4, 3,  '', '', 'Semester 2', '', true, 4),
  -- eFootball (solo players)
  ('Dan the Striker', '', 'eFootball', 'Dan the Striker', '', 5, 1, 15, '', '', '', '', true, 1),
  ('Coco Midfield',   '', 'eFootball', 'Coco Midfield',   '', 3, 3, 9,  '', '', '', '', true, 2),
  ('Rio Keeper',      '', 'eFootball', 'Rio Keeper',      '', 2, 4, 6,  '', '', '', '', true, 3)
ON CONFLICT DO NOTHING;

-- Brackets: MLBB Male (4-team double elim), MLBB Female, MCGG, eFootball.
INSERT INTO esports_brackets (game, league, side, round, slot, team_a, team_b, score_a, score_b) VALUES
  -- MLBB Male · Upper
  ('Mobile Legends: Bang Bang', 'Male', 'upper', 1, 0, 'Crimson Wolves', 'Shadow Ravens', 2, 1),
  ('Mobile Legends: Bang Bang', 'Male', 'upper', 1, 1, 'Iron Vipers',    'Storm Titans',  2, 0),
  ('Mobile Legends: Bang Bang', 'Male', 'upper', 2, 0, 'Crimson Wolves', 'Iron Vipers',   1, 0),
  -- MLBB Male · Lower (losers dropped from upper)
  ('Mobile Legends: Bang Bang', 'Male', 'lower', 1, 0, 'Shadow Ravens',  'Storm Titans',  0, 2),
  ('Mobile Legends: Bang Bang', 'Male', 'lower', 2, 0, 'Storm Titans',   'Iron Vipers',   1, 2),
  -- MLBB Female · Upper
  ('Mobile Legends: Bang Bang', 'Female', 'upper', 1, 0, 'Golden Amazons', 'Frost Sirens', 2, 0),
  ('Mobile Legends: Bang Bang', 'Female', 'upper', 1, 1, 'Neon Vixens',    'Frost Sirens', 2, 1),
  ('Mobile Legends: Bang Bang', 'Female', 'upper', 2, 0, 'Golden Amazons', 'Neon Vixens',  1, 1),
  -- MLBB Female · Lower
  ('Mobile Legends: Bang Bang', 'Female', 'lower', 1, 0, 'Frost Sirens',   'Neon Vixens',  0, 2),
  -- Magic Chess: Go Go
  ('Magic Chess: Go Go', '', 'upper', 1, 0, 'Zenn',  'Tess',  2, 0),
  ('Magic Chess: Go Go', '', 'upper', 1, 1, 'Rikku', 'Marlo', 2, 1),
  ('Magic Chess: Go Go', '', 'upper', 2, 0, 'Zenn',  'Rikku', 1, 2),
  -- eFootball · triple bracket (upper / middle / lower)
  ('eFootball', '', 'upper', 1, 0, 'Dan the Striker', 'Rio Keeper',    2, 0),
  ('eFootball', '', 'upper', 1, 1, 'Coco Midfield',   'Neo Winger',    2, 1),
  ('eFootball', '', 'upper', 2, 0, 'Dan the Striker', 'Coco Midfield', 2, 1),
  ('eFootball', '', 'middle', 1, 0, 'Rio Keeper',     'Neo Winger',    1, 2),
  ('eFootball', '', 'middle', 2, 0, 'Neo Winger',     'Coco Midfield', 2, 1),
  ('eFootball', '', 'lower', 1, 0, 'Rio Keeper',      'Ace Striker',   2, 0);

