-- Add TOTP MFA secret column for Cybersecurity Team accounts (RFC 6238)
ALTER TABLE users ADD COLUMN mfa_secret TEXT;
