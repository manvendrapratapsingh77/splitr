'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { RecordSettlementModal } from '@/components/settlements/RecordSettlementModal';
import { apiGet } from '@/lib/api';
import { formatINR } from '@/lib/format';
import { formatDate } from '@/lib/date';

interface Member {
  id: string;
  displayName: string;
}

interface Settlement {
  id: string;
  amountInr: string;
  settledAt: string;
  notes: string | null;
  paidByUserName: string;
  paidToUserName: string;
}

export default function SettlementsPage() {
  const params = useParams();
  const groupId = params.id as string;

  const [members, setMembers] = React.useState<Member[]>([]);
  const [settlements, setSettlements] = React.useState<Settlement[]>([]);
  const [loading, setLoading] = React.useState(true);

  const fetchData = React.useCallback(async () => {
    try {
      const [membersData, settlementsData] = await Promise.all([
        apiGet<Member[]>(`groups/${groupId}/members`),
        apiGet<Settlement[]>(`groups/${groupId}/settlements`),
      ]);
      setMembers(membersData);
      setSettlements(settlementsData);
    } catch (error) {
      console.error('Failed to fetch settlements page data:', error);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  React.useEffect(() => {
    if (groupId) {
      fetchData();
    }
  }, [groupId, fetchData]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Settlements</h1>
          <p className="text-muted text-sm mt-1">Record payments between members</p>
        </div>
        <RecordSettlementModal groupId={groupId} members={members} onSuccess={fetchData}>
          <button className="px-5 py-2.5 bg-emerald text-white rounded-lg font-medium hover:opacity-90 transition-all shadow-sm">
            Record Settlement
          </button>
        </RecordSettlementModal>
      </div>

      {loading ? (
        <div className="text-center py-16 text-muted bg-surface rounded-2xl border border-border">
          Loading settlements...
        </div>
      ) : settlements.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-border py-16 text-center text-muted">
          <p className="text-lg">No settlements recorded</p>
          <p className="text-sm mt-1">Settlements will appear here when members pay each other</p>
        </div>
      ) : (
        <div className="bg-surface rounded-2xl border border-border overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-paper/50">
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Date</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Payer</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Payee</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Notes</th>
                <th className="text-right px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {settlements.map((settlement) => (
                <tr key={settlement.id} className="hover:bg-paper/20">
                  <td className="px-6 py-4 text-sm font-mono-tabular text-ink">{formatDate(settlement.settledAt)}</td>
                  <td className="px-6 py-4 text-sm font-medium text-ink">{settlement.paidByUserName}</td>
                  <td className="px-6 py-4 text-sm font-medium text-ink">{settlement.paidToUserName}</td>
                  <td className="px-6 py-4 text-sm text-muted">{settlement.notes || '—'}</td>
                  <td className="px-6 py-4 text-sm font-mono-tabular font-semibold text-right text-emerald">
                    {formatINR(Number(settlement.amountInr))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
