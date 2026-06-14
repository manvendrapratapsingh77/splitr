import { db } from '../../config/database.js';
import { sql } from 'kysely';
import { createModuleLogger } from '../../config/logger.js';
import { z } from 'zod';

const log = createModuleLogger('settlements-service');

export const createSettlementSchema = z.object({
  paidBy: z.string().uuid(),
  paidTo: z.string().uuid(),
  amountInr: z.number().positive('Settlement amount must be positive'),
  settledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  notes: z.string().max(500).trim().optional(),
}).refine(
  (data) => data.paidBy !== data.paidTo,
  { message: 'Cannot settle with yourself.', path: ['paidTo'] }
);
export type CreateSettlementInput = z.infer<typeof createSettlementSchema>;

// ─── List Settlements ───

export async function listSettlements(groupId: string) {
  return db
    .selectFrom('settlements')
    .innerJoin('users as payer', 'payer.id', 'settlements.paid_by')
    .innerJoin('users as payee', 'payee.id', 'settlements.paid_to')
    .select([
      'settlements.id',
      'settlements.group_id',
      'settlements.paid_by',
      'payer.display_name as payer_name',
      'settlements.paid_to',
      'payee.display_name as payee_name',
      'settlements.amount_inr',
      'settlements.settled_at',
      'settlements.notes',
      'settlements.created_at',
    ])
    .where('settlements.group_id', '=', groupId)
    .where('settlements.deleted_at', 'is', null)
    .orderBy('settlements.settled_at', 'desc')
    .execute();
}

// ─── Create Settlement ───

export async function createSettlement(
  groupId: string,
  input: CreateSettlementInput,
  createdBy: string
) {
  // Validate: settlement should not exceed outstanding debt
  // Query pairwise balance between paidBy and paidTo
  const paidByCredits = await db
    .selectFrom('expense_splits')
    .innerJoin('expenses', 'expenses.id', 'expense_splits.expense_id')
    .select(sql<string>`COALESCE(SUM(expense_splits.share_inr), 0)`.as('total'))
    .where('expenses.group_id', '=', groupId)
    .where('expenses.deleted_at', 'is', null)
    .where('expenses.is_settlement', '=', false)
    .where('expenses.paid_by_user_id', '=', input.paidTo)
    .where('expense_splits.user_id', '=', input.paidBy)
    .where('expense_splits.is_payer', '=', false)
    .executeTakeFirst();

  const paidByDebits = await db
    .selectFrom('expense_splits')
    .innerJoin('expenses', 'expenses.id', 'expense_splits.expense_id')
    .select(sql<string>`COALESCE(SUM(expense_splits.share_inr), 0)`.as('total'))
    .where('expenses.group_id', '=', groupId)
    .where('expenses.deleted_at', 'is', null)
    .where('expenses.is_settlement', '=', false)
    .where('expenses.paid_by_user_id', '=', input.paidBy)
    .where('expense_splits.user_id', '=', input.paidTo)
    .where('expense_splits.is_payer', '=', false)
    .executeTakeFirst();

  // Previous settlements between these two
  const prevSettlementsPaid = await db
    .selectFrom('settlements')
    .select(sql<string>`COALESCE(SUM(amount_inr), 0)`.as('total'))
    .where('group_id', '=', groupId)
    .where('paid_by', '=', input.paidBy)
    .where('paid_to', '=', input.paidTo)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  const prevSettlementsReceived = await db
    .selectFrom('settlements')
    .select(sql<string>`COALESCE(SUM(amount_inr), 0)`.as('total'))
    .where('group_id', '=', groupId)
    .where('paid_by', '=', input.paidTo)
    .where('paid_to', '=', input.paidBy)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  const outstandingDebt =
    parseFloat(paidByCredits?.total ?? '0') -
    parseFloat(paidByDebits?.total ?? '0') -
    parseFloat(prevSettlementsPaid?.total ?? '0') +
    parseFloat(prevSettlementsReceived?.total ?? '0');

  if (input.amountInr > outstandingDebt + 0.01) {
    const error = new Error('Settlement exceeds outstanding debt.');
    Object.assign(error, {
      statusCode: 422,
      code: 'OVERPAYMENT',
      outstandingDebt: Math.round(outstandingDebt * 100) / 100,
      attemptedAmount: input.amountInr,
    });
    throw error;
  }

  const settlement = await db.transaction().execute(async (trx) => {
    const result = await trx
      .insertInto('settlements')
      .values({
        group_id: groupId,
        paid_by: input.paidBy,
        paid_to: input.paidTo,
        amount_inr: input.amountInr.toFixed(2),
        settled_at: input.settledAt,
        notes: input.notes ?? null,
        created_by: createdBy,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    // Audit log
    await trx
      .insertInto('audit_log')
      .values({
        actor_id: createdBy,
        entity_type: 'settlement',
        entity_id: result.id,
        action: 'CREATE',
        metadata: {
          groupId,
          paidBy: input.paidBy,
          paidTo: input.paidTo,
          amount: input.amountInr,
        } as Record<string, unknown>,
      })
      .execute();

    return result;
  });

  log.info({ settlementId: settlement.id, groupId }, 'Settlement created');
  return settlement;
}

// ─── Soft Delete Settlement ───

export async function deleteSettlement(groupId: string, settlementId: string, userId: string) {
  const settlement = await db
    .selectFrom('settlements')
    .selectAll()
    .where('id', '=', settlementId)
    .where('group_id', '=', groupId)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (!settlement) {
    const error = new Error('Settlement not found.');
    Object.assign(error, { statusCode: 404, code: 'SETTLEMENT_NOT_FOUND' });
    throw error;
  }

  await db
    .updateTable('settlements')
    .set({ deleted_at: new Date() })
    .where('id', '=', settlementId)
    .execute();

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: userId,
      entity_type: 'settlement',
      entity_id: settlementId,
      action: 'DELETE',
    })
    .execute();

  log.info({ settlementId, groupId }, 'Settlement soft-deleted');
}
