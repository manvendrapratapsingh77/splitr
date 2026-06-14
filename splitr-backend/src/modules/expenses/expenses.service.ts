import { db } from '../../config/database.js';
import { createModuleLogger } from '../../config/logger.js';
import { calculateSplits, roundHalfUp, type ComputedSplit, type SplitMember } from './split-calculator.js';
import type { CreateExpenseInput, ExpenseQueryInput, UpdateExpenseInput } from './expenses.schema.js';
import { getActiveMembersOnDate } from '../groups/groups.service.js';

const log = createModuleLogger('expenses-service');

// ─── List Expenses ───

export async function listExpenses(groupId: string, query: ExpenseQueryInput) {
  const offset = (query.page - 1) * query.limit;

  let baseQuery = db
    .selectFrom('expenses')
    .selectAll('expenses')
    .where('expenses.group_id', '=', groupId)
    .where('expenses.deleted_at', 'is', null)
    .where('expenses.is_settlement', '=', false);

  if (query.from) {
    baseQuery = baseQuery.where('expenses.expense_date', '>=', query.from);
  }
  if (query.to) {
    baseQuery = baseQuery.where('expenses.expense_date', '<=', query.to);
  }
  if (query.paidBy) {
    baseQuery = baseQuery.where('expenses.paid_by_user_id', '=', query.paidBy);
  }
  if (query.splitType) {
    baseQuery = baseQuery.where('expenses.split_type', '=', query.splitType);
  }

  const [expenses, countResult] = await Promise.all([
    baseQuery
      .orderBy('expenses.expense_date', 'desc')
      .orderBy('expenses.created_at', 'desc')
      .limit(query.limit)
      .offset(offset)
      .execute(),

    db
      .selectFrom('expenses')
      .select(db.fn.countAll<string>().as('count'))
      .where('group_id', '=', groupId)
      .where('deleted_at', 'is', null)
      .where('is_settlement', '=', false)
      .execute()
      .then((rows) => rows[0]),
  ]);

  // Fetch splits for each expense
  const expenseIds = expenses.map((e) => e.id);
  const splits =
    expenseIds.length > 0
      ? await db
          .selectFrom('expense_splits')
          .leftJoin('users', 'users.id', 'expense_splits.user_id')
          .select([
            'expense_splits.id',
            'expense_splits.expense_id',
            'expense_splits.user_id',
            'expense_splits.guest_name',
            'expense_splits.share_inr',
            'expense_splits.share_pct',
            'expense_splits.share_ratio',
            'expense_splits.is_payer',
            'users.display_name',
            'users.email',
          ])
          .where('expense_splits.expense_id', 'in', expenseIds)
          .execute()
      : [];

  // Group splits by expense_id
  const splitsByExpense = new Map<string, typeof splits>();
  for (const split of splits) {
    const existing = splitsByExpense.get(split.expense_id) ?? [];
    existing.push(split);
    splitsByExpense.set(split.expense_id, existing);
  }

  const expensesWithSplits = expenses.map((e) => ({
    ...e,
    splits: splitsByExpense.get(e.id) ?? [],
  }));

  return {
    data: expensesWithSplits,
    total: parseInt(countResult?.count ?? '0', 10),
    page: query.page,
    limit: query.limit,
  };
}

// ─── Get Single Expense ───

export async function getExpenseById(groupId: string, expenseId: string) {
  const expense = await db
    .selectFrom('expenses')
    .selectAll()
    .where('id', '=', expenseId)
    .where('group_id', '=', groupId)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (!expense) {
    const error = new Error('Expense not found.');
    Object.assign(error, { statusCode: 404, code: 'EXPENSE_NOT_FOUND' });
    throw error;
  }

  const splits = await db
    .selectFrom('expense_splits')
    .leftJoin('users', 'users.id', 'expense_splits.user_id')
    .select([
      'expense_splits.id',
      'expense_splits.expense_id',
      'expense_splits.user_id',
      'expense_splits.guest_name',
      'expense_splits.share_inr',
      'expense_splits.share_pct',
      'expense_splits.share_ratio',
      'expense_splits.is_payer',
      'users.display_name',
      'users.email',
    ])
    .where('expense_splits.expense_id', '=', expenseId)
    .execute();

  return { ...expense, splits };
}

// ─── Create Expense ───

