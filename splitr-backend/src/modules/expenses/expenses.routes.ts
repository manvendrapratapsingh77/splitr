import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth, requireGroupMember, requireGroupNotArchived } from '../../middleware/auth.middleware.js';
import { createExpenseSchema, updateExpenseSchema, expenseQuerySchema } from './expenses.schema.js';
import { listExpenses, getExpenseById, createExpense, updateExpense, deleteExpense } from './expenses.service.js';

export async function expensesRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  // ─── GET /groups/:id/expenses ───
  app.get(
    '/:id/expenses',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const query = expenseQuerySchema.parse(request.query);
      const result = await listExpenses(request.params.id, query);
      return reply.status(200).send(result);
    }
  );

  // ─── POST /groups/:id/expenses ───
  app.post(
    '/:id/expenses',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const input = createExpenseSchema.parse(request.body);
      const expense = await createExpense(request.params.id, input, request.user.userId);
      return reply.status(201).send({ data: expense });
    }
  );

  // ─── GET /groups/:id/expenses/:expId ───
  app.get(
    '/:id/expenses/:expId',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string; expId: string } }>,
      reply: FastifyReply
    ) => {
      const expense = await getExpenseById(request.params.id, request.params.expId);
      return reply.status(200).send({ data: expense });
    }
  );

  // ─── PATCH /groups/:id/expenses/:expId ───
  app.patch(
    '/:id/expenses/:expId',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string; expId: string } }>,
      reply: FastifyReply
    ) => {
      const input = updateExpenseSchema.parse(request.body);
      const expense = await updateExpense(
        request.params.id,
        request.params.expId,
        input,
        request.user.userId
      );
      return reply.status(200).send({ data: expense });
    }
  );

  // ─── DELETE /groups/:id/expenses/:expId ───
  app.delete(
    '/:id/expenses/:expId',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string; expId: string } }>,
      reply: FastifyReply
    ) => {
      await deleteExpense(request.params.id, request.params.expId, request.user.userId);
      return reply.status(200).send({ data: { message: 'Expense deleted.' } });
    }
  );
}
