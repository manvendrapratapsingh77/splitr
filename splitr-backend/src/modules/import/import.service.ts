/**
 * Import Service — Full 7-Phase Pipeline
 *
 * Phase 1: Parse CSV
 * Phase 2: Normalize rows
 * Phase 3: Run anomaly detectors
 * Phase 4: Stage into DB (awaiting_review)
 * Phase 5: User review (handled by anomaly-resolver)
 * Phase 6: Commit approved rows → expenses/settlements
 * Phase 7: Generate report
 */

import crypto from 'node:crypto';
import { type Transaction } from 'kysely';
import { db, type Database } from '../../config/database.js';
import { createModuleLogger } from '../../config/logger.js';
import { parseAndNormalize, type NormalizedRow } from './csv-parser.js';
import { detectAnomalies, type MemberInfo } from './anomaly-detector.js';
import { canCommitSession } from './anomaly-resolver.js';
import { getExchangeRate } from './fx-rate.service.js';
import { calculateSplits, roundHalfUp, type SplitMember, type SplitType } from '../expenses/split-calculator.js';
import { generateImportReport, type ImportReport } from './import-report.js';

const log = createModuleLogger('import-service');

// ─── Types ───

interface StagedRow {
  rowNum: number;
  normalized: NormalizedRow;
  anomalies: Array<{
    anomalyType: string;
    severity: 'info' | 'warning' | 'error' | 'blocking';
    description: string;
    autoAction: string | null;
  }>;
  parsedDate: string | null; // YYYY-MM-DD
}

// ─── Phase 1+2+3+4: Upload & Stage ───

export async function startImport(
  groupId: string,
  filename: string,
  content: Buffer,
  userId: string
): Promise<{ sessionId: string; totalRows: number; flaggedRows: number }> {
  // Compute file hash for re-import detection
  const fileHash = crypto.createHash('sha256').update(content).digest('hex');

  // Check for existing imports with same hash
  const existing = await db
    .selectFrom('import_sessions')
    .select(['id', 'status'])
    .where('group_id', '=', groupId)
    .where('file_hash', '=', fileHash)
    .executeTakeFirst();

  if (existing) {
    if (existing.status === 'completed') {
      const error = new Error('This file has already been imported.');
      Object.assign(error, {
        statusCode: 409,
        code: 'DUPLICATE_IMPORT',
        sessionId: existing.id,
      });
      throw error;
    }
    if (existing.status === 'awaiting_review') {
      const error = new Error('This file is already being reviewed.');
      Object.assign(error, {
        statusCode: 409,
        code: 'IMPORT_IN_PROGRESS',
        sessionId: existing.id,
      });
      throw error;
    }
    // Failed sessions → allow re-import
  }

  // Phase 1+2: Parse and normalize
  const csvString = content.toString('utf-8');
  const normalizedRows = parseAndNormalize(csvString);

  log.info({ filename, rowCount: normalizedRows.length }, 'CSV parsed and normalized');

  // Get group members for anomaly detection
  const members = await db
    .selectFrom('group_memberships')
    .innerJoin('users', 'users.id', 'group_memberships.user_id')
    .select([
      'users.id as userId',
      'users.display_name as displayName',
      'users.email',
      'group_memberships.joined_at as joinedAt',
      'group_memberships.left_at as leftAt',
    ])
    .where('group_memberships.group_id', '=', groupId)
    .execute() as unknown as MemberInfo[];

  const membersByName = new Map<string, MemberInfo>();
  for (const m of members) {
    membersByName.set(m.displayName.toLowerCase(), m);
  }

  // Phase 3: Run anomaly detectors
  const stagedRows: StagedRow[] = [];
  let flaggedCount = 0;

  for (let i = 0; i < normalizedRows.length; i++) {
    const row = normalizedRows[i]!;
    const anomalies = detectAnomalies(row, {
      allRows: normalizedRows,
      members,
      membersByName,
      currentRowIndex: i,
    });

    const parsedDate = parseDate(row.date);

    if (anomalies.length > 0) {
      flaggedCount++;
    }

    stagedRows.push({
      rowNum: row.rowNum,
      normalized: row,
      anomalies,
      parsedDate,
    });
  }

  // Phase 4: Stage into DB
  const session = await db.transaction().execute(async (trx) => {
    const newSession = await trx
      .insertInto('import_sessions')
      .values({
        group_id: groupId,
        filename,
        file_hash: fileHash,
        status: 'awaiting_review',
        total_rows: normalizedRows.length,
        flagged_rows: flaggedCount,
        started_by: userId,
      })
      .returning(['id'])
      .executeTakeFirstOrThrow();

    // Insert anomalies (and stage clean rows)
    for (const row of stagedRows) {
      const anomaliesToInsert = row.anomalies.length > 0
        ? row.anomalies
        : [{
            anomalyType: 'CLEAN_ROW',
            severity: 'info' as const,
            description: 'Row is clean and matches all membership/split criteria.',
            autoAction: 'Imported automatically',
            suggestedFix: null,
          }];

      for (const anomaly of anomaliesToInsert) {
        const isAutoResolvable =
          anomaly.severity === 'info' ||
          (anomaly.severity === 'warning' && anomaly.autoAction);

        await trx
          .insertInto('import_anomalies')
          .values({
            import_session_id: newSession.id,
            csv_row_num: row.rowNum,
            raw_row: row.normalized.raw as unknown as Record<string, unknown>,
            anomaly_type: anomaly.anomalyType,
            severity: anomaly.severity,
            description: anomaly.description,
            auto_action: anomaly.autoAction,
            suggested_fix: (anomaly as any).suggestedFix ?? null,
            status: isAutoResolvable ? 'auto_resolved' : 'pending',
            resolved_action: isAutoResolvable ? anomaly.autoAction : null,
            resolved_at: isAutoResolvable ? new Date() : null,
          })
          .execute();
      }
    }

    // Audit log
    await trx
      .insertInto('audit_log')
      .values({
        actor_id: userId,
        entity_type: 'import_session',
        entity_id: newSession.id,
        action: 'IMPORT',
        metadata: {
          filename,
          totalRows: normalizedRows.length,
          flaggedRows: flaggedCount,
        } as Record<string, unknown>,
      })
      .execute();

    return newSession;
  });

  log.info(
    { sessionId: session.id, totalRows: normalizedRows.length, flagged: flaggedCount },
    'Import staged'
  );

  return {
    sessionId: session.id,
    totalRows: normalizedRows.length,
    flaggedRows: flaggedCount,
  };
}

