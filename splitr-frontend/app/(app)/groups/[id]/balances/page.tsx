'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { apiGet } from '@/lib/api';
import { formatINR } from '@/lib/format';
import { AmountBadge } from '@/components/amounts/AmountBadge';
import { BalanceBreakdownModal } from '@/components/balances/BalanceBreakdownModal';

interface UserBalance {
  id: string;
  displayName: string;
  email: string;
  netBalance: number;
}

interface BalancesResponse {
  netBalances: UserBalance[];
  allSettled: boolean;
}

interface SettlementTransaction {
  from: { id: string; displayName: string };
  to: { id: string; displayName: string };
  amount: number;
}

export default function BalancesPage() {
  const params = useParams();
  const groupId = params.id as string;

  const [balances, setBalances] = React.useState<UserBalance[]>([]);
  const [settlements, setSettlements] = React.useState<SettlementTransaction[]>([]);
  const [loading, setLoading] = React.useState(true);
  
  // Breakdown modal state
  const [modalOpen, setModalOpen] = React.useState(false);
  const [selectedBreakdown, setSelectedBreakdown] = React.useState<{
    userId: string;
    userDisplayName: string;
    counterpartyId: string;
    counterpartyDisplayName: string;
  } | null>(null);

  const openBreakdown = (
    userId: string,
    userDisplayName: string,
    counterpartyId: string,
    counterpartyDisplayName: string
  ) => {
    setSelectedBreakdown({
      userId,
      userDisplayName,
      counterpartyId,
      counterpartyDisplayName,
    });
    setModalOpen(true);
  };

  React.useEffect(() => {
    async function fetchBalanceData() {
      try {
        const [balancesData, settlementsData] = await Promise.all([
          apiGet<BalancesResponse>(`groups/${groupId}/balances`),
          apiGet<SettlementTransaction[]>(`groups/${groupId}/balances/summary`),
        ]);
        setBalances(balancesData.netBalances);
        setSettlements(settlementsData);
      } catch (error) {
        console.error('Failed to fetch balance stats:', error);
      } finally {
        setLoading(false);
      }
    }
    if (groupId) {
      fetchBalanceData();
    }
  }, [groupId]);

  if (loading) {
    return (
      <div className="text-center py-16 text-muted bg-surface rounded-2xl border border-border">
        Calculating balances...
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Settlement Plan */}
      <section>
        <h2 className="font-display text-2xl text-ink mb-1">Settlement Plan</h2>
        <p className="text-muted text-sm mb-6">Minimum transactions to settle all debts (Aisha&apos;s view)</p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {settlements.length === 0 ? (
            <div className="col-span-full bg-surface rounded-2xl border border-border p-8 text-center">
              <div className="w-12 h-12 rounded-full badge-emerald mx-auto flex items-center justify-center mb-3">
                <span className="text-xl">✓</span>
              </div>
              <p className="font-display text-lg text-ink">All settled up!</p>
              <p className="text-muted text-sm mt-1">No outstanding balances in this group</p>
            </div>
          ) : (
            settlements.map((tx, idx) => (
              <div key={idx} className="bg-surface rounded-2xl border border-border p-5 flex flex-col justify-between shadow-sm">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted uppercase tracking-wider">Transaction {idx + 1}</span>
                  <p className="text-sm text-ink">
                    <span className="font-semibold">{tx.from.displayName}</span> owes{' '}
                    <span className="font-semibold">{tx.to.displayName}</span>
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-lg font-bold font-mono-tabular text-indigo">{formatINR(tx.amount)}</span>
                  <button
                    onClick={() => openBreakdown(tx.from.id, tx.from.displayName, tx.to.id, tx.to.displayName)}
                    className="text-xs badge-indigo px-3 py-1.5 rounded-full font-semibold hover:bg-indigo hover:text-white transition-all shadow-sm cursor-pointer"
                  >
                    View Breakdown
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Net Balances List */}
      <section>
        <h2 className="font-display text-2xl text-ink mb-1">Net Balances</h2>
        <p className="text-muted text-sm mb-4">Current financial state of each group member</p>
        
        <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-sm">
          <div className="divide-y divide-border/50">
            {balances.map((user) => (
              <div key={user.id} className="p-6 flex items-center justify-between hover:bg-paper/10 transition-colors">
                <div>
                  <h3 className="font-medium text-ink">{user.displayName}</h3>
                  <p className="text-xs text-muted">{user.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <AmountBadge amount={user.netBalance} showSign size="md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Breakdown Modal */}
      {selectedBreakdown && (
        <BalanceBreakdownModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          groupId={groupId}
          userId={selectedBreakdown.userId}
          userDisplayName={selectedBreakdown.userDisplayName}
          counterpartyId={selectedBreakdown.counterpartyId}
          counterpartyDisplayName={selectedBreakdown.counterpartyDisplayName}
        />
      )}
    </div>
  );
}
