-- Live Exam Room readiness, telemetry and consented location metadata.
ALTER TABLE exam_runtime_attempts ADD COLUMN current_question_index INTEGER NOT NULL DEFAULT 0;
ALTER TABLE exam_runtime_attempts ADD COLUMN answered_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE exam_runtime_attempts ADD COLUMN heartbeat_at TEXT;
ALTER TABLE exam_runtime_attempts ADD COLUMN camera_status TEXT NOT NULL DEFAULT 'not_requested';
ALTER TABLE exam_runtime_attempts ADD COLUMN location_status TEXT NOT NULL DEFAULT 'not_requested';
ALTER TABLE exam_runtime_attempts ADD COLUMN location_accuracy_m REAL;
ALTER TABLE exam_runtime_attempts ADD COLUMN location_lat_approx REAL;
ALTER TABLE exam_runtime_attempts ADD COLUMN location_lon_approx REAL;

CREATE TABLE IF NOT EXISTS exam_runtime_security_events (
 id TEXT PRIMARY PRIMARY KEY,
 attempt_id TEXT NOT NULL REFERENCES exam_runtime_attempts(id) ON DELETE CASCADE,
 assessment_id TEXT NOT NULL REFERENCES course_assessments(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_type TEXT NOT NULL,
 event_detail TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exam_security_events_attempt ON exam_runtime_security_events(attempt_id,created_at);
CREATE INDEX IF NOT EXISTS idx_exam_runtime_live ON exam_runtime_attempts(assessment_id,status,heartbeat_at);
