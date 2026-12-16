-- Cloudflare D1 Schema for @NS — 1,000 Arabic Words for Kids (v2.4)
-- Note: The Worker also auto-creates and auto-migrates these tables on first API call!

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  method TEXT NOT NULL,
  phone TEXT NOT NULL,
  trx TEXT NOT NULL UNIQUE,
  amount INTEGER NOT NULL DEFAULT 30,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved',
  ip TEXT DEFAULT '',
  country TEXT DEFAULT '',
  note TEXT DEFAULT '',
  device_id TEXT DEFAULT '',
  device_label TEXT DEFAULT '',
  device_bound_at TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gift_codes (
  code TEXT PRIMARY KEY,
  label TEXT DEFAULT '',
  max_uses INTEGER NOT NULL DEFAULT 100,
  used_count INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_progress (
  code TEXT PRIMARY KEY,
  learned_json TEXT NOT NULL DEFAULT '{}',
  stars INTEGER NOT NULL DEFAULT 0,
  quiz_history_json TEXT NOT NULL DEFAULT '[]',
  learned_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_analytics (
  actor_id TEXT PRIMARY KEY,
  is_paid INTEGER NOT NULL DEFAULT 0,
  code TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  device_id TEXT DEFAULT '',
  device_label TEXT DEFAULT '',
  sessions_count INTEGER NOT NULL DEFAULT 0,
  word_taps INTEGER NOT NULL DEFAULT 0,
  episodes_opened INTEGER NOT NULL DEFAULT 0,
  quizzes_played INTEGER NOT NULL DEFAULT 0,
  learned_count INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 0,
  active_seconds INTEGER NOT NULL DEFAULT 0,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS word_overrides (
  word_id TEXT PRIMARY KEY,
  ar TEXT DEFAULT '',
  en TEXT DEFAULT '',
  bn TEXT DEFAULT '',
  emoji TEXT DEFAULT '',
  img_url TEXT DEFAULT '',
  updated_at TEXT NOT NULL
);
