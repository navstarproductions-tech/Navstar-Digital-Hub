-- One-time verification challenges for customer email and primary phone changes.
CREATE TABLE IF NOT EXISTS customer_contact_change_otps (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  contact_type TEXT NOT NULL CHECK(contact_type IN ('email','phone')),
  new_value TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(customer_id,contact_type)
);
CREATE INDEX IF NOT EXISTS idx_customer_contact_change_otps_expiry
  ON customer_contact_change_otps(expires_at);
