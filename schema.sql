-- Cloudflare D1 Schema for @Shorif — 1,000 Arabic Words for Kids (v2.0)
-- Note: The Worker also auto-creates these tables on first API call!

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  method TEXT NOT NULL,
  phone TEXT NOT NULL,
  trx TEXT NOT NULL UNIQUE,
  amount INTEGER NOT NULL DEFAULT 20,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved',
  ip TEXT DEFAULT '',
  country TEXT DEFAULT '',
  note TEXT DEFAULT '',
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
