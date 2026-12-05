CREATE TABLE IF NOT EXISTS customer_password_resets (
 id TEXT PRIMARY KEY,
 customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
 token_hash TEXT NOT NULL UNIQUE,
 expires_at TEXT NOT NULL,
 used_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_customer_password_resets_customer ON customer_password_resets(customer_id,created_at);
