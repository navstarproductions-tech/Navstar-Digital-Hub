-- Universal Navstar Meetings, independent of course enrolment.
CREATE TABLE IF NOT EXISTS navstar_meetings (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 room_name TEXT NOT NULL UNIQUE,
 starts_at TEXT,
 ends_at TEXT,
 status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','live','completed','cancelled')),
 access_type TEXT NOT NULL DEFAULT 'link' CHECK(access_type IN ('link','invite')),
 join_password_salt TEXT NOT NULL,
 join_password_hash TEXT NOT NULL,
 created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_navstar_meetings_creator ON navstar_meetings(created_by,starts_at,status);
CREATE INDEX IF NOT EXISTS idx_navstar_meetings_status ON navstar_meetings(status,starts_at);
CREATE TABLE IF NOT EXISTS navstar_meeting_invitations (
 id TEXT PRIMARY KEY,
 meeting_id TEXT NOT NULL REFERENCES navstar_meetings(id) ON DELETE CASCADE,
 email TEXT NOT NULL COLLATE NOCASE,
 invited_by TEXT NOT NULL REFERENCES users(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(meeting_id,email)
);
CREATE INDEX IF NOT EXISTS idx_navstar_meeting_invites_email ON navstar_meeting_invitations(email,meeting_id);
CREATE TABLE IF NOT EXISTS navstar_meeting_participants (
 id TEXT PRIMARY KEY,
 meeting_id TEXT NOT NULL REFERENCES navstar_meetings(id) ON DELETE CASCADE,
 user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
 identity TEXT NOT NULL,
 display_name TEXT NOT NULL,
 first_joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(meeting_id,identity)
);
CREATE INDEX IF NOT EXISTS idx_navstar_meeting_participants_meeting ON navstar_meeting_participants(meeting_id,last_joined_at);
CREATE TABLE IF NOT EXISTS navstar_meeting_role_permissions (
 role TEXT PRIMARY KEY,
 can_create INTEGER NOT NULL DEFAULT 1 CHECK(can_create IN (0,1)),
 can_join INTEGER NOT NULL DEFAULT 1 CHECK(can_join IN (0,1)),
 updated_by TEXT REFERENCES users(id),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Existing and future portal roles are allowed by default unless an administrator explicitly adds an override.
