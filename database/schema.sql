CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 80),
  color TEXT NOT NULL CHECK(length(color)=7 AND color GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'),
  captain TEXT NOT NULL DEFAULT '' CHECK(length(captain) <= 80)
);
CREATE UNIQUE INDEX IF NOT EXISTS teams_name ON teams(lower(trim(name)));
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY, round INTEGER NOT NULL CHECK(round BETWEEN 1 AND 5),
  home_id TEXT NOT NULL REFERENCES teams(id), away_id TEXT NOT NULL REFERENCES teams(id),
  scheduled_at TEXT, winner_id TEXT REFERENCES teams(id), report_winner_id TEXT REFERENCES teams(id),
  report_conflict INTEGER NOT NULL DEFAULT 0 CHECK(report_conflict IN (0,1)),
  CHECK(home_id <> away_id), CHECK(winner_id IS NULL OR winner_id IN(home_id,away_id)),
  CHECK(report_winner_id IS NULL OR report_winner_id IN(home_id,away_id))
);
CREATE UNIQUE INDEX IF NOT EXISTS matches_pair ON matches(min(home_id,away_id),max(home_id,away_id));
CREATE TABLE IF NOT EXISTS match_boards (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  region TEXT NOT NULL CHECK(region IN ('eu','us','asia')),
  board_id TEXT NOT NULL CHECK(board_id NOT GLOB '*[^0-9]*' AND length(board_id) BETWEEN 1 AND 15),
  PRIMARY KEY(region,board_id)
);
CREATE INDEX IF NOT EXISTS match_boards_match ON match_boards(match_id);
CREATE TABLE IF NOT EXISTS rosters (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  team_id TEXT NOT NULL REFERENCES teams(id), players TEXT NOT NULL CHECK(json_valid(players)),
  confirmed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(match_id,team_id)
);
CREATE TABLE IF NOT EXISTS result_reports (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  team_id TEXT NOT NULL REFERENCES teams(id), winner_id TEXT NOT NULL REFERENCES teams(id),
  PRIMARY KEY(match_id,team_id)
);
