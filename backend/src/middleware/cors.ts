import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';

export const corsMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const allowedOrigins = c.env.CORS_ORIGINS.split(',').map((o) => o.trim());
  const origin = c.req.header('Origin') || '';

  // In production, restrict to the specific published extension ID.
  // In staging/dev (where CHROME_EXTENSION_ID is unset), allow any extension origin.
  const chromeExtId = c.env.CHROME_EXTENSION_ID;
  const isAllowed =
    allowedOrigins.includes(origin) ||
    (chromeExtId
      ? origin === `chrome-extension://${chromeExtId}`
      : origin.startsWith('chrome-extension://'));

  if (c.req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': isAllowed ? origin : '',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Api-Key, X-Device-Id',
        'Access-Control-Expose-Headers': 'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-Usage-Daily, X-Usage-Monthly, X-Guest-Daily-Limit',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  await next();

  if (isAllowed) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Expose-Headers', 'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-Usage-Daily, X-Usage-Monthly, X-Guest-Daily-Limit');
  }
});
