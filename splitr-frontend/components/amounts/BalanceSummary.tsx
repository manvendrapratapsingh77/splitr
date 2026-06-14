'use client';

import { AmountBadge } from './AmountBadge';
import { formatINR } from '@/lib/format';

interface BalanceSummaryProps {
  netBalance: number;
  userName: string;
}

/**
 * Shows a user's net balance with descriptive text
 */
export function BalanceSummary({ netBalance, userName }: BalanceSummaryProps) {
  const isPositive = netBalance > 0.01;
  const isNegative = netBalance < -0.01;

  return (
    <div className="flex items-center gap-3">
      <AmountBadge amount={netBalance} showSign size="lg" />
      <span className="text-sm text-muted">
        {isPositive && `${userName} is owed ${formatINR(netBalance)}`}
        {isNegative && `${userName} owes ${formatINR(Math.abs(netBalance))}`}
        {!isPositive && !isNegative && `${userName} is all settled up ✓`}
      </span>
    </div>
  );
}
