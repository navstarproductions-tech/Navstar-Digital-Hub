-- Formal election metadata, candidate profiles and result-generation audit.
ALTER TABLE institution_polls ADD COLUMN election_title TEXT NOT NULL DEFAULT '';
ALTER TABLE institution_polls ADD COLUMN candidate_profiles_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE institution_polls ADD COLUMN results_generated_json TEXT;
ALTER TABLE institution_polls ADD COLUMN results_generated_by TEXT REFERENCES users(id);
ALTER TABLE institution_polls ADD COLUMN results_generated_at TEXT;
ALTER TABLE institution_polls ADD COLUMN final_declaration_note TEXT NOT NULL DEFAULT '';
ALTER TABLE institution_polls ADD COLUMN final_declaration_number TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS institution_poll_result_audit (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id) ON DELETE CASCADE,
 action TEXT NOT NULL CHECK(action IN ('generated','finalised','reopened')),
 actor_id TEXT REFERENCES users(id),
 snapshot_json TEXT NOT NULL,
 note TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_poll_result_audit_poll ON institution_poll_result_audit(poll_id,created_at);

ALTER TABLE institution_poll_ballots ADD COLUMN geography_json TEXT NOT NULL DEFAULT '{}';
