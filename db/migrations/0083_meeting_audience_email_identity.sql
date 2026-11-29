-- Meeting audience targeting and email-based public host identity.
ALTER TABLE navstar_meetings ADD COLUMN host_email TEXT NOT NULL DEFAULT '';
ALTER TABLE navstar_meetings ADD COLUMN audience_type TEXT NOT NULL DEFAULT 'all';
ALTER TABLE navstar_meetings ADD COLUMN audience_course_id TEXT;
ALTER TABLE navstar_meetings ADD COLUMN audience_module_id TEXT;
ALTER TABLE navstar_meeting_participants ADD COLUMN participant_email TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_navstar_meeting_audience ON navstar_meetings(audience_type,audience_course_id,audience_module_id);
