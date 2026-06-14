import { describe, it, expect } from 'vitest';
import {
  calculateEqualSplit,
  calculateUnequalSplit,
  calculatePercentageSplit,
  calculateShareSplit,
  calculateSplits,
  roundHalfUp,
  monetaryEqual,
  SplitCalculatorError,
} from '../../src/modules/expenses/split-calculator.js';

describe('roundHalfUp', () => {
  it('rounds 899.995 to 900.00 (ROUND_HALF_UP)', () => {
    expect(roundHalfUp(899.995)).toBe(900.00);
  });

  it('rounds 33.333 to 33.33', () => {
    expect(roundHalfUp(33.333)).toBe(33.33);
  });

  it('rounds 33.335 to 33.34', () => {
    expect(roundHalfUp(33.335)).toBe(33.34);
  });

  it('rounds 0.005 to 0.01', () => {
    expect(roundHalfUp(0.005)).toBe(0.01);
  });
});

describe('monetaryEqual', () => {
  it('treats 100.00 and 100.00 as equal', () => {
    expect(monetaryEqual(100.00, 100.00)).toBe(true);
  });

  it('treats 100.00 and 100.005 as equal (within 0.01)', () => {
    expect(monetaryEqual(100.00, 100.005)).toBe(true);
  });

  it('treats 100.00 and 100.02 as NOT equal', () => {
    expect(monetaryEqual(100.00, 100.02)).toBe(false);
  });
});

describe('calculateEqualSplit', () => {
  it('splits ₹100 equally among 3 people — penny goes to payer', () => {
    const splits = calculateEqualSplit(100, [
      { userId: 'aisha' },
      { userId: 'rohan' },
      { userId: 'priya' },
    ], 'aisha', null);

    expect(splits).toHaveLength(3);

    // Payer (Aisha) gets the penny correction
    const aisha = splits.find(s => s.userId === 'aisha');
    const rohan = splits.find(s => s.userId === 'rohan');
    const priya = splits.find(s => s.userId === 'priya');

    expect(aisha?.isPayer).toBe(true);
    expect(aisha?.shareInr).toBe(33.34);
    expect(rohan?.shareInr).toBe(33.33);
    expect(priya?.shareInr).toBe(33.33);

    // Sum must equal total
    const sum = splits.reduce((acc, s) => acc + s.shareInr, 0);
    expect(monetaryEqual(sum, 100)).toBe(true);
  });

  it('splits ₹48000 equally among 4 people — no penny issue', () => {
    const splits = calculateEqualSplit(48000, [
      { userId: 'a' }, { userId: 'b' }, { userId: 'c' }, { userId: 'd' },
    ], 'a', null);

    for (const s of splits) {
      expect(s.shareInr).toBe(12000);
    }
  });

  it('splits ₹1199 among 4 people', () => {
    const splits = calculateEqualSplit(1199, [
      { userId: 'a' }, { userId: 'b' }, { userId: 'c' }, { userId: 'd' },
    ], 'b', null);

    const sum = splits.reduce((acc, s) => acc + s.shareInr, 0);
    expect(monetaryEqual(sum, 1199)).toBe(true);
  });

  it('throws on zero members', () => {
    expect(() => calculateEqualSplit(100, [], 'a', null)).toThrow(SplitCalculatorError);
  });
});

describe('calculateUnequalSplit', () => {
  it('accepts valid unequal split (Rohan 700, Priya 400, Meera 400)', () => {
    const splits = calculateUnequalSplit(1500, [
      { userId: 'rohan', amount: 700 },
      { userId: 'priya', amount: 400 },
      { userId: 'meera', amount: 400 },
    ], 'rohan', null);

    expect(splits).toHaveLength(3);
    expect(splits.find(s => s.userId === 'rohan')?.shareInr).toBe(700);
    expect(splits.find(s => s.userId === 'priya')?.shareInr).toBe(400);
  });

  it('rejects unequal split that does not sum to total', () => {
    expect(() =>
      calculateUnequalSplit(1500, [
        { userId: 'a', amount: 700 },
        { userId: 'b', amount: 400 },
        { userId: 'c', amount: 500 }, // Sum = 1600, not 1500
      ], 'a', null)
    ).toThrow(SplitCalculatorError);
  });
});