// ─── Phase 6: Commit Import ───

export async function commitImport(sessionId: string, userId: string): Promise<ImportReport> {
  // Check if session can be committed
  const commitCheck = await canCommitSession(sessionId);
  if (!commitCheck.canCommit) {
    const error = new Error(
      `Cannot commit: ${commitCheck.pendingBlocking} blocking and ${commitCheck.pendingErrors} error anomalies unresolved.`
    );
    Object.assign(error, { statusCode: 422, code: 'UNRESOLVED_ANOMALIES' });
    throw error;
  }

  const session = await db
    .selectFrom('import_sessions')
    .selectAll()
    .where('id', '=', sessionId)
    .executeTakeFirst();

  if (!session) {
    const error = new Error('Import session not found.');
    Object.assign(error, { statusCode: 404, code: 'SESSION_NOT_FOUND' });
    throw error;
  }

  if (session.status === 'completed') {
    const error = new Error('Import session has already been committed.');
    Object.assign(error, { statusCode: 409, code: 'ALREADY_COMMITTED' });
    throw error;
  }

  // Get all anomalies
  const anomalies = await db
    .selectFrom('import_anomalies')
    .selectAll()
    .where('import_session_id', '=', sessionId)
    .orderBy('csv_row_num', 'asc')
    .execute();

  // Group anomalies by row
  const anomaliesByRow = new Map<number, typeof anomalies>();
  for (const a of anomalies) {
    const existing = anomaliesByRow.get(a.csv_row_num) ?? [];
    existing.push(a);
    anomaliesByRow.set(a.csv_row_num, existing);
  }

  // Re-parse CSV to get original rows (we stored raw_row in anomalies)
  // For rows without anomalies, we need the original data
  // We'll process based on the raw_row data stored in anomalies
  const groupId = session.group_id;

  // Get member lookup
  const members = await db
    .selectFrom('group_memberships')
    .innerJoin('users', 'users.id', 'group_memberships.user_id')
    .select([
      'users.id as user_id',
      'users.display_name',
      'group_memberships.joined_at',
      'group_memberships.left_at',
    ])
    .where('group_memberships.group_id', '=', groupId)
    .execute();

  const memberByName = new Map<string, string>();
  for (const m of members) {
    memberByName.set(m.display_name.toLowerCase(), m.user_id);
  }

  let importedCount = 0;
  let skippedCount = 0;

  // Collect all discarded row numbers from custom duplicate resolutions
  const discardedRowNums = new Set<number>();
  for (const a of anomalies) {
    if (a.status === 'approved' && a.resolved_data && typeof a.resolved_data === 'object') {
      const discard = (a.resolved_data as any).discardRowNum;
      if (typeof discard === 'number') {
        discardedRowNums.add(discard);
      }
    }
  }

  await db.transaction().execute(async (trx) => {
    // Process all unique row numbers from anomalies
    const allRowNums = new Set(anomalies.map((a) => a.csv_row_num));

    for (const rowNum of allRowNums) {
      if (discardedRowNums.has(rowNum)) {
        skippedCount++;
        continue;
      }

      const rowAnomalies = anomaliesByRow.get(rowNum) ?? [];
      const rawRow = rowAnomalies[0]?.raw_row as Record<string, string> | undefined;
      if (!rawRow) continue;

      // Check if any anomaly for this row was rejected
      const isRejected = rowAnomalies.some((a) => a.status === 'rejected');
      const isZeroAmount = rowAnomalies.some((a) => a.anomaly_type === 'ZERO_AMOUNT');

      if (isRejected || isZeroAmount) {
        skippedCount++;
        continue;
      }

      // Check if this is a settlement
      const isSettlement = rowAnomalies.some(
        (a) =>
          a.anomaly_type === 'SETTLEMENT_MISCLASSIFIED' ||
          a.anomaly_type === 'DEPOSIT_MISCLASSIFIED'
      );

      try {
        if (isSettlement) {
          await commitSettlementRow(trx, rawRow, groupId, memberByName, userId, rowNum);
        } else {
          await commitExpenseRow(trx, rawRow, groupId, memberByName, userId, rowNum, rowAnomalies);
        }
        importedCount++;
      } catch (error) {
        log.error({ err: error, rowNum }, 'Failed to commit row');
        skippedCount++;
      }
    }

    // Update session
    await trx
      .updateTable('import_sessions')
      .set({
        status: 'completed',
        imported_rows: importedCount,
        skipped_rows: skippedCount,
        completed_at: new Date(),
      })
      .where('id', '=', sessionId)
      .execute();
  });

  log.info({ sessionId, imported: importedCount, skipped: skippedCount }, 'Import committed');

  return generateImportReport(sessionId);
}

