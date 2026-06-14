'use client';

import { ArrowUpIcon, ArrowDownIcon } from '@heroicons/react/24/solid';

interface KpiCardProps {
  title:    string;
  value:    string;
  trend:    'up' | 'down';
  change?:  string;
  subtitle?: string;
  icon?:    React.ReactNode;
}

export default function KpiCard({ title, value, trend, change, subtitle, icon }: KpiCardProps) {
  const isUp = trend === 'up';

  return (
    <div
      className="card p-5 flex flex-col gap-3 animate-slide-up cursor-default"
      style={{ minHeight: 130 }}
    >
      {/* Top row */}
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-widest" style={{ color: '#666', fontFamily: 'Syne, sans-serif' }}>
          {title}
        </p>
        {icon && (
          <span
            className="h-8 w-8 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(224,49,49,0.1)' }}
          >
            {icon}
          </span>
        )}
      </div>

      {/* Value */}
      <p className="kpi-value text-white">{value}</p>

      {/* Trend */}
      <div className="flex items-center gap-1.5">
        <span
          className={`flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full ${isUp ? 'badge-green' : 'badge-red'}`}
        >
          {isUp
            ? <ArrowUpIcon className="h-3 w-3" />
            : <ArrowDownIcon className="h-3 w-3" />
          }
          {change ?? (isUp ? '+4.2%' : '-1.8%')}
        </span>
        <span className="text-xs" style={{ color: '#555' }}>
          {subtitle ?? 'vs last month'}
        </span>
      </div>
    </div>
  );
}
