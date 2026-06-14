'use client';

import api from '@/lib/api';

export function Header() {
  const handleLogout = async () => {
    try {
      await api.post('auth/logout');
      window.location.href = '/login';
    } catch {
      window.location.href = '/login';
    }
  };

  return (
    <header className="h-16 bg-surface border-b border-border flex items-center justify-between px-8">
      <div />
      <button
        onClick={handleLogout}
        className="text-sm text-muted hover:text-ink transition-colors duration-200"
      >
        Sign out
      </button>
    </header>
  );
}
