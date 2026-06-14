import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { getDatabaseUrl } from '../config/env.js';
import { createModuleLogger } from '../config/logger.js';

const log = createModuleLogger('migrator');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Simple migration runner that:
 * 1. Creates a _migrations tracking table if it doesn't exist
 * 2. Reads all .sql files from the migrations directory
 * 3. Runs each migration that hasn't been applied yet, in order
 */
async function runMigrations(): Promise<void> {
  const { Pool } = pg;
  const pool = new Pool({ connectionString: getDatabaseUrl() });
  const client = await pool.connect();

  try {
    // Set IST timezone
    await client.query("SET timezone = 'Asia/Kolkata'");

    // Create migrations tracking table
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // Get already-applied migrations
    const { rows: applied } = await client.query<{ name: string }>(
      'SELECT name FROM _migrations ORDER BY id'
    );
    const appliedSet = new Set(applied.map((r) => r.name));

    // Read migration files
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      log.info('No migration files found');
      return;
    }

    let migrationsRun = 0;

    for (const file of files) {
      if (appliedSet.has(file)) {
        log.debug({ migration: file }, 'Already applied, skipping');
        continue;
      }

      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');

      log.info({ migration: file }, 'Running migration...');

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO _migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        log.info({ migration: file }, '✅ Migration applied');
        migrationsRun++;
      } catch (error) {
        await client.query('ROLLBACK');
        log.error({ migration: file, err: error }, '❌ Migration failed');
        throw error;
      }
    }

    if (migrationsRun === 0) {
      log.info('All migrations are up to date');
    } else {
      log.info({ count: migrationsRun }, 'Migrations completed');
    }
  } finally {
    client.release();
    await pool.end();
  }
}

// Run if called directly
runMigrations().catch((error) => {
  log.fatal({ err: error }, 'Migration runner failed');
  process.exit(1);
});
