import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { generateObject } from 'ai';
import { eq, desc } from 'drizzle-orm';
import { TranslationResultSchema } from '../../../shared/schemas';
import type { TranslateRequest } from '../../../shared/schemas';
import type { z } from 'zod';
type TranslationResult = z.infer<typeof TranslationResultSchema>;
import { providerConfigs, plans } from '../db/schema';
import { decrypt } from '../lib/hash';
import { ProviderError } from '../lib/errors';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import type * as schema from '../db/schema';

interface ProxyConfig {
  db: DrizzleD1Database<typeof schema>;
  encryptionKey: string;
  userPlanId: string;
}

function buildSystemPrompt(targetLanguage: string, sourceLanguage: string): string {
  const sourceInstruction = sourceLanguage === 'auto'
    ? 'Auto-detect the source language.'
    : `Treat the source language as ${sourceLanguage}.`;

  return [
    'You are an OCR and translation engine.',
    'Extract every visible text fragment from the supplied image.',
    `Translate the extracted text into ${targetLanguage}.`,
    sourceInstruction,
    'Preserve paragraphs and line breaks where they carry meaning.',
    'Return sentence-level segments pairing original and translated text.',
    'If there is no readable text, return empty strings and confidence 0.',
  ].join(' ');
}

/**
 * Proxy an image translation request through a server-side AI provider.
 * Handles model routing, fallback chains, and provider selection.
 */
export async function proxyTranslation(
  request: TranslateRequest,
  config: ProxyConfig,
): Promise<{ result: TranslationResult; model: string; provider: string; inputTokens: number; outputTokens: number }> {
  const { db, encryptionKey, userPlanId } = config;

  // Fetch plan to check allowed models
  const plan = await db.query.plans.findFirst({
    where: eq(plans.id, userPlanId),
  });

  const allowedModels: string[] | null = plan?.allowedModels
    ? JSON.parse(plan.allowedModels)
    : null;

  // Get active providers ordered by priority
  const providers = await db.query.providerConfigs.findMany({
    where: eq(providerConfigs.isActive, true),
    orderBy: [desc(providerConfigs.priority)],
  });

  if (providers.length === 0) {
    throw new ProviderError('No AI providers configured');
  }

  const providerCandidates = providers
    .map((providerConfig) => {
      const configuredModels: string[] = JSON.parse(providerConfig.models);
      const models = allowedModels
        ? configuredModels.filter((model) => allowedModels.includes(model))
        : configuredModels;

      return {
        providerConfig,
        models,
      };
    })
    .filter((candidate) => candidate.models.length > 0);

  if (providerCandidates.length === 0) {
    throw new ProviderError('No AI providers available for this plan');
  }

  // Try providers in priority order (fallback chain)
  let lastError: Error | null = null;

  for (const { providerConfig, models } of providerCandidates) {
    try {
      const apiKey = await decrypt(providerConfig.apiKeyEncrypted, encryptionKey);
      const model = models[0];

      const provider = createOpenAICompatible({
        name: providerConfig.name,
        apiKey,
        baseURL: providerConfig.baseUrl,
      });

      const { object, usage } = await generateObject({
        model: provider(model),
        schema: TranslationResultSchema,
        system: buildSystemPrompt(request.targetLanguage, request.sourceLanguage || 'auto'),
        maxTokens: 4096,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Extract and translate all text in this image to ${request.targetLanguage}.`,
              },
              {
                type: 'image',
                image: request.image,
              },
            ],
          },
        ],
      });

      return {
        result: object,
        model,
        provider: providerConfig.name,
        inputTokens: usage?.promptTokens ?? 0,
        outputTokens: usage?.completionTokens ?? 0,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.error(`Provider ${providerConfig.name} failed:`, lastError.message);
      continue; // Try next provider
    }
  }

  throw new ProviderError(
    `All providers failed. Last error: ${lastError?.message || 'Unknown error'}`,
  );
}
