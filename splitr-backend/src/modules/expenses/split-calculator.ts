/**
 * Split Calculator
 *
 * Supports 4 split types: equal, unequal, percentage, share.
 * All amounts in INR (integer paise internally, NUMERIC(15,2) in DB).
 *
 * Rules:
 * - ROUND_HALF_UP to 2 decimal places
 * - Penny correction: remainder assigned to payer (equal) or largest share (others)
 * - All splits must sum to totalINR ±0.01
 * - Payer always gets an expense_splits row with is_payer=TRUE
 */

import { createModuleLogger } from '../../config/logger.js';

const log = createModuleLogger('split-calculator');

// ─── Types ───

export interface SplitMember {
  userId?: string;
  guestName?: string;
  // For unequal
  amount?: number;
  // For percentage
  percentage?: number;
  // For share
  shares?: number;
}

export interface ComputedSplit {
  userId: string | null;
  guestName: string | null;
  shareInr: number;
  sharePct: number | null;
  shareRatio: number | null;
  isPayer: boolean;
}

export type SplitType = 'equal' | 'unequal' | 'percentage' | 'share';

// ─── Rounding ───

/**
 * Round to 2 decimal places using ROUND_HALF_UP.
 * JavaScript's Math.round uses banker's rounding, so we adjust:
 * 899.995 → 900.00 (not 899.99)
 */
export function roundHalfUp(value: number): number {
  // Multiply by 100, add epsilon to avoid float issues, round, divide back
  return Math.round(value * 100 + Number.EPSILON) / 100;
}

/**
 * Ensure two monetary values are approximately equal (within 1 paise).
 */
export function monetaryEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.01;
}

// ─── Split Calculators ───

export function calculateEqualSplit(
  totalInr: number,
  members: SplitMember[],
  payerUserId: string | null,
  payerGuestName: string | null
): ComputedSplit[] {
  const memberCount = members.length;
  if (memberCount === 0) {
    throw new SplitCalculatorError('Cannot split among zero members.');
  }

  const rawShare = totalInr / memberCount;
  const baseShare = roundHalfUp(rawShare);

  // Calculate total with base share
  const splits: ComputedSplit[] = members.map((m) => ({
    userId: m.userId ?? null,
    guestName: m.guestName ?? null,
    shareInr: baseShare,
    sharePct: roundHalfUp(100 / memberCount),
    shareRatio: null,
    isPayer: isPayer(m, payerUserId, payerGuestName),
  }));

  // Penny correction: assign remainder to payer
  const currentTotal = baseShare * memberCount;
  const diff = roundHalfUp(totalInr - currentTotal);

  if (Math.abs(diff) >= 0.01) {
    // Find the payer's split (or first member if payer not in split)
    const payerIndex = splits.findIndex((s) => s.isPayer);
    const targetIndex = payerIndex >= 0 ? payerIndex : 0;
    // We know targetIndex is valid since members.length > 0
    splits[targetIndex]!.shareInr = roundHalfUp(splits[targetIndex]!.shareInr + diff);
  }

  return splits;
}

export function calculateUnequalSplit(
  totalInr: number,
  members: SplitMember[],
  payerUserId: string | null,
  payerGuestName: string | null
): ComputedSplit[] {
  if (members.length === 0) {
    throw new SplitCalculatorError('Cannot split among zero members.');
  }

  const splits: ComputedSplit[] = members.map((m) => {
    if (m.amount === undefined) {
      throw new SplitCalculatorError(`Missing amount for member ${m.userId ?? m.guestName}`);
    }
    return {
      userId: m.userId ?? null,
      guestName: m.guestName ?? null,
      shareInr: roundHalfUp(m.amount),
      sharePct: roundHalfUp((m.amount / totalInr) * 100),
      shareRatio: null,
      isPayer: isPayer(m, payerUserId, payerGuestName),
    };
  });

  // Validate sum
  const sum = splits.reduce((acc, s) => acc + s.shareInr, 0);
  if (!monetaryEqual(sum, totalInr)) {
    throw new SplitCalculatorError(
      `Unequal split amounts sum to ₹${sum.toFixed(2)} but total is ₹${totalInr.toFixed(2)}. ` +
        `Difference: ₹${Math.abs(sum - totalInr).toFixed(2)} (tolerance: ±₹0.01).`
    );
  }

  return splits;
}

