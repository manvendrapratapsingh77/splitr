import { Kysely, PostgresDialect, CamelCasePlugin, Generated } from 'kysely';
import pg from 'pg';
import { getDatabaseUrl, env } from './env.js';
import { logger } from './logger.js';

// ─── Database Type Definitions ───

export interface UsersTable {
  id: Generated<string>;
  email: string;
  display_name: string;
  password_hash: string;
  avatar_url: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface GroupsTable {
  id: Generated<string>;
  name: string;
  description: string | null;
  home_currency: string;
  created_by: string;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  archived_at: Date | null;
  deleted_at: Date | null;
}

export interface GroupMembershipsTable {
  id: Generated<string>;
  group_id: string;
  user_id: string;
  role: 'admin' | 'member';
  joined_at: string; // DATE type → string in JS
  left_at: string | null;
  invited_by: string | null;
  created_at: Generated<Date>;
}

export interface ExchangeRatesTable {
  id: Generated<string>;
  from_currency: string;
  to_currency: string;
  rate: string; // NUMERIC → string in pg
  rate_date: string;
  source: 'live_api' | 'fallback' | 'manual';
  created_at: Generated<Date>;
}

export interface ExpensesTable {
  id: Generated<string>;
  group_id: string;
  paid_by_user_id: string | null;
  paid_by_guest: string | null;
  expense_date: string;
  description: string;
  original_amount: string; // NUMERIC → string
  original_currency: string;
  inr_equivalent: string;
  exchange_rate: string;
  exchange_rate_id: string | null;
  split_type: 'equal' | 'unequal' | 'percentage' | 'share';
  notes: string | null;
  is_settlement: boolean;
  import_row_num: number | null;
  anomaly_flags: Record<string, unknown> | null;
  created_by: string;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface ExpenseSplitsTable {
  id: Generated<string>;
  expense_id: string;
  user_id: string | null;
  guest_name: string | null;
  share_inr: string; // NUMERIC → string
  share_pct: string | null;
  share_ratio: string | null;
  is_payer: boolean;
}

export interface SettlementsTable {
  id: Generated<string>;
  group_id: string;
  paid_by: string;
  paid_to: string;
  amount_inr: string;
  settled_at: string;
  notes: string | null;
  import_row_num: number | null;
  created_by: string;
  created_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface ImportSessionsTable {
  id: Generated<string>;
  group_id: string;
  filename: string;
  file_hash: string;
  status: 'pending' | 'processing' | 'awaiting_review' | 'completed' | 'failed';
  total_rows: number | null;
  imported_rows: Generated<number>;
  skipped_rows: Generated<number>;
  flagged_rows: Generated<number>;
  started_by: string;
  started_at: Generated<Date>;
  completed_at: Date | null;
}

export interface ImportAnomaliesTable {
  id: Generated<string>;
  import_session_id: string;
  csv_row_num: number;
  raw_row: Record<string, unknown>;
  anomaly_type: string;
  severity: 'info' | 'warning' | 'error' | 'blocking';
  description: string;
  auto_action: string | null;
  resolved_action: string | null;
  resolved_by: string | null;
  resolved_at: Date | null;
  resulting_expense_id: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'auto_resolved';
  resolved_data: Record<string, unknown> | null;
  suggested_fix: Record<string, unknown> | null;
}

export interface AuditLogTable {
  id: Generated<string>;
  actor_id: string | null;
  entity_type: string;
  entity_id: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'RESOLVE_ANOMALY' | 'IMPORT';
  diff: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  created_at: Generated<Date>;
}

// ─── Database Schema ───

export interface Database {
  users: UsersTable;
  groups: GroupsTable;
  group_memberships: GroupMembershipsTable;
  exchange_rates: ExchangeRatesTable;
  expenses: ExpensesTable;
  expense_splits: ExpenseSplitsTable;
  settlements: SettlementsTable;
  import_sessions: ImportSessionsTable;
  import_anomalies: ImportAnomaliesTable;
  audit_log: AuditLogTable;
}

// ─── Create Kysely Instance ───

const { Pool } = pg;

export function createDatabase(): Kysely<Database> {
  const pool = new Pool({
    connectionString: getDatabaseUrl(),
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  // Set timezone on each new connection
  pool.on('connect', async (client) => {
    await client.query("SET timezone = 'Asia/Kolkata'");
  });

  const dialect = new PostgresDialect({ pool });

  return new Kysely<Database>({
    dialect,
    log(event) {
      if (env.NODE_ENV === 'development' && event.level === 'query') {
        logger.debug({ sql: event.query.sql, params: event.query.parameters }, 'db query');
      }
      if (event.level === 'error') {
        logger.error({ error: event.error }, 'db error');
      }
    },
  });
}

export const db = createDatabase();
