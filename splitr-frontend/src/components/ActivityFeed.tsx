'use client';

import React from 'react';

interface ActivityItem {
  id:        string;
  avatar:    string;
  message:   string;
  timestamp: string;
  type:      'expense' | 'payment' | 'group' | 'system';
}

const typeColors: Record<string, string> = {
  expense: '#E03131',
  payment: '#4ade80',
  group:   '#60a5fa',
  system:  '#888',
};

const activities: ActivityItem[] = [
  { id: '1', avatar: 'A', message: 'Aman added ₹1,200 for Dinner — Juhu', timestamp: '5m ago', type: 'expense' },
  { id: '2', avatar: 'P', message: 'Priya settled ₹800 with Ravi', timestamp: '22m ago', type: 'payment' },
  { id: '3', avatar: 'R', message: 'Ravi created group "Goa Trip 2025"', timestamp: '1h ago', type: 'group' },
  { id: '4', avatar: 'A', message: 'Aman added ₹350 for Uber — Office', timestamp: '2h ago', type: 'expense' },
  { id: '5', avatar: 'S', message: 'Swati left group "Mumbai Foodies"', timestamp: '4h ago', type: 'system' },
];

export default function ActivityFeed() {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-white font-semibold text-base" style={{ fontFamily: 'Syne, sans-serif' }}>
          Recent Activity
        </h3>
        <button className="text-xs" style={{ color: '#E03131' }}>View all →</button>
      </div>

      <ul className="space-y-3">
        {activities.map((act) => (
          <li
            key={act.id}
            className="flex items-start gap-3 p-3 rounded-xl transition-colors"
            style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #1A1A1A' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
          >
            {/* Avatar with dot */}
            <div className="relative flex-shrink-0">
              <div
                className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                style={{ background: `${typeColors[act.type]}25`, border: `1px solid ${typeColors[act.type]}50` }}
              >
                <span style={{ color: typeColors[act.type] }}>{act.avatar}</span>
              </div>
              <span
                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#111]"
                style={{ background: typeColors[act.type] }}
              />
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm leading-snug" style={{ color: '#BBBBBB' }}>
                {act.message}
              </p>
            </div>

            <span className="text-xs flex-shrink-0" style={{ color: '#444' }}>{act.timestamp}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
