-- Customer-created polls must reference customer_accounts, not staff/student users.
-- Keep the original created_by foreign key for existing staff-owned polls.
ALTER TABLE institution_polls ADD COLUMN created_by_customer TEXT REFERENCES customer_accounts(id);
CREATE INDEX IF NOT EXISTS idx_institution_polls_customer_owner
  ON institution_polls(created_by_customer, created_at DESC);
