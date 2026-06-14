import { db } from '../config/database.js';

async function checkLatest() {
  const sessions = await db
    .selectFrom('import_sessions')
    .selectAll()
    .orderBy('started_at', 'desc')
    .limit(5)
    .execute();

  console.log('--- Latest Import Sessions ---');
  for (const s of sessions) {
    console.log(`Session: ${s.id} | Group: ${s.group_id} | Status: ${s.status} | Total: ${s.total_rows} | Flagged: ${s.flagged_rows} | Date: ${s.started_at}`);
  }
  process.exit(0);
}

checkLatest().catch(console.error);
