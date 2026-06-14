import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { registerRateLimit } from './middleware/rate-limit.middleware.js';
import { registerErrorHandler } from './middleware/error-handler.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { groupsRoutes } from './modules/groups/groups.routes.js';
import { expensesRoutes } from './modules/expenses/expenses.routes.js';
import { balancesRoutes } from './modules/balances/balances.routes.js';
import { settlementsRoutes } from './modules/settlements/settlements.routes.js';
import { importRoutes } from './modules/import/import.routes.js';

async function buildApp() {
  const app = Fastify({
    logger: false, // We use our own Pino instance
    trustProxy: true,
  });

  // ─── Plugins ───
  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.register(cookie, {
    secret: env.JWT_ACCESS_SECRET,
    parseOptions: {},
  });

  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10 MB max CSV upload
      files: 1,
    },
  });

  await registerRateLimit(app);

  // ─── Error Handler ───
  registerErrorHandler(app);

  // ─── Health Check ───
  app.get('/health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  }));

  // ─── Routes ───
  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(groupsRoutes, { prefix: '/groups' });
  await app.register(expensesRoutes, { prefix: '/groups' });
  await app.register(balancesRoutes, { prefix: '/groups' });
  await app.register(settlementsRoutes, { prefix: '/groups' });
  await app.register(importRoutes, { prefix: '/groups' });

  return app;
}

async function start() {
  try {
    const app = await buildApp();

    await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    logger.info(
      { port: env.PORT, env: env.NODE_ENV },
      `🚀 Splitr API running on http://${env.HOST}:${env.PORT}`
    );

    // Graceful shutdown
    const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
    for (const signal of signals) {
      process.on(signal, async () => {
        logger.info({ signal }, 'Shutting down gracefully...');
        await app.close();
        process.exit(0);
      });
    }
  } catch (error) {
    logger.fatal({ err: error }, 'Failed to start server');
    process.exit(1);
  }
}

start();

export { buildApp };
