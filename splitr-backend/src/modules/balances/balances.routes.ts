import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth, requireGroupMember } from '../../middleware/auth.middleware.js';
import { getGroupBalances, getUserBalance, getBalanceBreakdown, getSettlementPlan } from './balances.service.js';

export async function balancesRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  // ─── GET /groups/:id/balances — Full matrix ───
  app.get(
    '/:id/balances',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const balances = await getGroupBalances(request.params.id);
      return reply.status(200).send({ data: balances });
    }
  );

  // ─── GET /groups/:id/balances/summary — Settlement plan ───
  app.get(
    '/:id/balances/summary',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const plan = await getSettlementPlan(request.params.id);
      return reply.status(200).send({ data: plan });
    }
  );

  // ─── GET /groups/:id/balances/:userId — Individual balance ───
  app.get(
    '/:id/balances/:userId',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string; userId: string } }>,
      reply: FastifyReply
    ) => {
      const balance = await getUserBalance(request.params.id, request.params.userId);
      return reply.status(200).send({ data: balance });
    }
  );

  // ─── GET /groups/:id/balances/:userId/breakdown — Drill-down ───
  app.get(
    '/:id/balances/:userId/breakdown',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{
        Params: { id: string; userId: string };
        Querystring: { counterpartyId: string };
      }>,
      reply: FastifyReply
    ) => {
      const counterpartyId = (request.query as { counterpartyId?: string }).counterpartyId;
      if (!counterpartyId) {
        return reply.status(400).send({
          error: {
            code: 'MISSING_COUNTERPARTY',
            message: 'counterpartyId query parameter is required.',
          },
        });
      }

      const breakdown = await getBalanceBreakdown(
        request.params.id,
        request.params.userId,
        counterpartyId
      );
      return reply.status(200).send({ data: breakdown });
    }
  );
}
