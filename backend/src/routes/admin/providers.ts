import { Hono } from 'hono';
import { eq, desc } from 'drizzle-orm';
import type { AppEnv } from '../../env';
import { providerConfigs } from '../../db/schema';
import { encrypt, decrypt } from '../../lib/hash';
import { CreateProviderSchema, UpdateProviderSchema } from '../../../../shared/schemas';
import { NotFoundError, ValidationError, ConflictError } from '../../lib/errors';

const adminProviders = new Hono<AppEnv>();

// ── GET /admin/providers ──
adminProviders.get('/', async (c) => {
  const db = c.get('db');

  const providers = await db.query.providerConfigs.findMany({
    orderBy: [desc(providerConfigs.priority)],
  });

  return c.json(
    providers.map((p) => ({
      id: p.id,
      name: p.name,
      baseUrl: p.baseUrl,
      models: JSON.parse(p.models),
      isActive: p.isActive,
      priority: p.priority,
      costPer1kInput: p.costPer1kInput,
      costPer1kOutput: p.costPer1kOutput,
      createdAt: p.createdAt,
      // Never expose API key
    })),
  );
});

// ── POST /admin/providers ──
adminProviders.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = CreateProviderSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const db = c.get('db');
  const encryptionKey = c.env.ENCRYPTION_KEY;

  const existing = await db.query.providerConfigs.findFirst({
    where: eq(providerConfigs.id, parsed.data.id),
  });
  if (existing) {
    throw new ConflictError('A provider with this ID already exists');
  }

  const encrypted = await encrypt(parsed.data.apiKey, encryptionKey);

  await db.insert(providerConfigs).values({
    id: parsed.data.id,
    name: parsed.data.name,
    baseUrl: parsed.data.baseUrl,
    apiKeyEncrypted: encrypted,
    models: JSON.stringify(parsed.data.models),
    priority: parsed.data.priority,
    costPer1kInput: parsed.data.costPer1kInput,
    costPer1kOutput: parsed.data.costPer1kOutput,
  });

  return c.json({ success: true }, 201);
});

// ── PATCH /admin/providers/:id ──
adminProviders.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const parsed = UpdateProviderSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const db = c.get('db');
  const existing = await db.query.providerConfigs.findFirst({
    where: eq(providerConfigs.id, id),
  });
  if (!existing) throw new NotFoundError('Provider');

  const updateData: Record<string, unknown> = {};

  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.baseUrl !== undefined) updateData.baseUrl = parsed.data.baseUrl;
  if (parsed.data.models !== undefined) updateData.models = JSON.stringify(parsed.data.models);
  if (parsed.data.priority !== undefined) updateData.priority = parsed.data.priority;
  if (parsed.data.costPer1kInput !== undefined) updateData.costPer1kInput = parsed.data.costPer1kInput;
  if (parsed.data.costPer1kOutput !== undefined) updateData.costPer1kOutput = parsed.data.costPer1kOutput;

  if (parsed.data.apiKey !== undefined) {
    updateData.apiKeyEncrypted = await encrypt(parsed.data.apiKey, c.env.ENCRYPTION_KEY);
  }

  if (Object.keys(updateData).length > 0) {
    await db.update(providerConfigs).set(updateData).where(eq(providerConfigs.id, id));
  }

  return c.json({ success: true });
});

// ── DELETE /admin/providers/:id ──
adminProviders.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const db = c.get('db');

  const existing = await db.query.providerConfigs.findFirst({
    where: eq(providerConfigs.id, id),
  });
  if (!existing) throw new NotFoundError('Provider');

  await db.delete(providerConfigs).where(eq(providerConfigs.id, id));

  return c.json({ success: true });
});

// ── POST /admin/providers/:id/test ──
adminProviders.post('/:id/test', async (c) => {
  const id = c.req.param('id');
  const db = c.get('db');

  const provider = await db.query.providerConfigs.findFirst({
    where: eq(providerConfigs.id, id),
  });
  if (!provider) throw new NotFoundError('Provider');

  try {
    const apiKey = await decrypt(provider.apiKeyEncrypted, c.env.ENCRYPTION_KEY);
    const { createOpenAICompatible } = await import('@ai-sdk/openai-compatible');
    const { generateText } = await import('ai');

    const models: string[] = JSON.parse(provider.models);
    const client = createOpenAICompatible({
      name: provider.name,
      apiKey,
      baseURL: provider.baseUrl,
    });

    await generateText({
      model: client(models[0]),
      prompt: 'Reply with ok',
      maxTokens: 5,
    });

    return c.json({ success: true, model: models[0] });
  } catch (err) {
    return c.json({
      success: false,
      error: err instanceof Error ? err.message : 'Connection failed',
    });
  }
});

export default adminProviders;
