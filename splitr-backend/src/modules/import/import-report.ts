/**
 * Import Report Generator
 *
 * Generates a JSON report for a completed import session.
 */

import { db } from '../../config/database.js';
import { createModuleLogger } from '../../config/logger.js';

const log = createModuleLogger('import-report');

// ─── Types ───

export interface ImportReportRow {
  rowNum: number;
  status: 'imported' | 'skipped' | 'flagged' | 'auto_corrected';
  anomalies: Array<{
    type: string;
    severity: string;
    description: string;
    resolution: string | null;
  }>;
  resultingExpenseId: string | null;
  finalData: Record<string, unknown> | null;
}

export interface ImportReport {
  sessionId: string;
  filename: string;
  importedAt: string;
  summary: {
    total: number;
    imported: number;
    skipped: number;
    flagged: number;
    autoCorrections: number;
  };
  rows: ImportReportRow[];
}

// ─── Generate Report ───

export async function generateImportReport(sessionId: string): Promise<ImportReport> {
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

  // Get all anomalies for this session
  const anomalies = await db
    .selectFrom('import_anomalies')
    .selectAll()
    .where('import_session_id', '=', sessionId)
    .orderBy('csv_row_num', 'asc')
    .execute();

  // Group anomalies by row number
  const anomaliesByRow = new Map<number, typeof anomalies>();
  for (const anomaly of anomalies) {
    const existing = anomaliesByRow.get(anomaly.csv_row_num) ?? [];
    existing.push(anomaly);
    anomaliesByRow.set(anomaly.csv_row_num, existing);
  }

  // Build row reports
  const rows: ImportReportRow[] = [];
  const totalRows = session.total_rows ?? 0;

  for (let rowNum = 2; rowNum <= totalRows + 1; rowNum++) {
    const rowAnomalies = anomaliesByRow.get(rowNum) ?? [];

    let status: ImportReportRow['status'] = 'imported';
    let resultingExpenseId: string | null = null;

    if (rowAnomalies.length > 0) {
      const hasRejected = rowAnomalies.some((a) => a.status === 'rejected');
      const hasAutoResolved = rowAnomalies.some((a) => a.status === 'auto_resolved');
      const hasPending = rowAnomalies.some((a) => a.status === 'pending');
      const hasSkipAnomaly = rowAnomalies.some(
        (a) => a.anomaly_type === 'ZERO_AMOUNT'
      );

      if (hasRejected || hasSkipAnomaly) {
        status = 'skipped';
      } else if (hasPending) {
        status = 'flagged';
      } else if (hasAutoResolved) {
        status = 'auto_corrected';
      }

      // Get resulting expense ID if any
      const withExpense = rowAnomalies.find((a) => a.resulting_expense_id);
      if (withExpense) {
        resultingExpenseId = withExpense.resulting_expense_id;
      }
    }

    rows.push({
      rowNum,
      status,
      anomalies: rowAnomalies.map((a) => ({
        type: a.anomaly_type,
        severity: a.severity,
        description: a.description,
        resolution: a.resolved_action,
      })),
      resultingExpenseId,
      finalData: rowAnomalies.length > 0 ? (rowAnomalies[0]?.raw_row ?? null) : null,
    });
  }

  const autoCorrections = anomalies.filter((a) => a.status === 'auto_resolved').length;

  const report: ImportReport = {
    sessionId,
    filename: session.filename,
    importedAt: session.completed_at?.toISOString() ?? session.started_at.toISOString(),
    summary: {
      total: totalRows,
      imported: session.imported_rows,
      skipped: session.skipped_rows,
      flagged: session.flagged_rows,
      autoCorrections,
    },
    rows,
  };

  log.info({ sessionId, total: totalRows, imported: session.imported_rows }, 'Import report generated');
  return report;
}
