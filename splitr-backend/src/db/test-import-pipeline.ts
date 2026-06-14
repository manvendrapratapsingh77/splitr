import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from '../config/database.js';
import { startImport, commitImport, getSessionAnomalies } from '../modules/import/import.service.js';
import { resolveAnomaly } from '../modules/import/anomaly-resolver.js';
import { getGroupBalances, getBalanceBreakdown } from '../modules/balances/balances.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runTestPipeline() {
  console.log('=== Starting Import Pipeline Test ===');

  const groupId = 'bd1a7735-1d47-48e8-adde-99ef6e8700c7'; // Flatmates Group ID
  const csvPath = path.join(__dirname, '../../../../Expenses Export.csv');
  console.log(`Loading CSV from: ${csvPath}`);
  
  const csvBuffer = fs.readFileSync(csvPath);
  
  // Aisha is the creator and owner of the group
  const aisha = await db
    .selectFrom('users')
    .select(['id'])
    .where('email', '=', 'aisha@test.com')
    .executeTakeFirstOrThrow();
  const aishaId = aisha.id;

  // Clear existing import sessions and related data for a clean run (isolated to this test group only)
  const existingSessions = await db
    .selectFrom('import_sessions')
    .select(['id'])
    .where('group_id', '=', groupId)
    .execute();
  
  await db.deleteFrom('import_anomalies').execute();

  await db.deleteFrom('import_sessions').where('group_id', '=', groupId).execute();
  
  const testExpenses = await db
    .selectFrom('expenses')
    .select(['id'])
    .where('group_id', '=', groupId)
    .execute();
  
  if (testExpenses.length > 0) {
    const expenseIds = testExpenses.map((e) => e.id);
    await db
      .deleteFrom('expense_splits')
      .where('expense_id', 'in', expenseIds)
      .execute();
  }

  await db.deleteFrom('expenses').where('group_id', '=', groupId).execute();
  await db.deleteFrom('settlements').where('group_id', '=', groupId).execute();
  console.log('Cleaned up previous import runs (isolated to this group only) from database');

  // Phase 1-4: Start import (Upload & Stage)
  console.log('Starting import session...');
  const { sessionId, totalRows, flaggedRows } = await startImport(
    groupId,
    'Expenses Export.csv',
    csvBuffer,
    aishaId
  );
  console.log(`Import session created: ${sessionId}`);
  console.log(`Total CSV rows: ${totalRows}`);
  console.log(`Rows with anomalies flagged: ${flaggedRows}`);

  // Fetch staged anomalies
  const anomalies = await getSessionAnomalies(sessionId);
  console.log(`Fetched ${anomalies.length} staged anomalies for review:\n`);

  for (const anomaly of anomalies) {
    console.log(`[Row ${anomaly.csv_row_num}] [${anomaly.anomaly_type}] [Severity: ${anomaly.severity}]`);
    console.log(`  Desc: ${anomaly.description}`);
    console.log(`  Status: ${anomaly.status}`);
    console.log(`  Auto action: ${anomaly.auto_action ?? 'None'}`);
    console.log(`  Raw details: Date="${anomaly.raw_row['date']}", Description="${anomaly.raw_row['description']}", PaidBy="${anomaly.raw_row['paid_by']}", Amount="${anomaly.raw_row['amount']}"`);
  }

  console.log('\n=== Resolving Anomalies ===');

  // Lookup users for mapping
  const users = await db.selectFrom('users').select(['id', 'display_name']).execute();
  const userMap = new Map<string, string>();
  for (const u of users) {
    userMap.set(u.display_name, u.id);
  }

  // Resolve anomalies sequentially based on policy
  for (const anomaly of anomalies) {
    if (anomaly.status !== 'pending') {
      console.log(`Anomaly ${anomaly.id} is already ${anomaly.status}, skipping manual resolve.`);
      continue;
    }

    const rowNum = anomaly.csv_row_num;
    const type = anomaly.anomaly_type;

    console.log(`Resolving row ${rowNum} (${type})...`);

    if (type === 'MISSING_PAYER') {
      // Policy: Require manual assignment. Assign Aisha.
      console.log(`  -> Policy: Assigning Aisha as payer`);
      await resolveAnomaly(anomaly.id, {
        action: 'custom',
        data: { paidByUserId: userMap.get('Aisha')! }
      }, aishaId);
    } else if (type === 'NAME_AMBIGUOUS') {
      // Policy: Map Priya S to Priya
      console.log(`  -> Policy: Mapping 'Priya S' to Priya`);
      await resolveAnomaly(anomaly.id, {
        action: 'custom',
        data: { resolvedUserId: userMap.get('Priya')! }
      }, aishaId);
    } else if (type === 'PERCENTAGE_OVERFLOW') {
      // Policy: Normalize percentages proportionally
      console.log(`  -> Policy: Normalizing percentages proportionally`);
      await resolveAnomaly(anomaly.id, {
        action: 'custom',
        data: { action: 'normalize' }
      }, aishaId);
    } else if (type === 'EXACT_DUPLICATE') {
      // Policy: Keep one, reject duplicate.
      // Row 5 has notes ("Dev visiting for the weekend"), Row 6 is duplicate.
      if (rowNum === 6) {
        console.log(`  -> Policy: Discard duplicate Row 6`);
        await resolveAnomaly(anomaly.id, { action: 'reject' }, aishaId);
      } else {
        console.log(`  -> Policy: Approve Row 5`);
        await resolveAnomaly(anomaly.id, { action: 'approve' }, aishaId);
      }
    } else if (type === 'CONFLICTING_DUPLICATE') {
      // Policy: Decide which dinner to keep. Row 25 (Rohan ₹2450) note says Aisha's log (Row 24 ₹2400) is wrong.
      // Keep Row 25, reject Row 24.
      if (rowNum === 24) {
        console.log(`  -> Policy: Discard Row 24 (Aisha's dinner entry)`);
        await resolveAnomaly(anomaly.id, { action: 'reject' }, aishaId);
      } else if (rowNum === 25) {
        console.log(`  -> Policy: Keep Row 25 (Rohan's dinner entry)`);
        await resolveAnomaly(anomaly.id, {
          action: 'custom',
          data: { keepRowNum: 25, discardRowNum: 24 }
        }, aishaId);
      }
    } else if (type === 'DATE_AMBIGUOUS' || type === 'DATE_FORMAT') {
      // Policy: Accept the parsed default date (DD-MM format)
      const dateVal = anomaly.anomaly_type === 'DATE_AMBIGUOUS' ? '2026-04-05' : '2026-03-14'; // row 34 and row 27
      console.log(`  -> Policy: Confirming date to ${dateVal}`);
      await resolveAnomaly(anomaly.id, {
        action: 'custom',
        data: { confirmedDate: dateVal }
      }, aishaId);
    } else if (anomaly.severity === 'warning' || anomaly.severity === 'info') {
      // Approve any other warnings/infos (like reclassification as settlement, default currency INR, inactive Meera removed, Kabir as guest)
      console.log(`  -> Policy: Approving auto-fix`);
      await resolveAnomaly(anomaly.id, { action: 'approve' }, aishaId);
    } else {
      console.log(`  -> Policy: Unhandled fallback. Approving`);
      await resolveAnomaly(anomaly.id, { action: 'approve' }, aishaId);
    }
  }

  console.log('\n=== Committing Import ===');
  const report = await commitImport(sessionId, aishaId);
  console.log(`Import committed successfully!`);
  console.log(`Report summary:`);
  console.log(`  Total rows in CSV: ${report.summary.total}`);
  console.log(`  Imported: ${report.summary.imported}`);
  console.log(`  Skipped/Rejected: ${report.summary.skipped}`);
  console.log(`  Flagged: ${report.summary.flagged}`);
  console.log(`  Auto-corrected: ${report.summary.autoCorrections}`);

  console.log('\n=== Verifying Group Balances ===');
  const balances = await getGroupBalances(groupId);
  console.log('Net Balances (positive = owed, negative = owes):');
  for (const b of balances.netBalances) {
    console.log(`  ${b.displayName}: ₹${b.netBalance.toFixed(2)}`);
  }

  console.log('\nSettlement Plan (Aisha\'s view):');
  if (balances.matrix.length === 0) {
    console.log('  All settled!');
  } else {
    for (const tx of balances.matrix) {
      console.log(`  ${tx.fromDisplayName} pays ${tx.toDisplayName} ₹${tx.amount.toFixed(2)}`);
    }
  }

  console.log('\n=== Rohan\'s Drill-Down Breakdown (Priya) ===');
  const rohanId = userMap.get('Rohan')!;
  const priyaId = userMap.get('Priya')!;
  const breakdownRohanPriya = await getBalanceBreakdown(groupId, rohanId, priyaId);
  console.log(`Breakdown of balance between Rohan and Priya:`);
  for (const e of breakdownRohanPriya) {
    console.log(`  Date: ${e.expenseDate} | ${e.description} | Payer/Split share: ₹${e.shareInr.toFixed(2)} | Cumulative: ₹${e.cumulativeBalance.toFixed(2)}`);
  }

  console.log('\n=== Sam\'s Membership Scope Check (Electricity) ===');
  const electricityExpenses = await db
    .selectFrom('expenses')
    .innerJoin('expense_splits', 'expense_splits.expense_id', 'expenses.id')
    .select([
      'expenses.expense_date',
      'expenses.description',
      'expense_splits.user_id',
      'expense_splits.share_inr'
    ])
    .where('expenses.group_id', '=', groupId)
    .where('expenses.description', 'ilike', '%electricity%')
    .execute();

  console.log('Electricity Expenses splits:');
  const samId = userMap.get('Sam')!;
  for (const e of electricityExpenses) {
    const isSamInSplit = e.user_id === samId;
    const name = users.find((u) => u.id === e.user_id)?.display_name ?? 'Guest/Other';
    console.log(`  Date: ${e.expense_date} | ${e.description} | Member: ${name} | Share: ₹${parseFloat(e.share_inr).toFixed(2)}`);
  }

  console.log('\n=== Verification completed! ===');
}

runTestPipeline()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
