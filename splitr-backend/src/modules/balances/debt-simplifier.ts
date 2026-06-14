/**
 * Debt Simplifier — Minimum Transactions Algorithm
 *
 * Uses greedy two-pointer approach to minimize the number of
 * settlement transactions needed to clear all debts.
 *
 * CRITICAL: Uses Math.abs(value) < 0.01 for zero-checks.
 * NEVER uses strict equality on floats.
 */

import { createModuleLogger } from '../../config/logger.js';

const log = createModuleLogger('debt-simplifier');

const EPSILON = 0.01;

export interface DebtEdge {
  from: string;  // debtor (owes money)
  to: string;    // creditor (is owed money)
  amount: number; // always positive
}

/**
 * Input:  Map<userId, netBalance>
 *         Positive = others owe this user (creditor)
 *         Negative = this user owes others (debtor)
 *
 * Output: Minimum set of transactions to settle all debts.
 */
export function simplifyDebts(balances: Map<string, number>): DebtEdge[] {
  // Split into creditors and debtors
  const creditors: Array<{ id: string; balance: number }> = [];
  const debtors: Array<{ id: string; balance: number }> = [];

  for (const [id, balance] of balances) {
    if (balance > EPSILON) {
      creditors.push({ id, balance });
    } else if (balance < -EPSILON) {
      debtors.push({ id, balance: Math.abs(balance) }); // Store as positive
    }
    // Skip zero balances (within epsilon)
  }

  // Sort creditors descending by balance
  creditors.sort((a, b) => b.balance - a.balance);
  // Sort debtors descending by balance (most debt first)
  debtors.sort((a, b) => b.balance - a.balance);

  const edges: DebtEdge[] = [];
  let ci = 0; // creditor index
  let di = 0; // debtor index

  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci]!;
    const debtor = debtors[di]!;

    const amount = Math.min(creditor.balance, debtor.balance);
    const roundedAmount = Math.round(amount * 100) / 100;

    if (roundedAmount >= EPSILON) {
      edges.push({
        from: debtor.id,
        to: creditor.id,
        amount: roundedAmount,
      });
    }

    creditor.balance -= amount;
    debtor.balance -= amount;

    // Advance pointer for whichever is now settled
    if (Math.abs(creditor.balance) < EPSILON) {
      ci++;
    }
    if (Math.abs(debtor.balance) < EPSILON) {
      di++;
    }
  }

  log.debug(
    { edges: edges.length, creditors: creditors.length, debtors: debtors.length },
    'Debts simplified'
  );

  return edges;
}
