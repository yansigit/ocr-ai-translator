import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { providerConfigs, plans } from '../db/schema';
import type { ProviderInfo } from '../../../shared/types';

const providers = new Hono<AppEnv>();

// ── GET /v1/providers ──
// Returns available models/providers for the current user's plan.
providers.get('/', async (c) => {
  const db = c.get('db');
  const userPlanId = c.get('userPlanId');

  // Get plan to check allowed models
  const plan = await db.query.plans.findFirst({
    where: eq(plans.id, userPlanId),
  });

  const allowedModels: string[] | null = plan?.allowedModels
    ? JSON.parse(plan.allowedModels)
    : null;

  // Get active providers
  const activeProviders = await db.query.providerConfigs.findMany({
    where: eq(providerConfigs.isActive, true),
  });

  const result: ProviderInfo[] = activeProviders.map((p) => {
    const models: string[] = JSON.parse(p.models);
    // Filter models by plan if allowedModels is set
    const filteredModels = allowedModels
      ? models.filter((m) => allowedModels.includes(m))
      : models;

    return {
      id: p.id,
      name: p.name,
      models: filteredModels,
    };
  }).filter((p) => p.models.length > 0);

  return c.json(result);
});

export default providers;
