-- Email-link verification and device-aware voter identity for Navstar Polls.
ALTER TABLE institution_poll_ballots ADD COLUMN email_hash TEXT;
ALTER TABLE institution_poll_ballots ADD COLUMN device_hash TEXT;
ALTER TABLE institution_polls ADD COLUMN election_level TEXT NOT NULL DEFAULT '';
ALTER TABLE institution_polls ADD COLUMN geography_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE institution_polls ADD COLUMN final_results_json TEXT;
ALTER TABLE institution_polls ADD COLUMN finalised_by TEXT REFERENCES users(id);
ALTER TABLE institution_polls ADD COLUMN finalised_at TEXT;

CREATE TABLE IF NOT EXISTS institution_poll_email_tokens (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id) ON DELETE CASCADE,
 user_id TEXT REFERENCES users(id),
 email_hash TEXT NOT NULL,
 token_hash TEXT NOT NULL UNIQUE,
 device_hash TEXT,
 expires_at TEXT NOT NULL,
 consumed_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_poll_email_tokens_lookup ON institution_poll_email_tokens(token_hash,expires_at);

CREATE TABLE IF NOT EXISTS institution_poll_verified_voters (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id) ON DELETE CASCADE,
 email_hash TEXT NOT NULL,
 user_id TEXT REFERENCES users(id),
 device_hash TEXT,
 verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(poll_id,email_hash),
 UNIQUE(poll_id,user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_poll_ballots_email_unique
 ON institution_poll_ballots(poll_id,email_hash) WHERE email_hash IS NOT NULL;
