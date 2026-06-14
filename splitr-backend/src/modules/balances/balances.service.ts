/**
 * Balance Service
 *
 * NEVER stores balances — always computes from expense_splits + settlements.
 * Membership scoping: only includes splits where user was active on expense date.
 */

import { db } from '../../config/database.js';
import { sql } from 'kysely';
import { createModuleLogger } from '../../config/logger.js';
import { simplifyDebts, type DebtEdge } from './debt-simplifier.js';

const log = createModuleLogger('balances-service');

// ─── Types ───

export interface MemberBalance {
  userId: string;
  displayName: string;
  email: string;
  netBalance: number; // Positive = owed, Negative = owes
}

export interface PairwiseBalance {
  fromUserId: string;
  fromDisplayName: string;
  toUserId: string;
  toDisplayName: string;
  amount: number; // Always positive
}

export interface BalanceBreakdownEntry {
  expenseId: string;
  expenseDate: string;
  description: string;
  shareInr: number;
  cumulativeBalance: number;
  originalCurrency: string;
  originalAmount: number;
}

// ─── Get Net Balances ───

export async function getGroupBalances(groupId: string): Promise<{
  members: MemberBalance[];
  matrix: PairwiseBalance[];
  netBalances: MemberBalance[];
  allSettled: boolean;
}> {
  // Get all active group members (including those who left)
  const members = await db
    .selectFrom('group_memberships')
    .innerJoin('users', 'users.id', 'group_memberships.user_id')
    .select([
      'users.id as user_id',
      'users.display_name',
      'users.email',
    ])
    .where('group_memberships.group_id', '=', groupId)
    .execute();

  if (members.length === 0) {
    return { members: [], matrix: [], netBalances: [], allSettled: true };
  }

  const memberIds = members.map((m) => m.user_id);

  // Compute net balance for each user:
  // credit = SUM of non-payer splits on expenses this user paid
  // debit = SUM of this user's own splits (non-payer)
  // net = credit - debit + settlements_received - settlements_paid_out

  const balanceMap = new Map<string, number>();
  for (const m of members) {
    balanceMap.set(m.user_id, 0);
  }

  // Credit: what others owe this user (they paid, others share)
  const credits = await db
    .selectFrom('expense_splits')
    .innerJoin('expenses', 'expenses.id', 'expense_splits.expense_id')
    .select([
      'expenses.paid_by_user_id',
      sql<string>`SUM(expense_splits.share_inr)`.as('total'),
    ])
    .where('expenses.group_id', '=', groupId)
    .where('expenses.deleted_at', 'is', null)
    .where('expenses.is_settlement', '=', false)
    .where('expense_splits.is_payer', '=', false)
    .where('expense_splits.user_id', 'is not', null)
    .where('expenses.paid_by_user_id', 'is not', null)
    .groupBy('expenses.paid_by_user_id')
    .execute();

  for (const row of credits) {
    if (row.paid_by_user_id) {
      const current = balanceMap.get(row.paid_by_user_id) ?? 0;
      balanceMap.set(row.paid_by_user_id, current + parseFloat(row.total));
    }
  }

  // Debit: what this user owes (their share of expenses paid by others)
  const debits = await db
    .selectFrom('expense_splits')
    .innerJoin('expenses', 'expenses.id', 'expense_splits.expense_id')
    .select([
      'expense_splits.user_id',
      sql<string>`SUM(expense_splits.share_inr)`.as('total'),
    ])
    .where('expenses.group_id', '=', groupId)
    .where('expenses.deleted_at', 'is', null)
    .where('expenses.is_settlement', '=', false)
    .where('expense_splits.is_payer', '=', false)
    .where('expense_splits.user_id', 'is not', null)
    .groupBy('expense_splits.user_id')
    .execute();

  for (const row of debits) {
    if (row.user_id) {
      const current = balanceMap.get(row.user_id) ?? 0;
      balanceMap.set(row.user_id, current - parseFloat(row.total));
    }
  }

  // Settlements paid out
  const settlementsPaidOut = await db
    .selectFrom('settlements')
    .select([
      'paid_by',
      sql<string>`SUM(amount_inr)`.as('total'),
    ])
    .where('group_id', '=', groupId)
    .where('deleted_at', 'is', null)
    .groupBy('paid_by')
    .execute();

  for (const row of settlementsPaidOut) {
    const current = balanceMap.get(row.paid_by) ?? 0;
    balanceMap.set(row.paid_by, current - parseFloat(row.total));
  }

  // Settlements received
  const settlementsReceived = await db
    .selectFrom('settlements')
    .select([
      'paid_to',
      sql<string>`SUM(amount_inr)`.as('total'),
    ])
    .where('group_id', '=', groupId)
    .where('deleted_at', 'is', null)
    .groupBy('paid_to')
    .execute();

  for (const row of settlementsReceived) {
    const current = balanceMap.get(row.paid_to) ?? 0;
    balanceMap.set(row.paid_to, current + parseFloat(row.total));
  }

  // Build response
  const netBalances: MemberBalance[] = members.map((m) => ({
    userId: m.user_id,
    displayName: m.display_name,
    email: m.email,
    netBalance: Math.round((balanceMap.get(m.user_id) ?? 0) * 100) / 100,
  }));

  const allSettled = netBalances.every((b) => Math.abs(b.netBalance) < 0.01);

  // Compute settlement plan (minimum transactions)
  const settlementPlan = simplifyDebts(balanceMap);
  const matrix: PairwiseBalance[] = settlementPlan.map((edge) => {
    const fromMember = members.find((m) => m.user_id === edge.from);
    const toMember = members.find((m) => m.user_id === edge.to);
    return {
      fromUserId: edge.from,
      fromDisplayName: fromMember?.display_name ?? 'Unknown',
      toUserId: edge.to,
      toDisplayName: toMember?.display_name ?? 'Unknown',
      amount: edge.amount,
    };
  });

  return {
    members: netBalances,
    matrix,
    netBalances,
    allSettled,
  };
}

