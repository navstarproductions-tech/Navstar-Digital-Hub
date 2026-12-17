-- Expanded Navstar community polling: public ballots, suggestions, discussion and richer poll controls.
ALTER TABLE institution_polls ADD COLUMN category TEXT NOT NULL DEFAULT 'community';
ALTER TABLE institution_polls ADD COLUMN poll_type TEXT NOT NULL DEFAULT 'choice';
ALTER TABLE institution_polls ADD COLUMN voting_mode TEXT NOT NULL DEFAULT 'account';
ALTER TABLE institution_polls ADD COLUMN allow_suggestions INTEGER NOT NULL DEFAULT 0;
ALTER TABLE institution_polls ADD COLUMN allow_comments INTEGER NOT NULL DEFAULT 1;
ALTER TABLE institution_polls ADD COLUMN results_visibility TEXT NOT NULL DEFAULT 'after_vote';
ALTER TABLE institution_polls ADD COLUMN max_choices INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS institution_poll_ballots (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id) ON DELETE CASCADE,
 voter_key TEXT NOT NULL,
 user_id TEXT REFERENCES users(id),
 option_indexes TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(poll_id,voter_key),
 UNIQUE(poll_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_poll_ballots_poll ON institution_poll_ballots(poll_id,created_at);

INSERT OR IGNORE INTO institution_poll_ballots(id,poll_id,voter_key,user_id,option_indexes,created_at)
 SELECT id,poll_id,'account:'||user_id,user_id,option_indexes,created_at FROM institution_poll_votes;

CREATE TABLE IF NOT EXISTS institution_poll_suggestions (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id) ON DELETE CASCADE,
 suggestion TEXT NOT NULL,
 author_name TEXT NOT NULL DEFAULT 'Community member',
 user_id TEXT REFERENCES users(id),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_poll_suggestions_poll ON institution_poll_suggestions(poll_id,status,created_at);

CREATE TABLE IF NOT EXISTS institution_poll_comments (
 id TEXT PRIMARY KEY,
 poll_id TEXT NOT NULL REFERENCES institution_polls(id) ON DELETE CASCADE,
 author_name TEXT NOT NULL DEFAULT 'Community member',
 user_id TEXT REFERENCES users(id),
 body TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'visible' CHECK(status IN ('visible','pending','hidden')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_poll_comments_poll ON institution_poll_comments(poll_id,status,created_at);
