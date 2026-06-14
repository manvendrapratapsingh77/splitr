'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiGet, apiPost } from '@/lib/api';
import { ReviewImportTable } from '@/components/import/ReviewImportTable';

interface Anomaly {
  id: string;
  csvRowNum: number;
  rawRow: Record<string, unknown>;
  anomalyType: string;
  severity: 'info' | 'warning' | 'error' | 'blocking';
  description: string;
  status: 'pending' | 'auto_resolved' | 'approved' | 'rejected';
  resolvedAction: string | null;
  suggestedFix: Record<string, any> | null;
}

interface Member {
  id: string;
  displayName: string;
  email: string;
}

interface ImportSession {
  id: string;
  filename: string;
  status: string;
  totalRows: number | null;
  flaggedRows: number | null;
}

export default function ImportSessionPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.id as string;
  const sessionId = params.sessionId as string;

  const [session, setSession] = React.useState<ImportSession | null>(null);
  const [anomalies, setAnomalies] = React.useState<Anomaly[]>([]);
  const [members, setMembers] = React.useState<Member[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [committing, setCommitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fetchData = React.useCallback(async () => {
    try {
      const [sessionData, anomaliesData, membersData] = await Promise.all([
        apiGet<ImportSession>(`groups/${groupId}/import/${sessionId}`),
        apiGet<Anomaly[]>(`groups/${groupId}/import/${sessionId}/anomalies`),
        apiGet<Member[]>(`groups/${groupId}/members`),
      ]);
      setSession(sessionData);
      setAnomalies(anomaliesData);
      setMembers(membersData);
      setError(null);
    } catch (err) {
      console.error('Failed to load import session data:', err);
      setError('Failed to load import session details. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [groupId, sessionId]);

  React.useEffect(() => {
    if (groupId && sessionId) {
      fetchData();
    }
  }, [groupId, sessionId, fetchData]);

  if (loading) {
    return (
      <div className="text-center py-16 text-muted bg-surface rounded-2xl border border-border animate-pulse">
        Loading import details and staging queue...
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="bg-crimson/10 border border-crimson/30 rounded-2xl p-6 text-crimson">
        <p className="font-semibold">Error Loading Session</p>
        <p className="text-sm mt-1">{error || 'Session not found.'}</p>
      </div>
    );
  }

  // Calculate statistics
  const totalAnomalies = anomalies.length;
  const resolvedCount = anomalies.filter((a) => a.status !== 'pending').length;
  const progressPercent = totalAnomalies > 0 ? Math.round((resolvedCount / totalAnomalies) * 100) : 100;

  // Check if there are any pending blocking or error anomalies
  const pendingBlockingOrErrors = anomalies.filter(
    (a) => a.status === 'pending' && (a.severity === 'blocking' || a.severity === 'error')
  ).length;

  const canCommit = pendingBlockingOrErrors === 0 && !committing;

  const handleCommit = async () => {
    setCommitting(true);
    setError(null);
    try {
      await apiPost(`groups/${groupId}/import/${sessionId}/confirm`);
      router.push(`/groups/${groupId}/import/${sessionId}/report`);
    } catch (err: any) {
      console.error('Failed to commit import:', err);
      setError(err?.message || 'Failed to commit expenses to database. Ensure all blocking issues are resolved.');
      setCommitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl text-ink">Review Import</h1>
          <p className="text-muted text-sm mt-1">
            File: <span className="font-semibold text-indigo">{session.filename}</span> • Staged rows: {session.totalRows}
          </p>
        </div>
        
        <button
          disabled={!canCommit}
          onClick={handleCommit}
          className="px-6 py-3 bg-emerald text-white rounded-lg font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-emerald/90 transition-all shadow-md shrink-0"
        >
          {committing ? 'Committing...' : 'Commit Import'}
        </button>
      </div>

      {error && (
        <div className="bg-crimson/10 border border-crimson/30 text-crimson p-4 rounded-xl text-sm font-medium">
          ⚠️ {error}
        </div>
      )}

      {/* Progress Card */}
      <div className="bg-surface rounded-2xl border border-border p-6 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-ink">
            {resolvedCount} of {totalAnomalies} issues reviewed & resolved
          </span>
          <span className="text-sm font-bold text-indigo">{progressPercent}%</span>
        </div>
        <div className="w-full h-3 bg-paper rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo rounded-full transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        {pendingBlockingOrErrors > 0 ? (
          <p className="text-xs text-crimson font-medium mt-3">
            ⚠️ You have {pendingBlockingOrErrors} pending blocking issues (BLOCKING or ERROR severity) that must be resolved before committing.
          </p>
        ) : (
          <p className="text-xs text-emerald font-semibold mt-3">
            ✓ All blocking and error anomalies are resolved! You can now commit this import.
          </p>
        )}
      </div>

      {/* Anomaly Queue */}
      <div>
        <h2 className="font-display text-xl text-ink mb-4">Anomaly Queue ({totalAnomalies})</h2>
        <ReviewImportTable
          groupId={groupId}
          sessionId={sessionId}
          anomalies={anomalies}
          members={members}
          onResolved={fetchData}
        />
      </div>
    </div>
  );
}
