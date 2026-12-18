-- Repair a ballot column missing from the production D1 schema despite 0093 being recorded as applied.
-- Production verification confirmed this column is absent before this migration.
ALTER TABLE institution_poll_ballots ADD COLUMN geography_json TEXT NOT NULL DEFAULT '{}';
