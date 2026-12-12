-- Local SQLite core schema (zero Supabase dependency)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 120),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  allow_demo_placeholder INTEGER NOT NULL DEFAULT 0 CHECK(allow_demo_placeholder IN (0, 1)),
  role TEXT NOT NULL DEFAULT 'citizen' CHECK(role IN ('citizen', 'guardian', 'team')),
  badge_id TEXT UNIQUE,
  email_verified INTEGER NOT NULL DEFAULT 0 CHECK(email_verified IN (0, 1)),
  email_verified_at TEXT,
  verification_method TEXT NOT NULL DEFAULT 'pending' CHECK(verification_method IN ('pending', 'auto_confirmed', 'local_verified')),
  is_test_account INTEGER NOT NULL DEFAULT 0 CHECK(is_test_account IN (0, 1)),
  mfa_enabled INTEGER NOT NULL DEFAULT 0 CHECK(mfa_enabled IN (0, 1)),
  is_suspended INTEGER NOT NULL DEFAULT 0 CHECK(is_suspended IN (0, 1)),
  guardian_enabled INTEGER NOT NULL DEFAULT 1 CHECK(guardian_enabled IN (0, 1)),
  guardian_prefs TEXT NOT NULL DEFAULT '{"highRiskQr":true,"registryMatches":true,"urgentChecks":true}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  aal TEXT NOT NULL DEFAULT 'aal1' CHECK(aal IN ('aal1', 'aal2')),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  reported_by TEXT NOT NULL,
  language TEXT NOT NULL CHECK(language IN ('English', 'Hindi', 'Marathi', 'Konkani')),
  incident_date TEXT NOT NULL,
  amount_inr REAL NOT NULL CHECK(amount_inr >= 0),
  transaction_id_typed TEXT NOT NULL DEFAULT '',
  transaction_id_receipt TEXT NOT NULL DEFAULT '',
  has_transaction_mismatch INTEGER NOT NULL DEFAULT 0 CHECK(has_transaction_mismatch IN (0, 1)),
  suspect_upi TEXT NOT NULL DEFAULT '',
  suspect_phone TEXT NOT NULL DEFAULT '',
  suspect_url TEXT NOT NULL DEFAULT '',
  evidence_hash TEXT NOT NULL DEFAULT '',
  evidence_file_name TEXT NOT NULL DEFAULT '',
  narrative TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK(status IN ('Submitted', 'Receipt Checked', 'Linked in Fraud DNA', 'Public Alert Issued', 'Resolved')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cases_owner ON cases(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cases_upi ON cases(lower(suspect_upi));

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('High', 'Advisory')),
  summary TEXT NOT NULL,
  red_flags TEXT NOT NULL DEFAULT '[]',
  what_to_do TEXT NOT NULL,
  published_at TEXT NOT NULL,
  linked_case_count INTEGER NOT NULL DEFAULT 0 CHECK(linked_case_count >= 0)
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id TEXT,
  action TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS access_policies (
  id TEXT PRIMARY KEY,
  table_name TEXT NOT NULL,
  policy_name TEXT NOT NULL,
  operation TEXT NOT NULL,
  allowed_roles TEXT NOT NULL,
  rule_expression TEXT NOT NULL,
  enforced INTEGER NOT NULL DEFAULT 1 CHECK(enforced IN (0, 1))
);
