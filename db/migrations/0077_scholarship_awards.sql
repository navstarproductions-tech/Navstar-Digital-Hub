PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS scholarship_awards (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL UNIQUE REFERENCES scholarship_applications(id) ON DELETE RESTRICT,
  scholarship_id TEXT NOT NULL REFERENCES course_scholarships(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE RESTRICT,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  amount INTEGER NOT NULL CHECK(amount > 0),
  status TEXT NOT NULL DEFAULT 'awarded' CHECK(status IN ('awarded','reversed')),
  approved_by TEXT NOT NULL REFERENCES users(id),
  awarded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  email_status TEXT NOT NULL DEFAULT 'pending' CHECK(email_status IN ('pending','sent','not_configured','failed')),
  email_error TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_scholarship_awards_enrollment ON scholarship_awards(enrollment_id,status);
CREATE INDEX IF NOT EXISTS idx_scholarship_awards_user ON scholarship_awards(user_id,status);
