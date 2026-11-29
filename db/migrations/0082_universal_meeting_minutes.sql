-- Transcript and AI minutes storage for universal meetings (separate from legacy course-class foreign keys).
CREATE TABLE IF NOT EXISTS navstar_meeting_transcript_segments (
 id TEXT PRIMARY KEY,
 meeting_id TEXT NOT NULL REFERENCES navstar_meetings(id) ON DELETE CASCADE,
 speaker_name TEXT NOT NULL DEFAULT 'Participant',
 transcript_text TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_navstar_transcript_meeting ON navstar_meeting_transcript_segments(meeting_id,created_at);
CREATE TABLE IF NOT EXISTS navstar_meeting_minutes (
 id TEXT PRIMARY KEY,
 meeting_id TEXT NOT NULL UNIQUE REFERENCES navstar_meetings(id) ON DELETE CASCADE,
 minutes_text TEXT NOT NULL,
 generated_by TEXT REFERENCES users(id),
 generated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