export function calculatePercentageSplit(
  totalInr: number,
  members: SplitMember[],
  payerUserId: string | null,
  payerGuestName: string | null
): ComputedSplit[] {
  if (members.length === 0) {
    throw new SplitCalculatorError('Cannot split among zero members.');
  }

  const totalPct = members.reduce((acc, m) => acc + (m.percentage ?? 0), 0);

  // Reject if percentages exceed 100.01 (PERCENTAGE_OVERFLOW)
  if (totalPct > 100.01) {
    throw new SplitCalculatorError(
      `Percentages sum to ${totalPct.toFixed(2)}% which exceeds 100%. ` +
        `This is a PERCENTAGE_OVERFLOW error.`,
      'PERCENTAGE_OVERFLOW'
    );
  }

  // Reject if percentages don't sum to ~100
  if (!monetaryEqual(totalPct, 100)) {
    throw new SplitCalculatorError(
      `Percentages sum to ${totalPct.toFixed(2)}%, expected 100% (±0.01%).`
    );
  }

  const splits: ComputedSplit[] = members.map((m) => {
    const pct = m.percentage ?? 0;
    return {
      userId: m.userId ?? null,
      guestName: m.guestName ?? null,
      shareInr: roundHalfUp(totalInr * (pct / 100)),
      sharePct: roundHalfUp(pct),
      shareRatio: null,
      isPayer: isPayer(m, payerUserId, payerGuestName),
    };
  });

  // Penny correction on largest share
  const currentTotal = splits.reduce((acc, s) => acc + s.shareInr, 0);
  const diff = roundHalfUp(totalInr - currentTotal);

  if (Math.abs(diff) >= 0.01) {
    const largestIdx = splits.reduce(
      (maxIdx, s, i) => (s.shareInr > splits[maxIdx]!.shareInr ? i : maxIdx),
      0
    );
    splits[largestIdx]!.shareInr = roundHalfUp(splits[largestIdx]!.shareInr + diff);
  }

  return splits;
}

export function calculateShareSplit(
  totalInr: number,
  members: SplitMember[],
  payerUserId: string | null,
  payerGuestName: string | null
): ComputedSplit[] {
  if (members.length === 0) {
    throw new SplitCalculatorError('Cannot split among zero members.');
  }

  const totalRatio = members.reduce((acc, m) => acc + (m.shares ?? 0), 0);
  if (totalRatio <= 0) {
    throw new SplitCalculatorError('Total share ratio must be greater than zero.');
  }

  const splits: ComputedSplit[] = members.map((m) => {
    const ratio = m.shares ?? 0;
    return {
      userId: m.userId ?? null,
      guestName: m.guestName ?? null,
      shareInr: roundHalfUp(totalInr * (ratio / totalRatio)),
      sharePct: roundHalfUp((ratio / totalRatio) * 100),
      shareRatio: ratio,
      isPayer: isPayer(m, payerUserId, payerGuestName),
    };
  });

  // Penny correction on largest share
  const currentTotal = splits.reduce((acc, s) => acc + s.shareInr, 0);
  const diff = roundHalfUp(totalInr - currentTotal);

  if (Math.abs(diff) >= 0.01) {
    const largestIdx = splits.reduce(
      (maxIdx, s, i) => (s.shareInr > splits[maxIdx]!.shareInr ? i : maxIdx),
      0
    );
    splits[largestIdx]!.shareInr = roundHalfUp(splits[largestIdx]!.shareInr + diff);
  }

  return splits;
}

// ─── Main Entry Point ───

export function calculateSplits(
  splitType: SplitType,
  totalInr: number,
  members: SplitMember[],
  payerUserId: string | null,
  payerGuestName: string | null
): ComputedSplit[] {
  if (totalInr < 0) {
    // Negative amounts (refunds) are handled by flipping sign, splitting, then flipping back
    const positiveSplits = calculateSplits(splitType, Math.abs(totalInr), members, payerUserId, payerGuestName);
    return positiveSplits.map((s) => ({ ...s, shareInr: -s.shareInr }));
  }

  let splits: ComputedSplit[];

  switch (splitType) {
    case 'equal':
      splits = calculateEqualSplit(totalInr, members, payerUserId, payerGuestName);
      break;
    case 'unequal':
      splits = calculateUnequalSplit(totalInr, members, payerUserId, payerGuestName);
      break;
    case 'percentage':
      splits = calculatePercentageSplit(totalInr, members, payerUserId, payerGuestName);
      break;
    case 'share':
      splits = calculateShareSplit(totalInr, members, payerUserId, payerGuestName);
      break;
    default: {
      const _exhaustive: never = splitType;
      throw new SplitCalculatorError(`Unknown split type: ${_exhaustive}`);
    }
  }

  // Final validation: splits must sum to total ±0.01
  const sum = splits.reduce((acc, s) => acc + Math.abs(s.shareInr), 0);
  if (!monetaryEqual(sum, Math.abs(totalInr))) {
    log.error(
      { splitType, totalInr, sum, diff: Math.abs(sum - Math.abs(totalInr)) },
      'Split sum validation failed after calculation'
    );
    throw new SplitCalculatorError(
      `Internal error: splits sum to ₹${sum.toFixed(2)} but total is ₹${Math.abs(totalInr).toFixed(2)}.`
    );
  }

  return splits;
}

// ─── Helpers ───

function isPayer(
  member: SplitMember,
  payerUserId: string | null,
  payerGuestName: string | null
): boolean {
  if (payerUserId && member.userId === payerUserId) return true;
  if (payerGuestName && member.guestName === payerGuestName) return true;
  return false;
}

// ─── Custom Error ───

export class SplitCalculatorError extends Error {
  public readonly code: string;

  constructor(message: string, code = 'SPLIT_ERROR') {
    super(message);
    this.name = 'SplitCalculatorError';
    this.code = code;
    Object.assign(this, { statusCode: 422 });
  }
}
