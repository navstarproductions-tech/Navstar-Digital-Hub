-- Independent public meeting host accounts and attendee entry fields.
CREATE TABLE IF NOT EXISTS navstar_public_hosts (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 email TEXT NOT NULL COLLATE NOCASE UNIQUE,
 password_salt TEXT NOT NULL,
 password_hash TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_login_at TEXT
);
ALTER TABLE navstar_meetings ADD COLUMN public_host_id TEXT REFERENCES navstar_public_hosts(id) ON DELETE SET NULL;
ALTER TABLE navstar_meetings ADD COLUMN meeting_code TEXT;
ALTER TABLE navstar_meetings ADD COLUMN required_fields_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE navstar_meeting_participants ADD COLUMN participant_details_json TEXT NOT NULL DEFAULT '{}';
CREATE UNIQUE INDEX IF NOT EXISTS idx_navstar_meeting_code ON navstar_meetings(meeting_code);
CREATE INDEX IF NOT EXISTS idx_navstar_public_hosts_email ON navstar_public_hosts(email);