describe('calculatePercentageSplit', () => {
  it('splits ₹1440 by percentages (30+30+30+10=100)', () => {
    const splits = calculatePercentageSplit(1440, [
      { userId: 'a', percentage: 30 },
      { userId: 'b', percentage: 30 },
      { userId: 'c', percentage: 30 },
      { userId: 'd', percentage: 10 },
    ], 'a', null);

    const sum = splits.reduce((acc, s) => acc + s.shareInr, 0);
    expect(monetaryEqual(sum, 1440)).toBe(true);
  });

  it('throws PERCENTAGE_OVERFLOW when sum > 100.01', () => {
    expect(() =>
      calculatePercentageSplit(1440, [
        { userId: 'a', percentage: 30 },
        { userId: 'b', percentage: 30 },
        { userId: 'c', percentage: 30 },
        { userId: 'd', percentage: 20 }, // Sum = 110
      ], 'a', null)
    ).toThrow('PERCENTAGE_OVERFLOW');
  });
});

describe('calculateShareSplit', () => {
  it('splits ₹3600 by shares (1:2:1:2 = 600:1200:600:1200)', () => {
    const splits = calculateShareSplit(3600, [
      { userId: 'a', shares: 1 },
      { userId: 'b', shares: 2 },
      { userId: 'c', shares: 1 },
      { userId: 'd', shares: 2 },
    ], 'c', null);

    expect(splits.find(s => s.userId === 'a')?.shareInr).toBe(600);
    expect(splits.find(s => s.userId === 'b')?.shareInr).toBe(1200);
    expect(splits.find(s => s.userId === 'c')?.shareInr).toBe(600);
    expect(splits.find(s => s.userId === 'd')?.shareInr).toBe(1200);

    const sum = splits.reduce((acc, s) => acc + s.shareInr, 0);
    expect(monetaryEqual(sum, 3600)).toBe(true);
  });

  it('handles April rent shares: Aisha 2, Rohan 1, Priya 1', () => {
    const splits = calculateShareSplit(48000, [
      { userId: 'aisha', shares: 2 },
      { userId: 'rohan', shares: 1 },
      { userId: 'priya', shares: 1 },
    ], 'aisha', null);

    expect(splits.find(s => s.userId === 'aisha')?.shareInr).toBe(24000);
    expect(splits.find(s => s.userId === 'rohan')?.shareInr).toBe(12000);
    expect(splits.find(s => s.userId === 'priya')?.shareInr).toBe(12000);
    expect(splits.find(s => s.userId === 'aisha')?.isPayer).toBe(true);
  });
});

describe('calculateSplits — negative amounts (refunds)', () => {
  it('handles negative refund by flipping signs', () => {
    const splits = calculateSplits('equal', -30, [
      { userId: 'a' }, { userId: 'b' }, { userId: 'c' }, { userId: 'd' },
    ], 'a', null);

    for (const s of splits) {
      expect(s.shareInr).toBeLessThanOrEqual(0);
    }
    const sum = splits.reduce((acc, s) => acc + s.shareInr, 0);
    expect(monetaryEqual(Math.abs(sum), 30)).toBe(true);
  });
});

describe('calculateSplits — guest participants', () => {
  it('supports guest names in splits', () => {
    const splits = calculateSplits('equal', 150, [
      { userId: 'a' },
      { userId: 'b' },
      { userId: 'c' },
      { userId: 'd' },
      { guestName: 'Kabir' },
    ], 'd', null);

    expect(splits).toHaveLength(5);
    const kabir = splits.find(s => s.guestName === 'Kabir');
    expect(kabir).toBeDefined();
    expect(kabir?.userId).toBeNull();
    expect(kabir?.isPayer).toBe(false);
  });
});
