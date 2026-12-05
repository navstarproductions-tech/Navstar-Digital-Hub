-- One-time email password-reset links for independent public meeting accounts.
ALTER TABLE navstar_public_hosts ADD COLUMN password_reset_token_hash TEXT;
ALTER TABLE navstar_public_hosts ADD COLUMN password_reset_expires_at TEXT;