export async function createExpense(
  groupId: string,
  input: CreateExpenseInput,
  createdBy: string
) {
  // Validate membership for all split members on expense date
  const activeMembers = await getActiveMembersOnDate(groupId, input.expenseDate);
  const activeMemberIds = new Set(activeMembers.map((m) => m.id));

  for (const member of input.split.members) {
    if (member.userId && !activeMemberIds.has(member.userId)) {
      const error = new Error(
        `User ${member.userId} is not an active member of this group on ${input.expenseDate}.`
      );
      Object.assign(error, { statusCode: 422, code: 'INACTIVE_MEMBER' });
      throw error;
    }
  }

  // Handle FX conversion
  let inrEquivalent = input.originalAmount;
  let exchangeRate = 1;
  let exchangeRateId: string | null = null;

  if (input.originalCurrency !== 'INR') {
    // Look up exchange rate from DB or fetch
    const fxRate = await db
      .selectFrom('exchange_rates')
      .select(['id', 'rate'])
      .where('from_currency', '=', input.originalCurrency)
      .where('to_currency', '=', 'INR')
      .where('rate_date', '=', input.expenseDate)
      .executeTakeFirst();

    if (fxRate) {
      exchangeRate = parseFloat(fxRate.rate);
      exchangeRateId = fxRate.id;
    } else {
      // For manual expense creation, require rate to exist or use fallback
      const lastKnownRate = await db
        .selectFrom('exchange_rates')
        .select(['id', 'rate'])
        .where('from_currency', '=', input.originalCurrency)
        .where('to_currency', '=', 'INR')
        .orderBy('rate_date', 'desc')
        .executeTakeFirst();

      if (lastKnownRate) {
        exchangeRate = parseFloat(lastKnownRate.rate);
        exchangeRateId = lastKnownRate.id;
      } else {
        const error = new Error(
          `No exchange rate found for ${input.originalCurrency} → INR on ${input.expenseDate}. ` +
            'Please import an expense via CSV or add the rate manually.'
        );
        Object.assign(error, { statusCode: 422, code: 'NO_EXCHANGE_RATE' });
        throw error;
      }
    }

    inrEquivalent = roundHalfUp(input.originalAmount * exchangeRate);
  }

  // Build split members
  const splitMembers: SplitMember[] = input.split.members.map((m) => {
    const base: SplitMember = {
      userId: m.userId,
      guestName: m.guestName,
    };
    if ('amount' in m) base.amount = (m as { amount: number }).amount;
    if ('percentage' in m) base.percentage = (m as { percentage: number }).percentage;
    if ('shares' in m) base.shares = (m as { shares: number }).shares;
    return base;
  });

  // Calculate splits
  const computedSplits = calculateSplits(
    input.split.splitType,
    inrEquivalent,
    splitMembers,
    input.paidByUserId ?? null,
    input.paidByGuest ?? null
  );

  // Insert in transaction
  const result = await db.transaction().execute(async (trx) => {
    const expense = await trx
      .insertInto('expenses')
      .values({
        group_id: groupId,
        paid_by_user_id: input.paidByUserId ?? null,
        paid_by_guest: input.paidByGuest ?? null,
        expense_date: input.expenseDate,
        description: input.description,
        original_amount: input.originalAmount.toFixed(2),
        original_currency: input.originalCurrency,
        inr_equivalent: inrEquivalent.toFixed(2),
        exchange_rate: exchangeRate.toFixed(6),
        exchange_rate_id: exchangeRateId,
        split_type: input.split.splitType,
        notes: input.notes ?? null,
        is_settlement: false,
        created_by: createdBy,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    // Insert splits
    const splitRows = computedSplits.map((s) => ({
      expense_id: expense.id,
      user_id: s.userId,
      guest_name: s.guestName,
      share_inr: s.shareInr.toFixed(2),
      share_pct: s.sharePct?.toFixed(3) ?? null,
      share_ratio: s.shareRatio?.toFixed(3) ?? null,
      is_payer: s.isPayer,
    }));

    await trx.insertInto('expense_splits').values(splitRows).execute();

    // Audit log
    await trx
      .insertInto('audit_log')
      .values({
        actor_id: createdBy,
        entity_type: 'expense',
        entity_id: expense.id,
        action: 'CREATE',
        metadata: {
          groupId,
          amount: input.originalAmount,
          currency: input.originalCurrency,
          splitType: input.split.splitType,
        } as Record<string, unknown>,
      })
      .execute();

    return expense;
  });

  log.info({ expenseId: result.id, groupId }, 'Expense created');
  return getExpenseById(groupId, result.id);
}

// ─── Update Expense ───

export async function updateExpense(
  groupId: string,
  expenseId: string,
  input: UpdateExpenseInput,
  userId: string
) {
  const existing = await getExpenseById(groupId, expenseId);

  const updateData: Record<string, unknown> = { updated_at: new Date() };
  if (input.expenseDate !== undefined) updateData['expense_date'] = input.expenseDate;
  if (input.description !== undefined) updateData['description'] = input.description;
  if (input.notes !== undefined) updateData['notes'] = input.notes;

  // Note: updating amount/splits requires full recalculation,
  // which is a more complex operation. For now, only metadata updates.

  const updated = await db
    .updateTable('expenses')
    .set(updateData)
    .where('id', '=', expenseId)
    .where('group_id', '=', groupId)
    .where('deleted_at', 'is', null)
    .returningAll()
    .executeTakeFirstOrThrow();

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: userId,
      entity_type: 'expense',
      entity_id: expenseId,
      action: 'UPDATE',
      diff: { before: existing, after: updated } as Record<string, unknown>,
    })
    .execute();

  log.info({ expenseId, groupId }, 'Expense updated');
  return getExpenseById(groupId, expenseId);
}

// ─── Soft Delete Expense ───

export async function deleteExpense(groupId: string, expenseId: string, userId: string) {
  await getExpenseById(groupId, expenseId);

  await db
    .updateTable('expenses')
    .set({ deleted_at: new Date(), updated_at: new Date() })
    .where('id', '=', expenseId)
    .where('group_id', '=', groupId)
    .execute();

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: userId,
      entity_type: 'expense',
      entity_id: expenseId,
      action: 'DELETE',
    })
    .execute();

  log.info({ expenseId, groupId }, 'Expense soft-deleted');
}
