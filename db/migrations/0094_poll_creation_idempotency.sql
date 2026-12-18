-- Make poll creation requests idempotent. Existing polls remain unchanged.
ALTER TABLE institution_polls ADD COLUMN creation_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_institution_polls_creation_key
 ON institution_polls(creation_key) WHERE creation_key IS NOT NULL;
