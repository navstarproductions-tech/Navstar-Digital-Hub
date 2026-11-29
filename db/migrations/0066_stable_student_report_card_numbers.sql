-- Allocate one permanent academic report-card reference to each student.
-- Existing students keep their earliest previously issued report-card number.
CREATE TABLE IF NOT EXISTS academic_student_document_ids (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  report_card_no TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO academic_student_document_ids(user_id, report_card_no, created_at)
SELECT r.user_id, r.report_card_no, COALESCE(r.issued_at, CURRENT_TIMESTAMP)
FROM academic_report_cards r
WHERE r.user_id IS NOT NULL
  AND r.report_card_no IS NOT NULL
  AND r.id = (
    SELECT prior.id
    FROM academic_report_cards prior
    WHERE prior.user_id = r.user_id
      AND prior.report_card_no IS NOT NULL
    ORDER BY prior.issued_at ASC, prior.id ASC
    LIMIT 1
  );