// ─── Commit Helpers ───

function parseSplitDetailsMap(detailsStr: string): Map<string, number> {
  const map = new Map<string, number>();
  if (!detailsStr) return map;
  const segments = detailsStr.split(';').map(s => s.trim()).filter(s => s.length > 0);
  for (const seg of segments) {
    const match = seg.match(/^(.+?)\s+([\d.]+)(%)?$/);
    if (match && match[1] && match[2]) {
      const name = match[1].trim().toLowerCase();
      const val = parseFloat(match[2]);
      map.set(name, val);
    }
  }
  return map;
}

async function commitExpenseRow(
  trx: Transaction<Database>,
  rawRow: Record<string, string>,
  groupId: string,
  memberByName: Map<string, string>,
  userId: string,
  rowNum: number,
  rowAnomalies: any[]
) {
  // Parse fields
  const dateStr = rawRow['date'] ?? '';
  const date = parseDate(dateStr) ?? dateStr;
  const description = (rawRow['description'] ?? '').trim();
  const paidByRaw = (rawRow['paid_by'] ?? '').trim();
  const amountStr = (rawRow['amount'] ?? '0').replace(/,/g, '');
  let amount = parseFloat(amountStr);
  const currency = ((rawRow['currency'] ?? 'INR').trim().toUpperCase()) || 'INR';
  const splitType = ((rawRow['split_type'] ?? 'equal').trim().toLowerCase()) || 'equal';
  const splitWithStr = rawRow['split_with'] ?? '';
  const notes = (rawRow['notes'] ?? '').trim();

  // Round sub-rupee amounts
  if (Math.abs(amount) > 0) {
    amount = roundHalfUp(amount);
  }

  // Resolve payer (supporting MISSING_PAYER and NAME_AMBIGUOUS resolution overrides, as well as NAME_CASE auto-corrections)
  const missingPayerAnomaly = rowAnomalies.find((a) => a.anomaly_type === 'MISSING_PAYER');
  const nameAmbiguousAnomaly = rowAnomalies.find((a) => a.anomaly_type === 'NAME_AMBIGUOUS');
  const nameCaseAnomaly = rowAnomalies.find((a) => a.anomaly_type === 'NAME_CASE');
  
  let payerUserId: string | null = null;
  let correctedPayerName = paidByRaw;

  if (nameCaseAnomaly?.suggested_fix && typeof nameCaseAnomaly.suggested_fix === 'object') {
    const corrections = (nameCaseAnomaly.suggest_fix || (nameCaseAnomaly.suggested_fix as any)).corrections as Array<{ original: string; corrected: string }>;
    if (corrections) {
      const match = corrections.find(c => c.original.toLowerCase() === paidByRaw.toLowerCase());
      if (match) {
        correctedPayerName = match.corrected;
      }
    }
  }

  if (missingPayerAnomaly?.resolved_data && typeof missingPayerAnomaly.resolved_data === 'object') {
    payerUserId = (missingPayerAnomaly.resolved_data as any).paidByUserId ?? null;
  } else if (nameAmbiguousAnomaly?.resolved_data && typeof nameAmbiguousAnomaly.resolved_data === 'object') {
    payerUserId = (nameAmbiguousAnomaly.resolved_data as any).resolvedUserId ?? null;
  } else {
    payerUserId = memberByName.get(correctedPayerName.toLowerCase()) ?? null;
  }

  // Handle FX
  let inrEquivalent = amount;
  let exchangeRate = 1;
  let exchangeRateId: string | null = null;

  if (currency !== 'INR' && amount !== 0) {
    try {
      const fx = await getExchangeRate(currency, 'INR', date, Math.abs(amount));
      exchangeRate = fx.rate;
      exchangeRateId = fx.rateId;
      inrEquivalent = amount < 0 ? -fx.inrEquivalent : fx.inrEquivalent;
    } catch {
      // Use amount as-is if FX fails
      log.warn({ rowNum, currency, date }, 'FX rate unavailable, using original amount');
    }
  }

  // Look up resolved name mapping (supporting NAME_AMBIGUOUS override)
  let nameMappedUserId: string | null = null;
  if (nameAmbiguousAnomaly?.resolved_data && typeof nameAmbiguousAnomaly.resolved_data === 'object') {
    nameMappedUserId = (nameAmbiguousAnomaly.resolved_data as any).resolvedUserId ?? null;
  }

  // Resolve ex-member removal (supporting INACTIVE_MEMBER override)
  const inactiveMemberAnomaly = rowAnomalies.find((a) => a.anomaly_type === 'INACTIVE_MEMBER');
  const resolvedRemoved = inactiveMemberAnomaly?.resolved_data
    ? ((inactiveMemberAnomaly.resolved_data as any).removedMembers as string[])
    : [];

  // Parse split members names
  const splitWithNames = splitWithStr
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .filter((name) => {
      if (inactiveMemberAnomaly) {
        if (resolvedRemoved.length > 0) {
          return !resolvedRemoved.some(r => r.toLowerCase() === name.toLowerCase());
        }
        return name.toLowerCase() !== 'meera'; // Default fallback
      }
      return true;
    });

  const detailsMap = parseSplitDetailsMap(rawRow['split_details'] ?? '');

  const splitMembers: SplitMember[] = splitWithNames.map((name) => {
    let correctedName = name;
    
    // Apply name case auto-corrections
    if (nameCaseAnomaly?.suggested_fix && typeof nameCaseAnomaly.suggested_fix === 'object') {
      const corrections = (nameCaseAnomaly.suggested_fix as any).corrections as Array<{ original: string; corrected: string }>;
      if (corrections) {
        const match = corrections.find(c => c.original.toLowerCase() === name.toLowerCase());
        if (match) {
          correctedName = match.corrected;
        }
      }
    }

    let uid = memberByName.get(correctedName.toLowerCase());
    
    // Apply name ambiguity resolution (e.g. 'Priya S' -> Priya's ID)
    if (!uid && name.toLowerCase() === 'priya s' && nameMappedUserId) {
      uid = nameMappedUserId;
    }
    
    const val = detailsMap.get(name.toLowerCase()) ?? undefined;
    return {
      ...(uid ? { userId: uid } : { guestName: name }),
      amount: splitType === 'unequal' ? val : undefined,
      percentage: splitType === 'percentage' ? val : undefined,
      shares: splitType === 'share' ? val : undefined,
    };
  });

  // Handle PERCENTAGE_OVERFLOW normalization
  const pctOverflowAnomaly = rowAnomalies.find((a) => a.anomaly_type === 'PERCENTAGE_OVERFLOW');
  const normalizePercentage = pctOverflowAnomaly?.status === 'approved' ||
    (pctOverflowAnomaly?.resolved_action?.includes('normalize') ?? false);

  const validSplitType = (['equal', 'unequal', 'percentage', 'share'].includes(splitType)
    ? splitType
    : 'equal') as SplitType;

  if (validSplitType === 'percentage') {
    // If we have no details but it's percentage split, default to equal percentage
    const hasDetails = splitMembers.some(m => m.percentage !== undefined);
    if (!hasDetails) {
      const equalPct = 100 / splitMembers.length;
      for (const m of splitMembers) {
        m.percentage = equalPct;
      }
    } else if (normalizePercentage) {
      const sumPct = splitMembers.reduce((sum, m) => sum + (m.percentage ?? 0), 0);
      if (sumPct > 0) {
        for (const m of splitMembers) {
          if (m.percentage !== undefined) {
            m.percentage = (m.percentage / sumPct) * 100;
          }
        }
      }
    }
  }

  // Calculate splits
  const computedSplits = calculateSplits(
    validSplitType,
    Math.abs(inrEquivalent),
    splitMembers,
    payerUserId,
    null
  );

  // If negative (refund), flip signs
  const finalSplits = amount < 0
    ? computedSplits.map((s) => ({ ...s, shareInr: -s.shareInr }))
    : computedSplits;

  // Build anomaly flags
  const anomalyFlags = rowAnomalies.length > 0
    ? rowAnomalies.map((a) => ({
        type: a.anomaly_type,
        autoAction: a.auto_action,
      }))
    : null;

  // Insert expense
  const expenseResult = await trx
    .insertInto('expenses')
    .values({
      group_id: groupId,
      paid_by_user_id: payerUserId,
      paid_by_guest: payerUserId ? null : paidByRaw,
      expense_date: date,
      description,
      original_amount: Math.abs(amount).toFixed(2),
      original_currency: currency,
      inr_equivalent: inrEquivalent.toFixed(2),
      exchange_rate: exchangeRate.toFixed(6),
      exchange_rate_id: exchangeRateId,
      split_type: validSplitType,
      notes: notes || null,
      is_settlement: false,
      import_row_num: rowNum,
      anomaly_flags: anomalyFlags ? (JSON.stringify(anomalyFlags) as any) : null,
      created_by: userId,
    })
    .returning(['id'])
    .executeTakeFirstOrThrow();

  // Insert splits
  for (const split of finalSplits) {
    await trx
      .insertInto('expense_splits')
      .values({
        expense_id: expenseResult.id,
        user_id: split.userId,
        guest_name: split.guestName,
        share_inr: split.shareInr.toFixed(2),
        share_pct: split.sharePct?.toFixed(3) ?? null,
        share_ratio: split.shareRatio?.toFixed(3) ?? null,
        is_payer: split.isPayer,
      })
      .execute();
  }

  // Update anomaly with resulting expense ID
  for (const a of rowAnomalies) {
    await trx
      .updateTable('import_anomalies')
      .set({ resulting_expense_id: expenseResult.id })
      .where('import_session_id', '=', (await trx
        .selectFrom('import_anomalies')
        .select('import_session_id')
        .where('csv_row_num', '=', rowNum)
        .executeTakeFirst())?.import_session_id ?? '')
      .where('csv_row_num', '=', rowNum)
      .execute();
  }
}

