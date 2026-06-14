'use client';

import { useState } from 'react';
import { formatINR, formatCurrency } from '@/lib/format';

interface AmountBadgeProps {
  amount: number;
  currency?: string;
  originalAmount?: number;
  originalCurrency?: string;
  showSign?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * AmountBadge — Color-coded monetary amount pill
 * - Positive: emerald
 * - Negative: crimson
 * - Zero: muted
 * - JetBrains Mono with tabular-nums
 * - Click/hover shows original currency if different from INR
 */
export function AmountBadge({
  amount,
  currency = 'INR',
  originalAmount,
  originalCurrency,
  showSign = false,
  size = 'md',
}: AmountBadgeProps) {
  const [showOriginal, setShowOriginal] = useState(false);
  const hasOriginal = originalCurrency && originalCurrency !== 'INR' && originalAmount !== undefined;

  const badgeClass =
    amount > 0.01
      ? 'badge-emerald'
      : amount < -0.01
        ? 'badge-crimson'
        : 'badge-muted';

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-3 py-1 text-sm',
    lg: 'px-4 py-1.5 text-base',
  };

  const formattedAmount = showSign
    ? `${amount > 0 ? '+' : ''}${formatINR(amount)}`
    : formatINR(Math.abs(amount));

  const formattedOriginal = hasOriginal
    ? formatCurrency(originalAmount, originalCurrency)
    : null;

  return (
    <span
      className={`inline-flex items-center rounded-full font-mono-tabular font-medium ${badgeClass} ${sizeClasses[size]} cursor-default transition-all duration-200`}
      onMouseEnter={() => hasOriginal && setShowOriginal(true)}
      onMouseLeave={() => setShowOriginal(false)}
      onClick={() => hasOriginal && setShowOriginal(!showOriginal)}
      role={hasOriginal ? 'button' : undefined}
      tabIndex={hasOriginal ? 0 : undefined}
      title={hasOriginal ? `Original: ${formattedOriginal}` : undefined}
    >
      {showOriginal && formattedOriginal ? formattedOriginal : formattedAmount}
    </span>
  );
}
