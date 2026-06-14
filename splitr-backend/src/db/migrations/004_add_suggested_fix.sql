-- Migration 004: Add suggested_fix to import_anomalies
ALTER TABLE import_anomalies ADD COLUMN suggested_fix JSONB;
