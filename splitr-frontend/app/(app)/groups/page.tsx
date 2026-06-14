'use client';

import * as React from 'react';
import Link from 'next/link';
import { CreateGroupModal } from '@/components/groups/CreateGroupModal';
import { apiGet } from '@/lib/api';

interface Group {
  id: string;
  name: string;
  description: string | null;
  homeCurrency: string;
}

export default function GroupsPage() {
  const [groups, setGroups] = React.useState<Group[]>([]);
  const [loading, setLoading] = React.useState(true);

  const fetchGroups = React.useCallback(async () => {
    try {
      const data = await apiGet<Group[]>('groups');
      setGroups(data);
    } catch (error) {
      console.error('Failed to fetch groups:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl text-ink">Groups</h1>
          <p className="text-muted mt-1">Manage your shared expense groups</p>
        </div>
        <CreateGroupModal onSuccess={fetchGroups}>
          <button className="px-5 py-2.5 bg-indigo text-white rounded-lg font-medium hover:bg-indigo/90 transition-all shadow-sm">
            New Group
          </button>
        </CreateGroupModal>
      </div>

      {loading ? (
        <div className="text-center py-16">
          <p className="text-muted">Loading groups...</p>
        </div>
      ) : groups.length === 0 ? (
        /* Empty State */
        <div className="text-center py-16 bg-surface rounded-2xl border border-border">
          <div className="w-16 h-16 rounded-2xl bg-paper mx-auto flex items-center justify-center mb-4">
            <span className="text-3xl">◉</span>
          </div>
          <h3 className="font-display text-xl text-ink mb-2">No groups yet</h3>
          <p className="text-muted text-sm mb-6">Create your first group to start splitting expenses</p>
          <CreateGroupModal onSuccess={fetchGroups}>
            <button className="px-5 py-2.5 bg-indigo text-white rounded-lg font-medium hover:bg-indigo/90 transition-all shadow-sm">
              Create Group
            </button>
          </CreateGroupModal>
        </div>
      ) : (
        /* Groups Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.map((group) => (
            <Link
              key={group.id}
              href={`/groups/${group.id}`}
              className="bg-surface rounded-2xl p-6 border border-border card-hover flex flex-col justify-between min-h-[160px]"
            >
              <div>
                <h3 className="font-display text-xl text-ink mb-1">{group.name}</h3>
                {group.description && (
                  <p className="text-sm text-muted line-clamp-2">{group.description}</p>
                )}
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-muted font-medium">
                <span>Currency: {group.homeCurrency}</span>
                <span className="text-indigo hover:underline">View Details →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
