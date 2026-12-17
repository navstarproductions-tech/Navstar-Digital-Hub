-- Navstar Polls: persistent polls and one authenticated vote per account.
CREATE TABLE IF NOT EXISTS institution_polls (
 id TEXT PRIMARY KEY,
 question TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 options_json TEXT NOT NULL,
 audience TEXT NOT NULL DEFAULT 'public' CHECK(audience IN ('public','student','staff')),
 allow_multiple INTEGER NOT NULL DEFAULT 0 CHECK(allow_multiple IN (0,1)),
 anonymous INTEGER NOT NULL DEFAULT 0 CHECK(anonymous IN (0,1)),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('pending','draft','open','closed')),
 starts_at TEXT,
 ends_at TEXT,
 created_by TEXT REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_institution_polls_status ON institution_polls(status,created_at DESC);
CREATE TABLE IF NOT EXISTS institution_poll_votes (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id),
 option_indexes TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(poll_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_poll_votes_poll ON institution_poll_votes(poll_id);
