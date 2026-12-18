-- Failed or declined STK prompts are not financial transactions.
-- Remove legacy failed attempts and prevent failed payment rows from persisting.
DELETE FROM payments WHERE lower(status) = 'failed';

CREATE TRIGGER IF NOT EXISTS payments_reject_failed_insert
BEFORE INSERT ON payments
WHEN lower(COALESCE(NEW.status, '')) = 'failed'
BEGIN
  SELECT RAISE(ABORT, 'Failed payment attempts are not stored');
END;

CREATE TRIGGER IF NOT EXISTS payments_delete_failed_update
AFTER UPDATE OF status ON payments
WHEN lower(COALESCE(NEW.status, '')) = 'failed'
BEGIN
  DELETE FROM payments WHERE id = NEW.id;
END;
