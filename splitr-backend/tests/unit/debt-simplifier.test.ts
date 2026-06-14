import { describe, it, expect } from 'vitest';
import { simplifyDebts, type DebtEdge } from '../../src/modules/balances/debt-simplifier.js';

describe('simplifyDebts', () => {
  it('handles simple two-person debt', () => {
    const balances = new Map([
      ['alice', 100],
      ['bob', -100],
    ]);

    const edges = simplifyDebts(balances);
    expect(edges).toHaveLength(1);
    expect(edges[0]).toEqual({ from: 'bob', to: 'alice', amount: 100 });
  });

  it('handles three-person circular debt', () => {
    // Alice is owed 50, Bob owes 30, Charlie owes 20
    const balances = new Map([
      ['alice', 50],
      ['bob', -30],
      ['charlie', -20],
    ]);

    const edges = simplifyDebts(balances);
    expect(edges).toHaveLength(2);

    const total = edges.reduce((acc, e) => acc + e.amount, 0);
    expect(total).toBe(50);
  });

  it('handles zero balances — should produce no edges', () => {
    const balances = new Map([
      ['alice', 0],
      ['bob', 0],
      ['charlie', 0],
    ]);

    const edges = simplifyDebts(balances);
    expect(edges).toHaveLength(0);
  });

  it('handles near-zero balances within epsilon', () => {
    const balances = new Map([
      ['alice', 0.005],
      ['bob', -0.005],
    ]);

    const edges = simplifyDebts(balances);
    // Both are within epsilon (0.01), should produce no edges
    expect(edges).toHaveLength(0);
  });

  it('handles multiple creditors and debtors', () => {
    const balances = new Map([
      ['alice', 200],   // owed 200
      ['bob', 100],     // owed 100
      ['charlie', -150],// owes 150
      ['dave', -150],   // owes 150
    ]);

    const edges = simplifyDebts(balances);

    // Verify total debtor payments = total creditor credits
    const totalPaid = edges.reduce((acc, e) => acc + e.amount, 0);
    expect(totalPaid).toBe(300);

    // Verify no self-payments
    for (const edge of edges) {
      expect(edge.from).not.toBe(edge.to);
      expect(edge.amount).toBeGreaterThan(0);
    }
  });

  it('minimizes number of transactions', () => {
    // 5 people, various balances
    const balances = new Map([
      ['a', 300],   // creditor
      ['b', -100],  // debtor
      ['c', -100],  // debtor
      ['d', -50],   // debtor
      ['e', -50],   // debtor
    ]);

    const edges = simplifyDebts(balances);
    // Optimal: 4 transactions (4 debtors paying 1 creditor)
    expect(edges.length).toBeLessThanOrEqual(4);

    // All debtors pay the single creditor
    for (const edge of edges) {
      expect(edge.to).toBe('a');
    }
  });

  it('handles float precision correctly', () => {
    const balances = new Map([
      ['alice', 33.33],
      ['bob', 33.33],
      ['charlie', -66.66],
    ]);

    const edges = simplifyDebts(balances);

    // Should settle without creating spurious micro-transactions
    const totalPaid = edges.reduce((acc, e) => acc + e.amount, 0);
    expect(Math.abs(totalPaid - 66.66)).toBeLessThan(0.02);
  });

  it('handles single person with balance — nothing to settle', () => {
    const balances = new Map([
      ['alice', 100],
    ]);

    const edges = simplifyDebts(balances);
    // No one to settle with
    expect(edges).toHaveLength(0);
  });
});
