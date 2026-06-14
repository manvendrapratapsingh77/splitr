import type { FastifyInstance, FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { createModuleLogger } from '../config/logger.js';

const log = createModuleLogger('error-handler');

/**
 * Consistent error response shape for all routes.
 */
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/**
 * Convert ZodError into user-friendly validation errors.
 */
function formatZodError(error: ZodError): ErrorResponse {
  const details = error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
    code: issue.code,
  }));

  return {
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      details,
    },
  };
}

/**
 * Register the global error handler on the Fastify instance.
 */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler(
    (error: FastifyError | Error, request: FastifyRequest, reply: FastifyReply) => {
      // Zod validation errors → 400
      if (error instanceof ZodError) {
        return reply.status(400).send(formatZodError(error));
      }

      // Fastify validation errors (from schema validation) → 400
      if ('validation' in error && error.validation) {
        return reply.status(400).send({
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
            details: error.validation,
          },
        });
      }

      // Known status codes from manually thrown errors
      if ('statusCode' in error && typeof error.statusCode === 'number') {
        const statusCode = error.statusCode;

        // Don't log 4xx as errors (they're client mistakes)
        if (statusCode >= 400 && statusCode < 500) {
          log.warn(
            { statusCode, url: request.url, method: request.method, message: error.message },
            'Client error'
          );
        } else {
          log.error(
            { err: error, statusCode, url: request.url, method: request.method },
            'Server error'
          );
        }

        const errDetails = (error as any).details || ((error as any).sessionId ? { sessionId: (error as any).sessionId } : undefined);

        return reply.status(statusCode).send({
          error: {
            code: (error as FastifyError).code || 'ERROR',
            message: error.message,
            ...(errDetails ? { details: errDetails } : {}),
          },
        });
      }

      // Unexpected errors → 500
      log.error(
        { err: error, url: request.url, method: request.method },
        'Unhandled error'
      );

      return reply.status(500).send({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred. Please try again later.',
        },
      });
    }
  );

  // Handle 404s
  app.setNotFoundHandler((_request, reply) => {
    return reply.status(404).send({
      error: {
        code: 'NOT_FOUND',
        message: 'The requested resource was not found.',
      },
    });
  });
}
