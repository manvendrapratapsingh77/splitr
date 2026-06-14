import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { registerSchema, loginSchema } from './auth.schema.js';
import {
  register,
  login,
  refresh,
  getAccessCookieOptions,
  getRefreshCookieOptions,
  getClearCookieOptions,
} from './auth.service.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { authRateLimitConfig, registerRateLimitConfig } from '../../middleware/rate-limit.middleware.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  // ─── POST /auth/register ───
  app.post(
    '/register',
    { config: { rateLimit: registerRateLimitConfig } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const input = registerSchema.parse(request.body);
      const { user, tokens } = await register(input);

      reply
        .setCookie('access_token', tokens.accessToken, getAccessCookieOptions())
        .setCookie('refresh_token', tokens.refreshToken, getRefreshCookieOptions())
        .status(201)
        .send({
          data: {
            userId: user.userId,
            email: user.email,
            displayName: user.displayName,
          },
        });
    }
  );

  // ─── POST /auth/login ───
  app.post(
    '/login',
    { config: { rateLimit: authRateLimitConfig } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const input = loginSchema.parse(request.body);
      const { user, tokens } = await login(input);

      reply
        .setCookie('access_token', tokens.accessToken, getAccessCookieOptions())
        .setCookie('refresh_token', tokens.refreshToken, getRefreshCookieOptions())
        .status(200)
        .send({
          data: {
            userId: user.userId,
            email: user.email,
            displayName: user.displayName,
          },
        });
    }
  );

  // ─── POST /auth/refresh ───
  app.post(
    '/refresh',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const refreshToken = request.cookies['refresh_token'];

      if (!refreshToken) {
        return reply.status(401).send({
          error: {
            code: 'NO_REFRESH_TOKEN',
            message: 'Refresh token is required.',
          },
        });
      }

      const { user, tokens } = await refresh(refreshToken);

      reply
        .setCookie('access_token', tokens.accessToken, getAccessCookieOptions())
        .setCookie('refresh_token', tokens.refreshToken, getRefreshCookieOptions())
        .status(200)
        .send({
          data: {
            userId: user.userId,
            email: user.email,
            displayName: user.displayName,
          },
        });
    }
  );

  // ─── POST /auth/logout ───
  app.post(
    '/logout',
    async (_request: FastifyRequest, reply: FastifyReply) => {
      reply
        .setCookie('access_token', '', getClearCookieOptions())
        .setCookie('refresh_token', '', { ...getClearCookieOptions(), path: '/auth/refresh' })
        .status(200)
        .send({
          data: { message: 'Logged out successfully.' },
        });
    }
  );

  // ─── GET /auth/me ───
  app.get(
    '/me',
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      return reply.status(200).send({
        data: {
          userId: request.user.userId,
          email: request.user.email,
          displayName: request.user.displayName,
        },
      });
    }
  );
}
