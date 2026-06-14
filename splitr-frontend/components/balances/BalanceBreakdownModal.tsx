'use client';

import * as React from 'react';
import { apiGet } from '@/lib/api';
import { formatINR } from '@/lib/format';
import { AmountBadge } from '@/components/amounts/AmountBadge';

interface BalanceBreakdownEntry {
  expenseId: string;
  expenseDate: string;
  description: string;
  shareInr: number;
  cumulativeBalance: number;
  originalCurrency: string;
  originalAmount: number;
}

interface BalanceBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  userId: string;
  counterpartyId: string;
  userDisplayName: string;
  counterpartyDisplayName: string;
}

export function BalanceBreakdownModal({
  isOpen,
  onClose,
  groupId,
  userId,
  counterpartyId,
  userDisplayName,
  counterpartyDisplayName,
}: BalanceBreakdownModalProps) {
  const [entries, setEntries] = React.useState<BalanceBreakdownEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function fetchBreakdown() {
      if (!isOpen || !groupId || !userId || !counterpartyId) return;
      setLoading(true);
      setError(null);
      try {
        const data = await apiGet<BalanceBreakdownEntry[]>(
          `groups/${groupId}/balances/${userId}/breakdown`,
          { counterpartyId }
        );
        setEntries(data);
      } catch (err) {
        console.error('Failed to fetch balance breakdown:', err);
        setError('Failed to load breakdown ledger. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    fetchBreakdown();
  }, [isOpen, groupId, userId, counterpartyId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-ink/40 backdrop-blur-sm transition-opacity animate-fade-in" 
        onClick={onClose} 
      />

      {/* Modal Container */}
      <div className="relative bg-surface border border-border w-full max-w-3xl rounded-2xl shadow-xl overflow-hidden z-10 flex flex-col max-h-[85vh] animate-scale-up">
        {/* Header */}
        <div className="p-6 border-b border-border flex items-center justify-between bg-paper/10">
          <div>
            <h3 className="font-display text-xl font-bold text-ink">Balance Breakdown</h3>
            <p className="text-xs text-muted mt-1">
              Detailed ledger between <span className="font-semibold text-ink">{userDisplayName}</span> and{' '}
              <span className="font-semibold text-ink">{counterpartyDisplayName}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-border flex items-center justify-center hover:bg-paper transition-colors text-muted hover:text-ink text-lg font-medium"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="flex-grow overflow-y-auto p-6 space-y-4">
          {loading ? (
            <div className="text-center py-12 text-muted">Calculating cumulative ledger...</div>
          ) : error ? (
            <div className="bg-crimson/10 border border-crimson/30 text-crimson p-4 rounded-xl text-sm">
              ⚠️ {error}
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-12 text-muted bg-paper/30 rounded-xl border border-dashed border-border">
              No shared expenses or settlements recorded between these members.
            </div>
          ) : (
            <div className="bg-surface rounded-xl border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-paper/10 text-xs font-bold text-muted uppercase tracking-wider">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3 text-right">Their Share / Credit</th>
                      <th className="px-4 py-3 text-right">Cumulative Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-mono-tabular">
                    {entries.map((entry, idx) => {
                      const isCredit = entry.shareInr > 0;
                      const formattedDate = new Date(entry.expenseDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      });
                      
                      return (
                        <tr key={entry.expenseId || idx} className="hover:bg-paper/5 transition-colors">
                          <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                            {formattedDate}
                          </td>
                          <td className="px-4 py-3 font-sans">
                            <p className="font-semibold text-ink leading-tight">{entry.description}</p>
                            {entry.originalCurrency !== 'INR' && (
                              <p className="text-[10px] text-muted mt-0.5">
                                Original: {entry.originalAmount.toFixed(2)} {entry.originalCurrency}
                              </p>
                            )}
                          </td>
                          <td className={`px-4 py-3 text-right font-medium ${isCredit ? 'text-emerald' : 'text-crimson'}`}>
                            {isCredit ? '+' : ''}
                            {formatINR(entry.shareInr)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <AmountBadge amount={entry.cumulativeBalance} showSign size="sm" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-paper/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-indigo text-white font-semibold rounded-lg hover:bg-indigo/90 transition-colors text-sm shadow-sm"
          >
            Close Ledger
          </button>
        </div>
      </div>
    </div>
  );
}
