/**
 * Global setup for staging integration tests.
 *
 * Ensures the OpenRouter provider is configured in the staging database
 * before any tests run. This is idempotent — skips if the provider already exists.
 */
import { apiJson, getAdminToken } from './helpers';

export async function setup() {
  const openrouterApiKey = process.env.OPENROUTER_API_KEY;
  if (!openrouterApiKey) {
    console.warn('[global-setup] OPENROUTER_API_KEY not set — skipping provider setup');
    return;
  }

  const adminToken = await getAdminToken();

  // Check if OpenRouter provider already exists
  const { data: providers } = await apiJson<Array<{ id: string }>>(
    'GET',
    '/admin/providers',
    { token: adminToken },
  );

  if (providers.some((p) => p.id === 'openrouter')) {
    console.log('[global-setup] OpenRouter provider already configured');
    return;
  }

  // Create the OpenRouter provider
  const { status } = await apiJson('POST', '/admin/providers', {
    token: adminToken,
    body: {
      id: 'openrouter',
      name: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: openrouterApiKey,
      models: ['google/gemini-2.0-flash-001', 'google/gemini-2.5-flash-preview-05-20'],
      priority: 100,
    },
  });

  if (status === 201 || status === 200) {
    console.log('[global-setup] OpenRouter provider created');
  } else {
    console.warn(`[global-setup] Failed to create OpenRouter provider (status ${status})`);
  }
}