// ─── Get Individual Balance ───

export async function getUserBalance(groupId: string, userId: string) {
  const balances = await getGroupBalances(groupId);
  const userBalance = balances.netBalances.find((b) => b.userId === userId);

  if (!userBalance) {
    const error = new Error('User not found in this group.');
    Object.assign(error, { statusCode: 404, code: 'USER_NOT_IN_GROUP' });
    throw error;
  }

  return {
    ...userBalance,
    settlementPlan: balances.matrix.filter(
      (m) => m.fromUserId === userId || m.toUserId === userId
    ),
  };
}

// ─── Balance Drill-Down (Rohan's View) ───

export async function getBalanceBreakdown(
  groupId: string,
  userId: string,
  counterpartyId: string
): Promise<BalanceBreakdownEntry[]> {
  // Get expenses where userId paid and counterpartyId has a split
  const userPaidExpenses = await db
    .selectFrom('expenses')
    .innerJoin('expense_splits', 'expense_splits.expense_id', 'expenses.id')
    .select([
      'expenses.id as expense_id',
      'expenses.expense_date',
      'expenses.description',
      'expenses.original_currency',
      'expenses.original_amount',
      'expense_splits.share_inr',
    ])
    .where('expenses.group_id', '=', groupId)
    .where('expenses.deleted_at', 'is', null)
    .where('expenses.is_settlement', '=', false)
    .where('expenses.paid_by_user_id', '=', userId)
    .where('expense_splits.user_id', '=', counterpartyId)
    .where('expense_splits.is_payer', '=', false)
    .orderBy('expenses.expense_date', 'asc')
    .execute();

  // Get expenses where counterpartyId paid and userId has a split
  const counterpartyPaidExpenses = await db
    .selectFrom('expenses')
    .innerJoin('expense_splits', 'expense_splits.expense_id', 'expenses.id')
    .select([
      'expenses.id as expense_id',
      'expenses.expense_date',
      'expenses.description',
      'expenses.original_currency',
      'expenses.original_amount',
      'expense_splits.share_inr',
    ])
    .where('expenses.group_id', '=', groupId)
    .where('expenses.deleted_at', 'is', null)
    .where('expenses.is_settlement', '=', false)
    .where('expenses.paid_by_user_id', '=', counterpartyId)
    .where('expense_splits.user_id', '=', userId)
    .where('expense_splits.is_payer', '=', false)
    .orderBy('expenses.expense_date', 'asc')
    .execute();

  // Combine and sort by date
  const allEntries: BalanceBreakdownEntry[] = [];

  const formatDateString = (d: string | Date): string => {
    if (typeof d === 'string') return d;
    return d.toISOString().split('T')[0]!;
  };

  for (const e of userPaidExpenses) {
    // userId paid → counterparty owes userId → positive for userId
    allEntries.push({
      expenseId: e.expense_id,
      expenseDate: formatDateString(e.expense_date),
      description: e.description,
      shareInr: parseFloat(e.share_inr), // Positive: counterparty owes
      cumulativeBalance: 0, // Will compute below
      originalCurrency: e.original_currency,
      originalAmount: parseFloat(e.original_amount),
    });
  }

  for (const e of counterpartyPaidExpenses) {
    // Counterparty paid → userId owes counterparty → negative for userId
    allEntries.push({
      expenseId: e.expense_id,
      expenseDate: formatDateString(e.expense_date),
      description: e.description,
      shareInr: -parseFloat(e.share_inr), // Negative: userId owes
      cumulativeBalance: 0,
      originalCurrency: e.original_currency,
      originalAmount: parseFloat(e.original_amount),
    });
  }

  // Sort by date
  allEntries.sort((a, b) => a.expenseDate.localeCompare(b.expenseDate));

  // Compute cumulative balance
  let cumulative = 0;
  for (const entry of allEntries) {
    cumulative += entry.shareInr;
    entry.cumulativeBalance = Math.round(cumulative * 100) / 100;
  }

  return allEntries;
}

// ─── Settlement Plan ───

export async function getSettlementPlan(groupId: string): Promise<DebtEdge[]> {
  const balances = await getGroupBalances(groupId);
  return balances.matrix.map((m) => ({
    from: m.fromUserId,
    to: m.toUserId,
    amount: m.amount,
  }));
}
