'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiGet } from '@/lib/api';
import Link from 'next/link';

interface ImportAnomalyReport {
  type: string;
  severity: string;
  description: string;
  resolution: string | null;
}

interface ImportReportRow {
  rowNum: number;
  status: 'imported' | 'skipped' | 'flagged' | 'auto_corrected';
  anomalies: ImportAnomalyReport[];
  resultingExpenseId: string | null;
  finalData: Record<string, unknown> | null;
}

interface ImportReport {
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

export default function ImportReportPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.id as string;
  const sessionId = params.sessionId as string;

  const [report, setReport] = React.useState<ImportReport | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<string>('all');

  React.useEffect(() => {
    async function fetchReport() {
      try {
        const data = await apiGet<ImportReport>(`groups/${groupId}/import/${sessionId}/report`);
        setReport(data);
      } catch (err) {
        console.error('Failed to fetch import report:', err);
        setError('Failed to load import report. Make sure the import was committed.');
      } finally {
        setLoading(false);
      }
    }
    if (groupId && sessionId) {
      fetchReport();
    }
  }, [groupId, sessionId]);

  if (loading) {
    return (
      <div className="text-center py-16 text-muted bg-surface rounded-2xl border border-border animate-pulse">
        Loading import report and summary...
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="bg-crimson/10 border border-crimson/30 rounded-2xl p-6 text-crimson space-y-4">
        <div>
          <p className="font-semibold">Error Loading Report</p>
          <p className="text-sm mt-1">{error || 'Report not found.'}</p>
        </div>
        <Link
          href={`/groups/${groupId}`}
          className="inline-block px-4 py-2 bg-surface border border-border text-ink hover:bg-paper rounded-lg font-medium text-sm transition-colors"
        >
          Back to Group Overview
        </Link>
      </div>
    );
  }

  const handleDownloadJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(report, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `import_report_${report.filename.replace(/\s+/g, '_')}_${report.sessionId.slice(0, 8)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const filteredRows = report.rows.filter((row) => {
    if (statusFilter === 'all') return true;
    return row.status === statusFilter;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl text-ink">Import Report</h1>
          <p className="text-muted text-sm mt-1">
            Summary of committed file: <span className="font-semibold text-indigo">{report.filename}</span>
          </p>
        </div>
        
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleDownloadJson}
            className="px-4 py-2.5 bg-surface text-ink border border-border rounded-lg font-semibold hover:bg-paper transition-all text-sm"
          >
            Download JSON Report
          </button>
          
          <Link
            href={`/groups/${groupId}/balances`}
            className="px-4 py-2.5 bg-indigo text-white rounded-lg font-semibold hover:bg-indigo/90 transition-all text-sm"
          >
            View Group Balances
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {[
          { label: 'Total Rows', val: report.summary.total, color: 'text-indigo bg-indigo/5 border-indigo/10' },
          { label: 'Imported', val: report.summary.imported, color: 'text-emerald bg-emerald/5 border-emerald/10' },
          { label: 'Skipped/Rejected', val: report.summary.skipped, color: 'text-crimson bg-crimson/5 border-crimson/10' },
          { label: 'Flagged Issues', val: report.summary.flagged, color: 'text-amber bg-amber/5 border-amber/10' },
          { label: 'Auto-corrected', val: report.summary.autoCorrections, color: 'text-sky bg-sky/5 border-sky/10' },
        ].map((item) => (
          <div key={item.label} className={`rounded-xl border p-4 text-center ${item.color}`}>
            <p className="text-xs text-muted font-medium mb-1">{item.label}</p>
            <p className="font-mono-tabular text-2xl font-bold">{item.val}</p>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        <span className="text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap mr-2">Filter Rows:</span>
        {[
          { label: 'All Rows', value: 'all' },
          { label: 'Imported', value: 'imported' },
          { label: 'Skipped/Rejected', value: 'skipped' },
          { label: 'Auto-corrected', value: 'auto_corrected' },
          { label: 'Flagged & Resolved', value: 'flagged' },
        ].map((tab) => (
          <button
            key={tab.value}
            onClick={() => setStatusFilter(tab.value)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all whitespace-nowrap ${
              statusFilter === tab.value
                ? 'bg-indigo border-indigo text-white'
                : 'bg-surface border-border text-muted hover:bg-paper'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Row Log Details */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-paper/20">
              <th className="px-5 py-4 text-xs font-bold text-muted uppercase tracking-wider w-20">Row</th>
              <th className="px-5 py-4 text-xs font-bold text-muted uppercase tracking-wider w-36">Status</th>
              <th className="px-5 py-4 text-xs font-bold text-muted uppercase tracking-wider">Expense Details & Notes</th>
              <th className="px-5 py-4 text-xs font-bold text-muted uppercase tracking-wider">Anomalies Detected & Resolutions Applied</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50 text-sm">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-12 text-center text-muted">
                  No rows found matching the current filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const finalData = row.finalData || {};
                
                return (
                  <tr key={row.rowNum} className="hover:bg-paper/5 transition-colors align-top">
                    <td className="px-5 py-4 font-mono-tabular font-medium text-ink">
                      #{row.rowNum}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full inline-block ${
                          row.status === 'imported'
                            ? 'bg-emerald text-white'
                            : row.status === 'skipped'
                            ? 'bg-crimson text-white'
                            : row.status === 'auto_corrected'
                            ? 'bg-sky text-white'
                            : 'bg-amber text-white'
                        }`}
                      >
                        {row.status.toUpperCase().replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4 space-y-1">
                      <p className="font-semibold text-ink">{String(finalData.description || '—')}</p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                        <span>Date: {String(finalData.date || '—')}</span>
                        <span>Amount: {String(finalData.amount || '—')} {String(finalData.currency || '—')}</span>
                        <span>Paid by: {String(finalData.paid_by || '—')}</span>
                      </div>
                      {!!finalData.notes && (
                        <p className="text-xs text-muted italic bg-paper/40 p-2 rounded border border-border/20 mt-1.5">
                          Note: {String(finalData.notes)}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {row.anomalies.length === 0 ? (
                        <span className="text-xs text-muted">No anomalies detected.</span>
                      ) : (
                        <div className="space-y-3">
                          {row.anomalies.map((anomaly, idx) => (
                            <div key={idx} className="bg-paper/30 p-2 rounded border border-border/30 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-indigo">{anomaly.type}</span>
                                <span className="text-[10px] uppercase font-bold text-muted bg-paper/60 px-1.5 rounded">
                                  {anomaly.severity}
                                </span>
                              </div>
                              <p className="text-xs text-ink">{anomaly.description}</p>
                              {anomaly.resolution && (
                                <p className="text-xs text-emerald font-semibold mt-1">
                                  ↳ {anomaly.resolution}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
