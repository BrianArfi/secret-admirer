-- Secret Admirer: initial schema (see SPEC.md). Times are ISO 8601 UTC strings.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone TEXT UNIQUE NOT NULL,
  name TEXT,
  gender TEXT CHECK (gender IN ('ikhwan','akhwat')),
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

CREATE TABLE IF NOT EXISTS verifications (
  pending_id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','verified','consumed')),
  user_id TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_verifications_code ON verifications(code);

CREATE TABLE IF NOT EXISTS niat (
  id TEXT PRIMARY KEY,
  from_user TEXT NOT NULL,
  to_phone TEXT NOT NULL,
  label TEXT,
  status TEXT NOT NULL CHECK (status IN ('active','matched')),
  invite_token TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (from_user, to_phone)
);
CREATE INDEX IF NOT EXISTS idx_niat_to_phone_status ON niat(to_phone, status);
CREATE INDEX IF NOT EXISTS idx_niat_from_user ON niat(from_user);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_matches_user_a ON matches(user_a);
CREATE INDEX IF NOT EXISTS idx_matches_user_b ON matches(user_b);

CREATE TABLE IF NOT EXISTS blocks (
  user_id TEXT NOT NULL,
  blocked_phone TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, blocked_phone)
);

-- Backend addition (not in SPEC data model): demo-start rate limiting per hashed IP per hour.
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  window TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window)
);
