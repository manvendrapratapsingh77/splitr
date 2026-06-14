import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth, requireGroupMember, requireGroupNotArchived } from '../../middleware/auth.middleware.js';
import { createSettlementSchema, listSettlements, createSettlement, deleteSettlement } from './settlements.service.js';

export async function settlementsRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  // ─── GET /groups/:id/settlements ───
  app.get(
    '/:id/settlements',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const settlements = await listSettlements(request.params.id);
      return reply.status(200).send({ data: settlements });
    }
  );

  // ─── POST /groups/:id/settlements ───
  app.post(
    '/:id/settlements',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const input = createSettlementSchema.parse(request.body);
      const settlement = await createSettlement(
        request.params.id,
        input,
        request.user.userId
      );
      return reply.status(201).send({ data: settlement });
    }
  );

  // ─── DELETE /groups/:id/settlements/:settlementId ───
  app.delete(
    '/:id/settlements/:settlementId',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string; settlementId: string } }>,
      reply: FastifyReply
    ) => {
      await deleteSettlement(
        request.params.id,
        request.params.settlementId,
        request.user.userId
      );
      return reply.status(200).send({ data: { message: 'Settlement deleted.' } });
    }
  );
}
