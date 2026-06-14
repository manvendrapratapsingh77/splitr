-- ═══════════════════════════════════════════════════════════════
-- Migration 001: Initial Schema
-- Tables: users, groups, group_memberships, exchange_rates,
--         expenses, expense_splits, settlements
-- ═══════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Users ───

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ
);
CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;

-- ─── Groups ───

CREATE TABLE groups (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  description   TEXT,
  home_currency CHAR(3) NOT NULL DEFAULT 'INR',
  created_by    UUID NOT NULL REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  archived_at   TIMESTAMPTZ,
  deleted_at    TIMESTAMPTZ
);

-- ─── Group Memberships ───

CREATE TABLE group_memberships (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  joined_at   DATE NOT NULL,
  left_at     DATE,
  invited_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_active_membership UNIQUE (group_id, user_id, joined_at)
);
CREATE INDEX idx_memberships_group ON group_memberships(group_id);
CREATE INDEX idx_memberships_user  ON group_memberships(user_id);

-- ─── Exchange Rates ───

CREATE TABLE exchange_rates (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_currency CHAR(3) NOT NULL,
  to_currency   CHAR(3) NOT NULL DEFAULT 'INR',
  rate          NUMERIC(20,6) NOT NULL,
  rate_date     DATE NOT NULL,
  source        TEXT NOT NULL CHECK (source IN ('live_api','fallback','manual')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_rate_per_day UNIQUE (from_currency, to_currency, rate_date)
);

-- ─── Expenses ───

CREATE TABLE expenses (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id          UUID NOT NULL REFERENCES groups(id) ON DELETE RESTRICT,
  paid_by_user_id   UUID REFERENCES users(id),
  paid_by_guest     TEXT,
  expense_date      DATE NOT NULL,
  description       TEXT NOT NULL,
  original_amount   NUMERIC(15,2) NOT NULL,
  original_currency CHAR(3) NOT NULL DEFAULT 'INR',
  inr_equivalent    NUMERIC(15,2) NOT NULL,
  exchange_rate     NUMERIC(20,6) NOT NULL DEFAULT 1.000000,
  exchange_rate_id  UUID REFERENCES exchange_rates(id),
  split_type        TEXT NOT NULL CHECK (split_type IN ('equal','unequal','percentage','share')),
  notes             TEXT,
  is_settlement     BOOLEAN NOT NULL DEFAULT FALSE,
  import_row_num    INT,
  anomaly_flags     JSONB,
  created_by        UUID NOT NULL REFERENCES users(id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);
CREATE INDEX idx_expenses_group   ON expenses(group_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_expenses_paid_by ON expenses(paid_by_user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_expenses_date    ON expenses(expense_date) WHERE deleted_at IS NULL;

-- ─── Expense Splits ───

CREATE TABLE expense_splits (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id   UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES users(id),
  guest_name   TEXT,
  share_inr    NUMERIC(15,2) NOT NULL,
  share_pct    NUMERIC(6,3),
  share_ratio  NUMERIC(10,3),
  is_payer     BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT either_user_or_guest CHECK (
    (user_id IS NOT NULL AND guest_name IS NULL) OR
    (user_id IS NULL AND guest_name IS NOT NULL)
  )
);
CREATE INDEX idx_splits_expense ON expense_splits(expense_id);
CREATE INDEX idx_splits_user    ON expense_splits(user_id);

-- ─── Settlements ───

CREATE TABLE settlements (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id      UUID NOT NULL REFERENCES groups(id),
  paid_by       UUID NOT NULL REFERENCES users(id),
  paid_to       UUID NOT NULL REFERENCES users(id),
  amount_inr    NUMERIC(15,2) NOT NULL,
  settled_at    DATE NOT NULL,
  notes         TEXT,
  import_row_num INT,
  created_by    UUID NOT NULL REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ,
  CONSTRAINT no_self_settlement CHECK (paid_by != paid_to)
);