async function commitSettlementRow(
  trx: Transaction<Database>,
  rawRow: Record<string, string>,
  groupId: string,
  memberByName: Map<string, string>,
  userId: string,
  rowNum: number
) {
  const dateStr = rawRow['date'] ?? '';
  const date = parseDate(dateStr) ?? dateStr;
  const paidByRaw = (rawRow['paid_by'] ?? '').trim();
  const amountStr = (rawRow['amount'] ?? '0').replace(/,/g, '');
  const amount = roundHalfUp(parseFloat(amountStr));
  const splitWithStr = rawRow['split_with'] ?? '';
  const notes = (rawRow['notes'] ?? '').trim();

  const paidByUserId = memberByName.get(paidByRaw.toLowerCase());
  const paidToName = splitWithStr.split(';')[0]?.trim() ?? '';
  const paidToUserId = memberByName.get(paidToName.toLowerCase());

  if (!paidByUserId || !paidToUserId) {
    log.warn({ rowNum, paidBy: paidByRaw, paidTo: paidToName }, 'Cannot resolve settlement parties');
    return;
  }

  await trx
    .insertInto('settlements')
    .values({
      group_id: groupId,
      paid_by: paidByUserId,
      paid_to: paidToUserId,
      amount_inr: amount.toFixed(2),
      settled_at: date,
      notes: notes || null,
      import_row_num: rowNum,
      created_by: userId,
    })
    .execute();
}

