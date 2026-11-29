import { Hono } from 'hono';
import { eq, desc, sql, and } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { translationHistory } from '../db/schema';
import { NotFoundError } from '../lib/errors';
import { PaginationSchema } from '../../../shared/schemas';
import type { HistoryItem } from '../../../shared/types';

const history = new Hono<AppEnv>();

// ── GET /v1/history ──
history.get('/', async (c) => {
  const db = c.get('db');
  const userId = c.get('userId');

  const query = PaginationSchema.safeParse({
    page: c.req.query('page'),
    limit: c.req.query('limit'),
  });
  const { page, limit } = query.success ? query.data : { page: 1, limit: 20 };
  const offset = (page - 1) * limit;

  const items = await db.query.translationHistory.findMany({
    where: eq(translationHistory.userId, userId),
    orderBy: [desc(translationHistory.createdAt)],
    limit,
    offset,
  });

  const total = await db.select({ count: sql<number>`count(*)` })
    .from(translationHistory)
    .where(eq(translationHistory.userId, userId));

  const result: HistoryItem[] = items.map((item) => ({
    id: item.id,
    originalText: item.originalText,
    translatedText: item.translatedText,
    sourceLanguage: item.sourceLanguage,
    targetLanguage: item.targetLanguage,
    confidence: item.confidence,
    segments: item.segments ? JSON.parse(item.segments) : null,
    model: item.model,
    provider: item.provider,
    createdAt: item.createdAt,
  }));

  return c.json({
    items: result,
    pagination: {
      page,
      limit,
      total: total[0]?.count ?? 0,
      totalPages: Math.ceil((total[0]?.count ?? 0) / limit),
    },
  });
});

// ── GET /v1/history/:id ──
history.get('/:id', async (c) => {
  const db = c.get('db');
  const userId = c.get('userId');
  const id = c.req.param('id');

  const item = await db.query.translationHistory.findFirst({
    where: and(eq(translationHistory.id, id), eq(translationHistory.userId, userId)),
  });

  if (!item) {
    throw new NotFoundError('History item');
  }

  return c.json({
    id: item.id,
    originalText: item.originalText,
    translatedText: item.translatedText,
    sourceLanguage: item.sourceLanguage,
    targetLanguage: item.targetLanguage,
    confidence: item.confidence,
    segments: item.segments ? JSON.parse(item.segments) : null,
    model: item.model,
    provider: item.provider,
    createdAt: item.createdAt,
  } satisfies HistoryItem);
});

// ── DELETE /v1/history/:id ──
history.delete('/:id', async (c) => {
  const db = c.get('db');
  const userId = c.get('userId');
  const id = c.req.param('id');

  const item = await db.query.translationHistory.findFirst({
    where: and(eq(translationHistory.id, id), eq(translationHistory.userId, userId)),
  });

  if (!item) {
    throw new NotFoundError('History item');
  }

  await db.delete(translationHistory).where(eq(translationHistory.id, id));

  return c.json({ success: true });
});

export default history;
