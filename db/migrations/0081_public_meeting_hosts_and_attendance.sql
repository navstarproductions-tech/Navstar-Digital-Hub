-- Public-host meetings and richer attendance records.
ALTER TABLE navstar_meetings ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0 CHECK(is_public IN (0,1));
ALTER TABLE navstar_meetings ADD COLUMN host_name TEXT NOT NULL DEFAULT '';
ALTER TABLE navstar_meetings ADD COLUMN host_role TEXT NOT NULL DEFAULT 'Host';
ALTER TABLE navstar_meetings ADD COLUMN host_key_salt TEXT;
ALTER TABLE navstar_meetings ADD COLUMN host_key_hash TEXT;
ALTER TABLE navstar_meetings ADD COLUMN theme TEXT NOT NULL DEFAULT 'navstar-blue';
ALTER TABLE navstar_meeting_participants ADD COLUMN participant_role TEXT NOT NULL DEFAULT 'Participant';
ALTER TABLE navstar_meeting_participants ADD COLUMN is_host INTEGER NOT NULL DEFAULT 0 CHECK(is_host IN (0,1));
ALTER TABLE navstar_meeting_participants ADD COLUMN last_left_at TEXT;
ALTER TABLE navstar_meeting_participants ADD COLUMN total_minutes INTEGER NOT NULL DEFAULT 0;

INSERT OR IGNORE INTO users(id,name,email,role,password_hash,password_salt,must_change_password,status)
VALUES('navstar-public-meeting-host','Public Meeting Host','public-meeting-host@navstar.invalid','tutor','disabled-no-login','disabled-no-login',1,'disabled');

CREATE INDEX IF NOT EXISTS idx_navstar_meeting_attendance ON navstar_meeting_participants(meeting_id,is_host,last_joined_at);
