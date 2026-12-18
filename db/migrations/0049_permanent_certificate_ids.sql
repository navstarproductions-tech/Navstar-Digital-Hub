-- Give every issued certificate a permanent identity distinct from its serial,
-- admission number and report-card number. Existing records receive a stable ID.
ALTER TABLE student_certificates ADD COLUMN certificate_id TEXT;
UPDATE student_certificates
SET certificate_id = 'NDH-CID-' || upper(substr(replace(id, '-', ''), 1, 12))
WHERE certificate_id IS NULL OR certificate_id = '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_certificates_certificate_id
ON student_certificates(certificate_id);
