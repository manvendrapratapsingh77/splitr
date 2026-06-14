import type { FastifyInstance } from 'fastify';
import { env } from '../config/env.js';

/**
 * Register rate limiting on the Fastify instance.
 * Uses @fastify/rate-limit with per-IP tracking.
 */
export async function registerRateLimit(app: FastifyInstance): Promise<void> {
  const rateLimit = await import('@fastify/rate-limit');

  await app.register(rateLimit.default, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW_MS,
    errorResponseBuilder: (_request, context) => ({
      error: {
        code: 'RATE_LIMITED',
        message: `Too many requests. Please try again in ${Math.ceil(context.ttl / 1000)} seconds.`,
        details: {
          limit: context.max,
          remaining: 0,
          retryAfter: Math.ceil(context.ttl / 1000),
        },
      },
    }),
  });
}

/**
 * Rate limit config for auth routes (more restrictive).
 */
export const authRateLimitConfig = {
  max: 10,
  timeWindow: 60_000, // 1 minute
};

export const registerRateLimitConfig = {
  max: 3,
  timeWindow: 60_000, // 1 minute
};
