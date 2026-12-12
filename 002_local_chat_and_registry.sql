-- Local SQLite chat, community registry, and Guardian Mode schema
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS registry_reports (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id),
  identifier_type TEXT NOT NULL CHECK(identifier_type IN ('upi', 'phone', 'website', 'email')),
  identifier TEXT NOT NULL,
  normalized_identifier TEXT NOT NULL,
  scam_category TEXT NOT NULL,
  reported_loss_inr REAL NOT NULL CHECK(reported_loss_inr >= 0),
  location TEXT NOT NULL,
  incident_date TEXT NOT NULL,
  description TEXT NOT NULL,
  risk_status TEXT NOT NULL DEFAULT 'Caution' CHECK(risk_status IN ('Caution', 'Elevated Concern')),
  moderation TEXT NOT NULL DEFAULT 'reviewed' CHECK(moderation IN ('pending', 'reviewed', 'rejected')),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_registry_lookup ON registry_reports(identifier_type, normalized_identifier, moderation);

CREATE TABLE IF NOT EXISTS guardian_links (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id),
  guardian_user_id TEXT REFERENCES users(id),
  display_name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  contact_hint TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'linked', 'revoked')),
  invited_at TEXT NOT NULL,
  is_mock INTEGER NOT NULL DEFAULT 0 CHECK(is_mock IN (0, 1))
);

CREATE TABLE IF NOT EXISTS guardian_requests (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id),
  user_display_name TEXT NOT NULL,
  guardian_id TEXT NOT NULL,
  guardian_name TEXT NOT NULL,
  category TEXT NOT NULL,
  requested_amount_inr REAL CHECK(requested_amount_inr IS NULL OR requested_amount_inr >= 0),
  masked_identifier TEXT NOT NULL,
  warning_reason TEXT NOT NULL,
  response_status TEXT NOT NULL DEFAULT 'pending' CHECK(response_status IN ('pending', 'recommend_stop', 'recommend_verify', 'contact_me', 'reviewed')),
  requested_at TEXT NOT NULL,
  is_simulated INTEGER NOT NULL DEFAULT 1 CHECK(is_simulated IN (0, 1))
);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id),
  title TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  owner_id TEXT REFERENCES users(id),
  role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, created_at);

CREATE TABLE IF NOT EXISTS ai_usage (
  owner_key TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK(count >= 0),
  PRIMARY KEY (owner_key, day)
);
