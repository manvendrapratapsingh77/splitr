import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth, requireGroupMember, requireGroupNotArchived } from '../../middleware/auth.middleware.js';
import { startImport, commitImport, listImportSessions, getImportSession, getSessionAnomalies } from './import.service.js';
import { resolveAnomaly, type ResolveInput } from './anomaly-resolver.js';
import { generateImportReport } from './import-report.js';
import { z } from 'zod';

const resolveSchema = z.object({
  action: z.enum(['approve', 'reject', 'custom']),
  data: z.record(z.unknown()).optional(),
});

export async function importRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  // ─── POST /groups/:id/import — Upload CSV ───
  app.post(
    '/:id/import',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const file = await request.file();
      if (!file) {
        return reply.status(400).send({
          error: {
            code: 'NO_FILE',
            message: 'CSV file is required.',
          },
        });
      }

      const buffer = await file.toBuffer();
      const result = await startImport(
        request.params.id,
        file.filename,
        buffer,
        request.user.userId
      );

      return reply.status(201).send({ data: result });
    }
  );

  // ─── GET /groups/:id/import — List sessions ───
  app.get(
    '/:id/import',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const sessions = await listImportSessions(request.params.id);
      return reply.status(200).send({ data: sessions });
    }
  );

  // ─── GET /groups/:id/import/:sessionId ───
  app.get(
    '/:id/import/:sessionId',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string; sessionId: string } }>,
      reply: FastifyReply
    ) => {
      const session = await getImportSession(request.params.sessionId);
      return reply.status(200).send({ data: session });
    }
  );

  // ─── GET /groups/:id/import/:sessionId/anomalies ───
  app.get(
    '/:id/import/:sessionId/anomalies',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string; sessionId: string } }>,
      reply: FastifyReply
    ) => {
      const anomalies = await getSessionAnomalies(request.params.sessionId);
      return reply.status(200).send({ data: anomalies });
    }
  );

  // ─── PATCH /groups/:id/import/:sessionId/anomalies/:anomalyId ───
  app.patch(
    '/:id/import/:sessionId/anomalies/:anomalyId',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string; sessionId: string; anomalyId: string } }>,
      reply: FastifyReply
    ) => {
      const input = resolveSchema.parse(request.body) as ResolveInput;
      const result = await resolveAnomaly(
        request.params.anomalyId,
        input,
        request.user.userId
      );
      return reply.status(200).send({ data: result });
    }
  );

  // ─── POST /groups/:id/import/:sessionId/confirm ───
  app.post(
    '/:id/import/:sessionId/confirm',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string; sessionId: string } }>,
      reply: FastifyReply
    ) => {
      const report = await commitImport(request.params.sessionId, request.user.userId);
      return reply.status(200).send({ data: report });
    }
  );

  // ─── GET /groups/:id/import/:sessionId/report ───
  app.get(
    '/:id/import/:sessionId/report',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string; sessionId: string } }>,
      reply: FastifyReply
    ) => {
      const report = await generateImportReport(request.params.sessionId);
      return reply.status(200).send({ data: report });
    }
  );
}
