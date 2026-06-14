'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { AddExpenseModal } from '@/components/expenses/AddExpenseModal';
import { apiGet } from '@/lib/api';
import { formatINR } from '@/lib/format';
import { formatDate } from '@/lib/date';

interface Member {
  id: string;
  displayName: string;
}

interface Expense {
  id: string;
  description: string;
  originalAmount: string;
  originalCurrency: string;
  inrEquivalent: string;
  splitType: string;
  expenseDate: string;
  paidByUserName?: string;
  paidByGuest?: string;
}

export default function ExpensesPage() {
  const params = useParams();
  const groupId = params.id as string;
  
  const [members, setMembers] = React.useState<Member[]>([]);
  const [expenses, setExpenses] = React.useState<Expense[]>([]);
  const [loading, setLoading] = React.useState(true);

  const fetchData = React.useCallback(async () => {
    try {
      const [membersData, expensesData] = await Promise.all([
        apiGet<Member[]>(`groups/${groupId}/members`),
        apiGet<Expense[]>(`groups/${groupId}/expenses`),
      ]);
      setMembers(membersData);
      setExpenses(expensesData);
    } catch (error) {
      console.error('Failed to fetch expenses page data:', error);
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
          <h1 className="font-display text-2xl text-ink">Expenses</h1>
          <p className="text-muted text-sm mt-1">All shared expenses in this group</p>
        </div>
        <AddExpenseModal groupId={groupId} members={members} onSuccess={fetchData}>
          <button className="px-5 py-2.5 bg-indigo text-white rounded-lg font-medium hover:bg-indigo/90 transition-all shadow-sm">
            Add Expense
          </button>
        </AddExpenseModal>
      </div>

      {loading ? (
        <div className="text-center py-16 text-muted bg-surface rounded-2xl border border-border">
          Loading expenses...
        </div>
      ) : expenses.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-border py-16 text-center text-muted">
          <p className="text-lg">No expenses yet</p>
          <p className="text-sm mt-1">Add your first expense to get started</p>
        </div>
      ) : (
        <div className="bg-surface rounded-2xl border border-border overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-paper/50">
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Date</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Description</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Paid By</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Split Type</th>
                <th className="text-right px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {expenses.map((expense) => (
                <tr key={expense.id} className="hover:bg-paper/20">
                  <td className="px-6 py-4 text-sm font-mono-tabular text-ink">{formatDate(expense.expenseDate)}</td>
                  <td className="px-6 py-4 text-sm font-medium text-ink">{expense.description}</td>
                  <td className="px-6 py-4 text-sm text-muted">
                    {expense.paidByUserName || expense.paidByGuest || 'Unknown'}
                  </td>
                  <td className="px-6 py-4 text-sm text-muted capitalize">{expense.splitType}</td>
                  <td className="px-6 py-4 text-sm font-mono-tabular font-semibold text-right text-ink">
                    {formatINR(Number(expense.inrEquivalent))}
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
