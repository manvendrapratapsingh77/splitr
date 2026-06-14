import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth, requireGroupMember, requireGroupNotArchived } from '../../middleware/auth.middleware.js';
import { createGroupSchema, updateGroupSchema, addMemberSchema, updateMemberSchema, paginationSchema } from './groups.schema.js';
import {
  listGroups,
  getGroupById,
  createGroup,
  updateGroup,
  deleteGroup,
  listMembers,
  addMember,
  updateMember,
  removeMember,
} from './groups.service.js';

export async function groupsRoutes(app: FastifyInstance): Promise<void> {
  // All routes require authentication
  app.addHook('preHandler', requireAuth);

  // ─── GET /groups ───
  app.get(
    '/',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { page, limit } = paginationSchema.parse(request.query);
      const result = await listGroups(request.user.userId, page, limit);
      return reply.status(200).send(result);
    }
  );

  // ─── POST /groups ───
  app.post(
    '/',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const input = createGroupSchema.parse(request.body);
      const group = await createGroup(input, request.user.userId);
      return reply.status(201).send({ data: group });
    }
  );

  // ─── GET /groups/:id ───
  app.get(
    '/:id',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const group = await getGroupById(request.params.id);
      return reply.status(200).send({ data: group });
    }
  );

  // ─── PATCH /groups/:id ───
  app.patch(
    '/:id',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const input = updateGroupSchema.parse(request.body);
      const group = await updateGroup(request.params.id, input, request.user.userId);
      return reply.status(200).send({ data: group });
    }
  );

  // ─── DELETE /groups/:id ───
  app.delete(
    '/:id',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      await deleteGroup(request.params.id, request.user.userId);
      return reply.status(200).send({ data: { message: 'Group deleted.' } });
    }
  );

  // ═══ Members ═══

  // ─── GET /groups/:id/members ───
  app.get(
    '/:id/members',
    { preHandler: [requireGroupMember] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const members = await listMembers(request.params.id);
      return reply.status(200).send({ data: members });
    }
  );

  // ─── POST /groups/:id/members ───
  app.post(
    '/:id/members',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string } }>,
      reply: FastifyReply
    ) => {
      const input = addMemberSchema.parse(request.body);
      const member = await addMember(request.params.id, input, request.user.userId);
      return reply.status(201).send({ data: member });
    }
  );

  // ─── PATCH /groups/:id/members/:userId ───
  app.patch(
    '/:id/members/:userId',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string; userId: string } }>,
      reply: FastifyReply
    ) => {
      const input = updateMemberSchema.parse(request.body);
      const member = await updateMember(
        request.params.id,
        request.params.userId,
        input,
        request.user.userId
      );
      return reply.status(200).send({ data: member });
    }
  );

  // ─── DELETE /groups/:id/members/:userId ───
  app.delete(
    '/:id/members/:userId',
    { preHandler: [requireGroupMember, requireGroupNotArchived] },
    async (
      request: FastifyRequest<{ Params: { id: string; userId: string } }>,
      reply: FastifyReply
    ) => {
      const member = await removeMember(
        request.params.id,
        request.params.userId,
        request.user.userId
      );
      return reply.status(200).send({ data: member });
    }
  );
}
