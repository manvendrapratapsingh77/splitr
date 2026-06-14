'use client';

import { BellIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';

export default function Navbar() {
  return (
    <header
      className="flex-shrink-0 h-16 flex items-center justify-between px-6"
      style={{ background: '#0A0A0A', borderBottom: '1px solid #1E1E1E' }}
    >
      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#555]" />
          <input
            type="text"
            placeholder="Search anything..."
            className="input-dark pl-9 w-56 text-sm"
          />
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-3">
        {/* Live badge */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: 'rgba(224,49,49,0.1)', border: '1px solid rgba(224,49,49,0.25)' }}>
          <span className="dot-red" />
          <span className="text-xs font-medium" style={{ color: '#FF4444', fontFamily: 'Syne, sans-serif' }}>Live</span>
        </div>

        {/* Bell */}
        <button className="relative p-2 rounded-xl text-[#666] hover:text-white hover:bg-white/5 transition-colors">
          <BellIcon className="h-5 w-5" />
          <span
            className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full"
            style={{ background: '#E03131' }}
          />
        </button>

        {/* Avatar */}
        <button
          className="h-8 w-8 rounded-full flex items-center justify-center text-white text-sm font-bold transition-all hover:ring-2"
          style={{
            background: 'linear-gradient(135deg, #E03131, #7B0000)',
          }}
        >
          A
        </button>
      </div>
    </header>
  );
}
