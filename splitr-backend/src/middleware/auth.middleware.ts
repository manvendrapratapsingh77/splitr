import type { FastifyRequest, FastifyReply } from 'fastify';
import * as jose from 'jose';
import { env } from '../config/env.js';
import { createModuleLogger } from '../config/logger.js';

const log = createModuleLogger('auth-middleware');

export interface AuthenticatedUser {
  userId: string;
  email: string;
  displayName: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user: AuthenticatedUser;
  }
}

/**
 * Fastify preHandler hook that verifies the JWT access token from httpOnly cookie.
 * Attaches the decoded user to request.user.
 */
export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const token = request.cookies['access_token'];

    if (!token) {
      log.warn({ ip: request.ip }, 'Missing access token cookie');
      return reply.status(401).send({
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Access token is required. Please log in.',
        },
      });
    }

    const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
    const { payload } = await jose.jwtVerify(token, secret, {
      algorithms: ['HS256'],
    });

    if (!payload.sub || !payload['email']) {
      log.warn('Token payload missing required claims');
      return reply.status(401).send({
        error: {
          code: 'INVALID_TOKEN',
          message: 'Token is invalid or malformed.',
        },
      });
    }

    request.user = {
      userId: payload.sub,
      email: payload['email'] as string,
      displayName: (payload['displayName'] as string) || '',
    };
  } catch (error) {
    if (error instanceof jose.errors.JWTExpired) {
      return reply.status(401).send({
        error: {
          code: 'TOKEN_EXPIRED',
          message: 'Access token has expired. Please refresh.',
        },
      });
    }

    if (error instanceof jose.errors.JWTClaimValidationFailed) {
      return reply.status(401).send({
        error: {
          code: 'INVALID_TOKEN',
          message: 'Token validation failed.',
        },
      });
    }

    log.error({ err: error }, 'Unexpected auth error');
    return reply.status(401).send({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Authentication failed.',
      },
    });
  }
}

/**
 * Fastify preHandler hook that checks if user is a member of the group.
 * Must be used AFTER requireAuth.
 */
export async function requireGroupMember(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
): Promise<void> {
  const { id: groupId } = request.params;
  const { userId } = request.user;

  // Import db here to avoid circular dependency
  const { db } = await import('../config/database.js');

  const membership = await db
    .selectFrom('group_memberships')
    .select('id')
    .where('group_id', '=', groupId)
    .where('user_id', '=', userId)
    .where((eb) =>
      eb.or([eb('left_at', 'is', null), eb('left_at', '>=', new Date().toISOString().split('T')[0] as string)])
    )
    .executeTakeFirst();

  if (!membership) {
    log.warn({ userId, groupId }, 'User not a member of group');
    return reply.status(403).send({
      error: {
        code: 'NOT_GROUP_MEMBER',
        message: 'You are not an active member of this group.',
      },
    });
  }
}

/**
 * Check if the group is archived. Returns 403 if archived.
 * Must be used AFTER requireAuth and requireGroupMember.
 */
export async function requireGroupNotArchived(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
): Promise<void> {
  const { id: groupId } = request.params;
  const { db } = await import('../config/database.js');

  const group = await db
    .selectFrom('groups')
    .select('archived_at')
    .where('id', '=', groupId)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (!group) {
    return reply.status(404).send({
      error: {
        code: 'GROUP_NOT_FOUND',
        message: 'Group not found.',
      },
    });
  }

  if (group.archived_at) {
    return reply.status(403).send({
      error: {
        code: 'GROUP_ARCHIVED',
        message: 'This group is archived. No modifications are allowed.',
      },
    });
  }
}
