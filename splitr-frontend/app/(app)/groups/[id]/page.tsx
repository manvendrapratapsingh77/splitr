'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { apiGet } from '@/lib/api';
import { formatINR } from '@/lib/format';
import KpiCard from '@/src/components/KpiCard';
import {
  CurrencyRupeeIcon,
  UserGroupIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';

interface Member {
  id: string;
  displayName: string;
  email: string;
}

interface Expense {
  id: string;
  description: string;
  originalAmount: number;
  originalCurrency: string;
  inrEquivalent: number;
  expenseDate: string;
}

export default function GroupDetailPage() {
  const params = useParams();
  const groupId = params.id as string;
  const [members, setMembers] = React.useState<Member[]>([]);
  const [expenses, setExpenses] = React.useState<Expense[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function fetchOverviewData() {
      try {
        const [membersData, expensesData] = await Promise.all([
          apiGet<Member[]>(`groups/${groupId}/members`),
          apiGet<Expense[]>(`groups/${groupId}/expenses`),
        ]);
        setMembers(membersData);
        setExpenses(expensesData.slice(0, 5));
      } catch (error) {
        console.error('Failed to fetch group overview details:', error);
      } finally {
        setLoading(false);
      }
    }
    if (groupId) {
      fetchOverviewData();
    }
  }, [groupId]);

  if (loading) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center" style={{ background: '#080808' }}>
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-[#E03131] border-t-transparent animate-spin" />
          <p className="text-sm" style={{ color: '#555' }}>Loading group...</p>
        </div>
      </div>
    );
  }

  const totalSpent = expenses.reduce((sum, exp) => sum + Number(exp.inrEquivalent), 0);

  return (
    <div className="min-h-screen p-6" style={{ background: '#080808' }}>
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6 animate-fade-in">
        <KpiCard
          title="Group Spend"
          value={formatINR(totalSpent)}
          trend="up"
          change="+0%"
          subtitle="total spent"
          icon={<CurrencyRupeeIcon className="h-4 w-4" style={{ color: '#E03131' }} />}
        />
        <KpiCard
          title="Members"
          value={String(members.length)}
          trend="up"
          change="+0"
          subtitle="active members"
          icon={<UserGroupIcon className="h-4 w-4" style={{ color: '#E03131' }} />}
        />
        <KpiCard
          title="Expenses"
          value={String(expenses.length)}
          trend="up"
          change="+0"
          subtitle="recent"
          icon={<ClockIcon className="h-4 w-4" style={{ color: '#E03131' }} />}
        />
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Recent Expenses — spans 2/3 */}
        <div className="xl:col-span-2 card p-6 animate-slide-up">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'Syne, sans-serif' }}>
              Recent Expenses
            </h2>
            <span className="text-xs px-2 py-1 rounded-full" style={{ background: '#1A1A1A', color: '#E03131' }}>
              Last 5
            </span>
          </div>

          {expenses.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2">
              <CurrencyRupeeIcon className="h-10 w-10" style={{ color: '#2A2A2A' }} />
              <p className="text-sm" style={{ color: '#444' }}>No expenses recorded yet.</p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: '#1A1A1A' }}>
              {expenses.map((expense, i) => (
                <div
                  key={expense.id}
                  className="py-4 flex justify-between items-center first:pt-0 last:pb-0 animate-slide-up"
                  style={{ animationDelay: `${i * 0.05}s` }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0 text-xs font-bold text-white"
                      style={{ background: 'linear-gradient(135deg, #E03131 0%, #7B0000 100%)' }}
                    >
                      {expense.description.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{expense.description}</p>
                      <p className="text-xs mt-0.5" style={{ color: '#555' }}>
                        {expense.expenseDate} · {expense.originalCurrency}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold" style={{ color: '#E03131' }}>
                    {formatINR(Number(expense.inrEquivalent))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Members Panel — spans 1/3 */}
        <div className="card p-6 animate-slide-up" style={{ animationDelay: '0.1s' }}>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'Syne, sans-serif' }}>
              Members
            </h2>
            <span
              className="text-xs px-2 py-1 rounded-full font-medium"
              style={{ background: '#1A1A1A', color: '#E03131' }}
            >
              {members.length}
            </span>
          </div>

          {members.length === 0 ? (
            <div className="py-8 flex flex-col items-center gap-2">
              <UserGroupIcon className="h-10 w-10" style={{ color: '#2A2A2A' }} />
              <p className="text-sm" style={{ color: '#444' }}>No members yet.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {members.map((member, i) => (
                <li
                  key={member.id}
                  className="flex items-center gap-3 animate-slide-up"
                  style={{ animationDelay: `${i * 0.05}s` }}
                >
                  <div
                    className="h-9 w-9 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, #E03131, #7B0000)' }}
                  >
                    {member.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-sm font-medium text-white truncate">{member.displayName}</p>
                    <p className="text-xs truncate" style={{ color: '#555' }}>{member.email}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
