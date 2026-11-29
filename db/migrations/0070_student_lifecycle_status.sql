-- Separate the student lifecycle from the limited authentication-status enum.
-- Existing student_status remains active/suspended/archived for legacy compatibility.
ALTER TABLE user_profiles ADD COLUMN lifecycle_status TEXT NOT NULL DEFAULT 'active';
UPDATE user_profiles
SET lifecycle_status = CASE
  WHEN student_status='suspended' THEN 'suspended'
  WHEN student_status='archived' THEN 'dismissed'
  ELSE 'active'
END
WHERE portal_role='student';
