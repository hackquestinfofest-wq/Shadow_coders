-- Ensure only two application roles exist ('citizen' and 'team'); Guardians use the 'citizen' role.
CREATE TABLE users_new (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 120),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  allow_demo_placeholder INTEGER NOT NULL DEFAULT 0 CHECK(allow_demo_placeholder IN (0, 1)),
  role TEXT NOT NULL DEFAULT 'citizen' CHECK(role IN ('citizen', 'team')),
  account_label TEXT NOT NULL DEFAULT 'User' CHECK(account_label IN ('User', 'Guardian', 'Cybersecurity Team')),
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

INSERT INTO users_new (
  id, display_name, email, password_hash, allow_demo_placeholder,
  role, account_label, badge_id, email_verified, email_verified_at,
  verification_method, is_test_account, mfa_enabled, is_suspended,
  guardian_enabled, guardian_prefs, created_at
)
SELECT
  id,
  display_name,
  email,
  password_hash,
  allow_demo_placeholder,
  CASE WHEN role = 'team' THEN 'team' ELSE 'citizen' END,
  CASE
    WHEN role = 'team' THEN 'Cybersecurity Team'
    WHEN role = 'guardian' THEN 'Guardian'
    ELSE 'User'
  END,
  badge_id,
  email_verified,
  email_verified_at,
  verification_method,
  is_test_account,
  mfa_enabled,
  is_suspended,
  guardian_enabled,
  guardian_prefs,
  created_at
FROM users;

DROP TABLE users;
ALTER TABLE users_new RENAME TO users;

UPDATE access_policies
SET allowed_roles = 'citizen (User / Guardian)'
WHERE table_name IN ('guardian_links', 'guardian_requests');
