-- Public meeting host controls, presentation details and real waiting-room state.
ALTER TABLE navstar_meetings ADD COLUMN agenda TEXT NOT NULL DEFAULT '';
ALTER TABLE navstar_meetings ADD COLUMN cover_image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE navstar_meetings ADD COLUMN meeting_settings_json TEXT NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS navstar_meeting_waiting_room (
 id TEXT PRIMARY KEY,
 meeting_id TEXT NOT NULL REFERENCES navstar_meetings(id) ON DELETE CASCADE,
 email TEXT NOT NULL COLLATE NOCASE,
 display_name TEXT NOT NULL,
 participant_role TEXT NOT NULL DEFAULT 'Attendee',
 details_json TEXT NOT NULL DEFAULT '{}',
 status TEXT NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','admitted','denied')),
 requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reviewed_at TEXT,
 reviewed_by TEXT,
 UNIQUE(meeting_id,email)
);
CREATE INDEX IF NOT EXISTS idx_navstar_meeting_waiting_room ON navstar_meeting_waiting_room(meeting_id,status,requested_at);
