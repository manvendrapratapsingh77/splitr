'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  HomeIcon,
  UserGroupIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  CreditCardIcon,
  Bars3Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

const navigation = [
  { name: 'Dashboard',  href: '/dashboard',  icon: HomeIcon },
  { name: 'Groups',     href: '/groups',      icon: UserGroupIcon },
  { name: 'Expenses',   href: '/expenses',    icon: CreditCardIcon },
  { name: 'Analytics',  href: '/analytics',   icon: ChartBarIcon },
  { name: 'Settings',   href: '/settings',    icon: Cog6ToothIcon },
];

export default function Sidebar({ open, toggle }: { open: boolean; toggle: () => void }) {
  const pathname = usePathname();

  return (
    <aside
      className={`flex-shrink-0 flex flex-col transition-all duration-300 ease-in-out
        ${open ? 'w-60' : 'w-[68px]'}`}
      style={{ background: '#0A0A0A', borderRight: '1px solid #1E1E1E' }}
    >
      {/* Logo Row */}
      <div className={`flex items-center h-16 px-4 border-b border-[#1E1E1E] ${open ? 'justify-between' : 'justify-center'}`}>
        {open && (
          <div className="flex items-center gap-2">
            <span
              className="h-7 w-7 rounded-lg flex items-center justify-center text-white font-bold text-sm"
              style={{ background: '#E03131' }}
            >S</span>
            <span className="text-white font-bold text-lg" style={{ fontFamily: 'Syne, sans-serif' }}>
              Splitr
            </span>
          </div>
        )}
        {!open && (
          <span
            className="h-7 w-7 rounded-lg flex items-center justify-center text-white font-bold text-sm"
            style={{ background: '#E03131' }}
          >S</span>
        )}
        <button
          onClick={toggle}
          className="text-[#666] hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5"
        >
          {open ? <XMarkIcon className="h-5 w-5" /> : <Bars3Icon className="h-5 w-5" />}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-2 space-y-1 overflow-hidden">
        {navigation.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`nav-link ${active ? 'active' : ''} ${!open ? 'justify-center px-2' : ''}`}
              title={!open ? item.name : undefined}
            >
              <item.icon className="h-5 w-5 flex-shrink-0" />
              {open && <span>{item.name}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      {open && (
        <div className="p-4 border-t border-[#1E1E1E]">
          <div className="flex items-center gap-3">
            <div
              className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #E03131, #7B0000)' }}
            >A</div>
            <div className="overflow-hidden">
              <p className="text-white text-sm font-medium leading-tight truncate">Aman</p>
              <p className="text-[#666] text-xs truncate">aman@email.com</p>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