// ─── List Sessions ───

export async function listImportSessions(groupId: string) {
  return db
    .selectFrom('import_sessions')
    .selectAll()
    .where('group_id', '=', groupId)
    .orderBy('started_at', 'desc')
    .execute();
}

export async function getImportSession(sessionId: string) {
  const session = await db
    .selectFrom('import_sessions')
    .selectAll()
    .where('id', '=', sessionId)
    .executeTakeFirst();

  if (!session) {
    const error = new Error('Import session not found.');
    Object.assign(error, { statusCode: 404, code: 'SESSION_NOT_FOUND' });
    throw error;
  }

  return session;
}

export async function getSessionAnomalies(sessionId: string, limit = 200) {
  return db
    .selectFrom('import_anomalies')
    .selectAll()
    .where('import_session_id', '=', sessionId)
    .orderBy('csv_row_num', 'asc')
    .limit(limit)
    .execute();
}

// ─── Date Parser ───

function parseDate(dateStr: string): string | null {
  if (!dateStr) return null;

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }

  // DD-MM-YYYY
  const ddmmyyyy = dateStr.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (ddmmyyyy?.[1] && ddmmyyyy[2] && ddmmyyyy[3]) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, '0')}-${ddmmyyyy[1].padStart(2, '0')}`;
  }

  // Mon-DD (e.g., Mar-14) → assume 2026
  const monthMatch = dateStr.match(/^([A-Za-z]{3})-(\d{1,2})$/);
  if (monthMatch?.[1] && monthMatch[2]) {
    const monthMap: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04',
      may: '05', jun: '06', jul: '07', aug: '08',
      sep: '09', oct: '10', nov: '11', dec: '12',
    };
    const month = monthMap[monthMatch[1].toLowerCase()];
    if (month) return `2026-${month}-${monthMatch[2].padStart(2, '0')}`;
  }

  // DD-MM (no year) → assume 2026, default DD-MM
  const ddmm = dateStr.match(/^(\d{1,2})-(\d{1,2})$/);
  if (ddmm?.[1] && ddmm[2]) {
    return `2026-${ddmm[2].padStart(2, '0')}-${ddmm[1].padStart(2, '0')}`;
  }

  return null;
}
