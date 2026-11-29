import type { Context } from 'hono';
import type { StatusCode } from 'hono/utils/http-status';
import type { AppEnv } from '../env';
import { AppError } from '../lib/errors';

export function errorHandler(err: unknown, c: Context<AppEnv>) {
  if (err instanceof AppError) {
    c.status(err.statusCode as StatusCode);
    return c.json(err.toJSON());
  }

  console.error('Unhandled error:', err);
  c.status(500);
  return c.json({
    error: {
      code: 'internal_error',
      message: c.env.ENVIRONMENT === 'production'
        ? 'An unexpected error occurred'
        : err instanceof Error ? err.message : 'Unknown error',
    },
  });
}
