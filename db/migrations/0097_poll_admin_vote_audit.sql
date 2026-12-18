-- Audited administrator-assisted ballot entries for Navstar Polls.
CREATE TABLE IF NOT EXISTS institution_poll_admin_vote_audit (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id),
 ballot_id TEXT NOT NULL UNIQUE,
 admin_user_id TEXT NOT NULL REFERENCES users(id),
 voter_name TEXT NOT NULL,
 voter_reference_hash TEXT NOT NULL,
 reason TEXT NOT NULL,
 selected_options_json TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(poll_id,voter_reference_hash)
);
CREATE INDEX IF NOT EXISTS idx_poll_admin_vote_audit_poll ON institution_poll_admin_vote_audit(poll_id,created_at DESC);
