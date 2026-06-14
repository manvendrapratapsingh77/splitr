'use client';

import * as React from 'react';
import api from '@/lib/api';

interface Anomaly {
  id: string;
  csvRowNum: number;
  rawRow: Record<string, unknown>;
  anomalyType: string;
  severity: 'info' | 'warning' | 'error' | 'blocking';
  description: string;
  status: 'pending' | 'auto_resolved' | 'approved' | 'rejected';
  resolvedAction: string | null;
  suggestedFix?: Record<string, any> | null;
}

interface Member {
  id: string;
  displayName: string;
  email: string;
}

interface ReviewImportTableProps {
  groupId: string;
  sessionId: string;
  anomalies: Anomaly[];
  members: Member[];
  onResolved: () => void;
}

export function ReviewImportTable({ groupId, sessionId, anomalies, members, onResolved }: ReviewImportTableProps) {
  const [resolvingId, setResolvingId] = React.useState<string | null>(null);
  
  // Custom states per anomaly ID
  const [selectedPayer, setSelectedPayer] = React.useState<Record<string, string>>({});
  const [customDate, setCustomDate] = React.useState<Record<string, string>>({});
  const [selectedNameMap, setSelectedNameMap] = React.useState<Record<string, string>>({});

  const handleResolve = async (anomalyId: string, action: 'approve' | 'reject' | 'custom', data?: Record<string, unknown>) => {
    setResolvingId(anomalyId);
    try {
      await api.patch(`groups/${groupId}/import/${sessionId}/anomalies/${anomalyId}`, {
        json: { action, data },
      });
      onResolved();
    } catch (error) {
      console.error('Failed to resolve anomaly:', error);
    } finally {
      setResolvingId(null);
    }
  };

  if (anomalies.length === 0) {
    return (
      <div className="text-center py-12 text-muted bg-surface rounded-2xl border border-border">
        <p>No anomalies found in this import session.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {anomalies.map((anomaly) => {
        const isResolved = anomaly.status !== 'pending';
        const rawRow = anomaly.rawRow || {};
        
        return (
          <div
            key={anomaly.id}
            className={`bg-surface rounded-xl border p-5 shadow-sm transition-all ${
              isResolved
                ? 'border-emerald/40 bg-emerald/5'
                : anomaly.severity === 'blocking' || anomaly.severity === 'error'
                ? 'border-crimson/40 bg-crimson/5'
                : 'border-amber/40 bg-amber/5'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-2 flex-grow">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-ink bg-paper/60 px-2 py-1 rounded">
                    Row {anomaly.csvRowNum}
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      isResolved
                        ? 'bg-emerald text-white'
                        : anomaly.severity === 'blocking'
                        ? 'bg-crimson text-white'
                        : anomaly.severity === 'error'
                        ? 'badge-crimson'
                        : anomaly.severity === 'warning'
                        ? 'badge-amber'
                        : 'badge-muted'
                    }`}
                  >
                    {isResolved ? 'Resolved' : anomaly.severity.toUpperCase()}
                  </span>
                  <span className="text-sm font-semibold text-indigo">{anomaly.anomalyType}</span>
                </div>
                
                <p className="text-sm text-ink font-medium mt-1">{anomaly.description}</p>
                
                {isResolved && anomaly.resolvedAction && (
                  <div className="text-xs text-emerald font-semibold flex items-center gap-1.5 bg-emerald/15 px-3 py-1 rounded-lg w-fit mt-2">
                    <span>✓</span>
                    <span>{anomaly.resolvedAction}</span>
                  </div>
                )}

                {/* Inline Resolver Form when pending */}
                {!isResolved && (
                  <div className="mt-4 p-4 bg-paper/40 rounded-xl border border-border/40 space-y-4 animate-slide-up">
                    <h4 className="text-xs font-bold text-muted uppercase tracking-wider">Choose Resolution Policy</h4>
                    
                    {/* 1. MISSING PAYER */}
                    {anomaly.anomalyType === 'MISSING_PAYER' && (
                      <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center">
                        <div className="flex-grow">
                          <label className="block text-xs text-muted mb-1 font-medium">Select Payer</label>
                          <select
                            value={selectedPayer[anomaly.id] || ''}
                            onChange={(e) => setSelectedPayer({ ...selectedPayer, [anomaly.id]: e.target.value })}
                            className="w-full text-sm rounded-lg border border-border bg-surface px-3 py-2 text-ink"
                          >
                            <option value="">-- Choose Member --</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.displayName} ({m.email})
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          disabled={!selectedPayer[anomaly.id] || resolvingId === anomaly.id}
                          onClick={() => handleResolve(anomaly.id, 'custom', { paidByUserId: selectedPayer[anomaly.id] })}
                          className="px-4 py-2 bg-indigo text-white text-sm font-medium rounded-lg hover:bg-indigo/90 transition-colors disabled:opacity-50"
                        >
                          Assign Payer
                        </button>
                      </div>
                    )}

                    {/* 2. NAME AMBIGUOUS */}
                    {anomaly.anomalyType === 'NAME_AMBIGUOUS' && (
                      <div className="space-y-3">
                        {anomaly.suggestedFix?.possibleMatches && (
                          <div className="space-y-2">
                            <p className="text-xs text-muted font-medium">Suggested matches:</p>
                            <div className="flex flex-wrap gap-2">
                              {anomaly.suggestedFix.possibleMatches.map((match: any) =>
                                match.candidates.map((cand: any) => (
                                  <button
                                    key={cand.userId}
                                    disabled={resolvingId === anomaly.id}
                                    onClick={() => handleResolve(anomaly.id, 'custom', { resolvedUserId: cand.userId })}
                                    className="px-3 py-1.5 text-xs bg-indigo/10 text-indigo hover:bg-indigo hover:text-white rounded-lg border border-indigo/20 transition-all font-semibold"
                                  >
                                    Map to {cand.displayName}
                                  </button>
                                ))
                              )}
                            </div>
                          </div>
                        )}
                        
                        <div className="border-t border-border/40 pt-3 flex flex-col sm:flex-row gap-3 items-end sm:items-center">
                          <div className="flex-grow">
                            <label className="block text-xs text-muted mb-1 font-medium">Or Map manually</label>
                            <select
                              value={selectedNameMap[anomaly.id] || ''}
                              onChange={(e) => setSelectedNameMap({ ...selectedNameMap, [anomaly.id]: e.target.value })}
                              className="w-full text-sm rounded-lg border border-border bg-surface px-3 py-2 text-ink"
                            >
                              <option value="">-- Choose Member --</option>
                              {members.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.displayName} ({m.email})
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            disabled={!selectedNameMap[anomaly.id] || resolvingId === anomaly.id}
                            onClick={() => handleResolve(anomaly.id, 'custom', { resolvedUserId: selectedNameMap[anomaly.id] })}
                            className="px-4 py-2 bg-indigo text-white text-sm font-medium rounded-lg hover:bg-indigo/90 transition-colors disabled:opacity-50"
                          >
                            Map Member
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 3. DATE AMBIGUOUS / DATE FORMAT */}
                    {(anomaly.anomalyType === 'DATE_AMBIGUOUS' || anomaly.anomalyType === 'DATE_FORMAT') && (
                      <div className="space-y-3">
                        {anomaly.suggestedFix?.confirmedDate && (
                          <div className="flex flex-wrap items-center gap-3">
                            <p className="text-xs text-muted">
                              Suggested default date: <span className="font-semibold text-ink">{anomaly.suggestedFix.confirmedDate}</span>
                            </p>
                            <button
                              disabled={resolvingId === anomaly.id}
                              onClick={() => handleResolve(anomaly.id, 'custom', { confirmedDate: anomaly.suggestedFix?.confirmedDate })}
                              className="px-3 py-1 bg-emerald text-white text-xs font-semibold rounded hover:bg-emerald/90 transition-colors"
                            >
                              Confirm Parsed Date
                            </button>
                          </div>
                        )}
                        
                        <div className="border-t border-border/40 pt-3 flex flex-col sm:flex-row gap-3 items-end sm:items-center">
                          <div className="flex-grow">
                            <label className="block text-xs text-muted mb-1 font-medium">Or select custom date</label>
                            <input
                              type="date"
                              value={customDate[anomaly.id] || ''}
                              onChange={(e) => setCustomDate({ ...customDate, [anomaly.id]: e.target.value })}
                              className="w-full text-sm rounded-lg border border-border bg-surface px-3 py-2 text-ink font-mono-tabular"
                            />
                          </div>
                          <button
                            disabled={!customDate[anomaly.id] || resolvingId === anomaly.id}
                            onClick={() => handleResolve(anomaly.id, 'custom', { confirmedDate: customDate[anomaly.id] })}
                            className="px-4 py-2 bg-indigo text-white text-sm font-medium rounded-lg hover:bg-indigo/90 transition-colors disabled:opacity-50"
                          >
                            Use Custom Date
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 4. PERCENTAGE OVERFLOW */}
                    {anomaly.anomalyType === 'PERCENTAGE_OVERFLOW' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={resolvingId === anomaly.id}
                          onClick={() => handleResolve(anomaly.id, 'custom', { action: 'normalize' })}
                          className="px-4 py-2 bg-indigo text-white text-sm font-medium rounded-lg hover:bg-indigo/90 transition-colors"
                        >
                          Normalize Percentages Proportionally
                        </button>
                      </div>
                    )}

                    {/* 5. EXACT_DUPLICATE or CONFLICTING_DUPLICATE */}
                    {(anomaly.anomalyType === 'EXACT_DUPLICATE' || anomaly.anomalyType === 'CONFLICTING_DUPLICATE') && (
                      <div className="space-y-3">
                        <p className="text-xs text-muted font-medium">
                          Meera&apos;s Policy: You must explicitly choose to keep this entry or discard it.
                        </p>
                        <div className="flex flex-wrap gap-3">
                          <button
                            disabled={resolvingId === anomaly.id}
                            onClick={() => handleResolve(anomaly.id, 'approve')}
                            className="px-4 py-2 bg-emerald text-white text-sm font-medium rounded-lg hover:bg-emerald/90 transition-colors shadow-sm"
                          >
                            Keep This Row
                          </button>
                          <button
                            disabled={resolvingId === anomaly.id}
                            onClick={() => handleResolve(anomaly.id, 'reject')}
                            className="px-4 py-2 bg-crimson text-white text-sm font-medium rounded-lg hover:bg-crimson/90 transition-colors shadow-sm"
                          >
                            Discard/Skip This Row
                          </button>
                        </div>
                      </div>
                    )}

                    {/* FALLBACK FOR GENERAL INFO/WARNINGS */}
                    {anomaly.anomalyType !== 'MISSING_PAYER' &&
                      anomaly.anomalyType !== 'NAME_AMBIGUOUS' &&
                      anomaly.anomalyType !== 'DATE_AMBIGUOUS' &&
                      anomaly.anomalyType !== 'DATE_FORMAT' &&
                      anomaly.anomalyType !== 'PERCENTAGE_OVERFLOW' &&
                      anomaly.anomalyType !== 'EXACT_DUPLICATE' &&
                      anomaly.anomalyType !== 'CONFLICTING_DUPLICATE' && (
                        <div className="flex flex-wrap gap-3">
                          {(anomaly.severity === 'warning' || anomaly.severity === 'info') && (
                            <button
                              onClick={() => handleResolve(anomaly.id, 'approve')}
                              disabled={resolvingId === anomaly.id}
                              className="px-4 py-2 bg-emerald text-white text-sm font-medium rounded-lg hover:bg-emerald/90 transition-colors shadow-sm"
                            >
                              Approve Auto-fix
                            </button>
                          )}
                          <button
                            onClick={() => handleResolve(anomaly.id, 'reject')}
                            disabled={resolvingId === anomaly.id}
                            className="px-4 py-2 bg-paper border border-border text-crimson text-sm font-medium rounded-lg hover:bg-crimson/10 transition-colors"
                          >
                            Skip Row
                          </button>
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
            
            {/* Show raw data context */}
            <div className="mt-4 pt-3 border-t border-border/30">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-2 text-xs font-mono-tabular text-muted">
                <div><span className="text-ink/40 font-medium">Desc:</span> {String(rawRow.description ?? '—')}</div>
                <div><span className="text-ink/40 font-medium">Date:</span> {String(rawRow.date ?? '—')}</div>
                <div><span className="text-ink/40 font-medium">Amount:</span> {String(rawRow.amount ?? '—')} {String(rawRow.currency ?? '—')}</div>
                <div><span className="text-ink/40 font-medium">By:</span> {String(rawRow.paid_by ?? '—')}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
