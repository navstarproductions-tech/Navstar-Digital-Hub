-- Official completion and recommendation letters for student and alumni document access.
CREATE TABLE IF NOT EXISTS academic_letter_sequences (
  year TEXT PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0 CHECK(last_number >= 0)
);
CREATE TABLE IF NOT EXISTS student_academic_letters (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  course_id TEXT NOT NULL REFERENCES courses(id),
  letter_no TEXT NOT NULL UNIQUE,
  document_type TEXT NOT NULL CHECK(document_type IN ('recommendation','completion')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued' CHECK(status IN ('issued','revoked')),
  issued_by TEXT NOT NULL REFERENCES users(id),
  issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_by TEXT REFERENCES users(id),
  revoked_at TEXT,
  revoke_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_student_academic_letters_user
ON student_academic_letters(user_id,course_id,issued_at DESC);
