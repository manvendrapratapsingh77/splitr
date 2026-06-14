'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import api from '@/lib/api';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: '◫' },
  { href: '/groups', label: 'Groups', icon: '◉' },
];

export function Sidebar() {
  const pathname = usePathname();

  const handleLogout = async () => {
    try {
      await api.post('auth/logout');
      window.location.href = '/login';
    } catch {
      window.location.href = '/login';
    }
  };

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-64 bg-surface border-r border-border flex flex-col z-40">
      {/* Logo */}
      <div className="p-6 border-b border-border">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo flex items-center justify-center">
            <span className="text-white font-bold text-sm">S</span>
          </div>
          <h1 className="font-display text-xl text-ink">Splitr</h1>
        </Link>
        <p className="text-xs text-muted mt-1">Every rupee, accounted for.</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-indigo/10 text-indigo'
                  : 'text-muted hover:bg-paper hover:text-ink'
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-border flex items-center justify-between">
        <p className="text-xs text-muted">v1.0.0 · Splitr</p>
        <button
          onClick={handleLogout}
          className="text-xs text-muted hover:text-ink transition-colors duration-200"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
