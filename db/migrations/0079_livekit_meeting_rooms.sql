-- Native LiveKit room configuration. Existing external meeting links remain unchanged.
ALTER TABLE course_live_classes ADD COLUMN room_name TEXT;
ALTER TABLE course_live_classes ADD COLUMN join_password_salt TEXT;
ALTER TABLE course_live_classes ADD COLUMN join_password_hash TEXT;

UPDATE course_live_classes
SET room_name='navstar-' || replace(id,' ','')
WHERE room_name IS NULL;

CREATE TABLE IF NOT EXISTS meeting_transcript_segments (
 id TEXT PRIMARY KEY,
 meeting_id TEXT NOT NULL REFERENCES course_live_classes(id) ON DELETE CASCADE,
 speaker_name TEXT NOT NULL DEFAULT 'Participant',
 transcript_text TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_meeting_transcript_meeting ON meeting_transcript_segments(meeting_id,created_at);

CREATE TABLE IF NOT EXISTS meeting_minutes (
 id TEXT PRIMARY KEY,
 meeting_id TEXT NOT NULL UNIQUE REFERENCES course_live_classes(id) ON DELETE CASCADE,
 minutes_text TEXT NOT NULL,
 generated_by TEXT REFERENCES users(id),
 generated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
