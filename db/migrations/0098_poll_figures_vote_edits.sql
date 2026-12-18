CREATE TABLE IF NOT EXISTS institution_poll_result_figures (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id) ON DELETE CASCADE,
 option_index INTEGER NOT NULL,
 vote_count INTEGER NOT NULL CHECK(vote_count >= 0),
 source TEXT NOT NULL,
 reason TEXT NOT NULL,
 actor_id TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_poll_result_figures_poll ON institution_poll_result_figures(poll_id, option_index);
CREATE TABLE IF NOT EXISTS institution_poll_vote_edit_audit (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL,
 ballot_id TEXT NOT NULL,
 actor_id TEXT NOT NULL,
 previous_options_json TEXT NOT NULL,
 updated_options_json TEXT NOT NULL,
 reason TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_poll_vote_edit_audit_ballot ON institution_poll_vote_edit_audit(poll_id, ballot_id, created_at);
