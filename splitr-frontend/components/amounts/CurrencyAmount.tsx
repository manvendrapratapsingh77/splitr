'use client';

import { formatINR, formatCurrency } from '@/lib/format';
import { formatDate } from '@/lib/date';

interface CurrencyAmountProps {
  originalAmount: number;
  originalCurrency: string;
  inrEquivalent: number;
  exchangeRate: number;
  rateSource: 'live_api' | 'fallback' | 'manual';
  rateDate: string;
}

/**
 * Multi-currency display component
 * Shows original amount and converted INR with rate info
 */
export function CurrencyAmount({
  originalAmount,
  originalCurrency,
  inrEquivalent,
  exchangeRate,
  rateSource,
  rateDate,
}: CurrencyAmountProps) {
  if (originalCurrency === 'INR') {
    return (
      <span className="font-mono-tabular">{formatINR(originalAmount)}</span>
    );
  }

  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-mono-tabular text-base font-semibold">
        {formatCurrency(originalAmount, originalCurrency)}
      </span>
      <span className="text-xs text-muted flex items-center gap-1">
        ≈ {formatINR(inrEquivalent)} at {formatINR(exchangeRate)}/$ ({formatDate(rateDate)})
        {rateSource === 'fallback' && (
          <span className="badge-amber px-1.5 py-0.5 rounded text-[10px] font-medium">
            Estimated rate
          </span>
        )}
      </span>
    </div>
  );
}
