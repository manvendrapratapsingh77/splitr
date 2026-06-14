'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { AddMemberModal } from '@/components/groups/AddMemberModal';
import { apiGet } from '@/lib/api';
import { formatDate } from '@/lib/date';

interface Member {
  id: string;
  displayName: string;
  email: string;
  role: string;
  joinedAt: string;
  leftAt: string | null;
}

export default function MembersPage() {
  const params = useParams();
  const groupId = params.id as string;
  const [members, setMembers] = React.useState<Member[]>([]);
  const [loading, setLoading] = React.useState(true);

  const fetchMembers = React.useCallback(async () => {
    try {
      const data = await apiGet<Member[]>(`groups/${groupId}/members`);
      setMembers(data);
    } catch (error) {
      console.error('Failed to fetch members:', error);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  React.useEffect(() => {
    if (groupId) {
      fetchMembers();
    }
  }, [groupId, fetchMembers]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ink">Members</h1>
          <p className="text-muted text-sm mt-1">Manage group membership and time boundaries</p>
        </div>
        <AddMemberModal groupId={groupId} onSuccess={fetchMembers}>
          <button className="px-5 py-2.5 bg-indigo text-white rounded-lg font-medium hover:bg-indigo/90 transition-all shadow-sm">
            Add Member
          </button>
        </AddMemberModal>
      </div>

      {loading ? (
        <div className="text-center py-16 text-muted bg-surface rounded-2xl border border-border">
          Loading members...
        </div>
      ) : (
        <div className="bg-surface rounded-2xl border border-border overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-paper/50">
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Name</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Email</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Joined</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Left</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Role</th>
                <th className="text-left px-6 py-4 text-xs font-semibold uppercase tracking-wider text-muted">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted">
                    No members yet. Invite someone using the &quot;Add Member&quot; button.
                  </td>
                </tr>
              ) : (
                members.map((member) => {
                  const isActive = !member.leftAt;
                  return (
                    <tr key={member.id} className="hover:bg-paper/20">
                      <td className="px-6 py-4 text-sm font-medium text-ink">{member.displayName}</td>
                      <td className="px-6 py-4 text-sm text-muted">{member.email}</td>
                      <td className="px-6 py-4 text-sm font-mono-tabular text-ink">{formatDate(member.joinedAt)}</td>
                      <td className="px-6 py-4 text-sm font-mono-tabular text-ink">
                        {member.leftAt ? formatDate(member.leftAt) : '—'}
                      </td>
                      <td className="px-6 py-4 text-sm capitalize text-muted">{member.role}</td>
                      <td className="px-6 py-4 text-sm">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                            isActive ? 'badge-emerald' : 'badge-crimson'
                          }`}
                        >
                          {isActive ? 'Active' : 'Left'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
