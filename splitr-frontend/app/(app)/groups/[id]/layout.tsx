'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { apiGet } from '@/lib/api';

interface Group {
  id: string;
  name: string;
  description: string | null;
  homeCurrency: string;
}

export default function GroupDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const pathname = usePathname();
  const groupId = params.id as string;
  const [group, setGroup] = React.useState<Group | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function fetchGroup() {
      try {
        const data = await apiGet<Group>(`groups/${groupId}`);
        setGroup(data);
      } catch (error) {
        console.error('Failed to fetch group details:', error);
      } finally {
        setLoading(false);
      }
    }
    if (groupId) {
      fetchGroup();
    }
  }, [groupId]);

  const tabs = [
    { href: `/groups/${groupId}`, label: 'Overview', exact: true },
    { href: `/groups/${groupId}/expenses`, label: 'Expenses' },
    { href: `/groups/${groupId}/balances`, label: 'Balances' },
    { href: `/groups/${groupId}/settlements`, label: 'Settlements' },
    { href: `/groups/${groupId}/members`, label: 'Members' },
    { href: `/groups/${groupId}/import`, label: 'Import' },
  ];

  if (loading) {
    return (
      <div className="text-center py-16 text-muted animate-fade-in">
        Loading group...
      </div>
    );
  }

  if (!group) {
    return (
      <div className="text-center py-16 text-crimson animate-fade-in">
        Group not found.
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-3xl text-ink">{group.name}</h1>
        {group.description && (
          <p className="text-muted text-sm mt-1">{group.description}</p>
        )}
      </div>

      {/* Tab Navigation */}
      <nav className="flex gap-1 bg-surface rounded-xl p-1 border border-border w-fit">
        {tabs.map((tab) => {
          const isActive = tab.exact 
            ? pathname === tab.href 
            : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-indigo/10 text-indigo'
                  : 'text-muted hover:text-ink hover:bg-paper'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <div>{children}</div>
    </div>
  );
}
