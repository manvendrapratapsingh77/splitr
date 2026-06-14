-- ═══════════════════════════════════════════════════════════════
-- Migration 002: Import Tables
-- Tables: import_sessions, import_anomalies
-- ═══════════════════════════════════════════════════════════════

CREATE TABLE import_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id      UUID NOT NULL REFERENCES groups(id),
  filename      TEXT NOT NULL,
  file_hash     TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','processing','awaiting_review','completed','failed')),
  total_rows    INT,
  imported_rows INT DEFAULT 0,
  skipped_rows  INT DEFAULT 0,
  flagged_rows  INT DEFAULT 0,
  started_by    UUID NOT NULL REFERENCES users(id),
  started_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at  TIMESTAMPTZ
);

CREATE TABLE import_anomalies (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  import_session_id   UUID NOT NULL REFERENCES import_sessions(id) ON DELETE CASCADE,
  csv_row_num         INT NOT NULL,
  raw_row             JSONB NOT NULL,
  anomaly_type        TEXT NOT NULL,
  severity            TEXT NOT NULL CHECK (severity IN ('info','warning','error','blocking')),
  description         TEXT NOT NULL,
  auto_action         TEXT,
  resolved_action     TEXT,
  resolved_by         UUID REFERENCES users(id),
  resolved_at         TIMESTAMPTZ,
  resulting_expense_id UUID REFERENCES expenses(id),
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','approved','rejected','auto_resolved'))
);
CREATE INDEX idx_anomalies_session ON import_anomalies(import_session_id);
CREATE INDEX idx_anomalies_pending ON import_anomalies(status) WHERE status = 'pending';
