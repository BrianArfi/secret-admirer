-- v2: moderated taaruf room, no reveal. Does not touch 0001 (already applied remotely).

ALTER TABLE users ADD COLUMN staff_role TEXT;   -- NULL | 'moderator' | 'pembimbing'
ALTER TABLE users ADD COLUMN demo_group TEXT;   -- demo batch id; NULL for real users

-- SQLite cannot change a CHECK in place: rebuild niat to allow status 'withdrawn', keeping all rows.
CREATE TABLE niat_v2 (
  id TEXT PRIMARY KEY,
  from_user TEXT NOT NULL,
  to_phone TEXT NOT NULL,
  label TEXT,
  status TEXT NOT NULL CHECK (status IN ('active','matched','withdrawn')),
  invite_token TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (from_user, to_phone)
);
INSERT INTO niat_v2 (id, from_user, to_phone, label, status, invite_token, created_at)
  SELECT id, from_user, to_phone, label, status, invite_token, created_at FROM niat;
DROP TABLE niat;
ALTER TABLE niat_v2 RENAME TO niat;
CREATE INDEX IF NOT EXISTS idx_niat_to_phone_status ON niat(to_phone, status);
CREATE INDEX IF NOT EXISTS idx_niat_from_user ON niat(from_user);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  match_id TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('waiting','open','closed')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  demo_group TEXT,
  created_at TEXT NOT NULL,
  opened_at TEXT,
  closed_at TEXT,
  closed_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status);

CREATE TABLE IF NOT EXISTS room_members (
  room_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ikhwan','akhwat','moderator','pembimbing')),
  accepted_rules_at TEXT,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_room_members_user ON room_members(user_id);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('chat','warning','system')),
  body TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_room_created ON messages(room_id, created_at);
