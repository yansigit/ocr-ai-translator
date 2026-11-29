import { sqliteTable, text, integer, real, index, primaryKey } from 'drizzle-orm/sqlite-core';

// ── Users ──

export const users = sqliteTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name'),
  role: text('role', { enum: ['user', 'admin'] }).notNull().default('user'),
  planId: text('plan_id').references(() => plans.id),
  stripeCustomerId: text('stripe_customer_id').unique(),
  stripeSubscriptionId: text('stripe_subscription_id'),
  subscriptionStatus: text('subscription_status', {
    enum: ['none', 'active', 'past_due', 'canceled', 'trialing'],
  }).notNull().default('none'),
  subscriptionEndsAt: integer('subscription_ends_at'),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  emailVerificationToken: text('email_verification_token'),
  emailVerificationExpires: integer('email_verification_expires'),
  isBanned: integer('is_banned', { mode: 'boolean' }).notNull().default(false),
  banReason: text('ban_reason'),
  createdAt: integer('created_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
  updatedAt: integer('updated_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
}, (table) => [
  index('idx_users_email').on(table.email),
  index('idx_users_stripe_customer').on(table.stripeCustomerId),
]);

// ── API Keys ──

export const apiKeys = sqliteTable('api_keys', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  keyHash: text('key_hash').notNull().unique(),
  keyPrefix: text('key_prefix').notNull(),
  name: text('name').notNull().default('Default'),
  lastUsedAt: integer('last_used_at'),
  isRevoked: integer('is_revoked', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
}, (table) => [
  index('idx_api_keys_hash').on(table.keyHash),
  index('idx_api_keys_user').on(table.userId),
]);

// ── Plans ──

export const plans = sqliteTable('plans', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  stripePriceId: text('stripe_price_id'),
  priceCents: integer('price_cents').notNull().default(0),
  billingInterval: text('billing_interval', { enum: ['month', 'year'] }).default('month'),
  translationsPerDay: integer('translations_per_day').notNull().default(20),
  translationsPerMonth: integer('translations_per_month').notNull().default(500),
  maxImageSizeBytes: integer('max_image_size_bytes').notNull().default(5242880),
  allowedModels: text('allowed_models'), // JSON array or null for all
  historySync: integer('history_sync', { mode: 'boolean' }).notNull().default(false),
  priorityQueue: integer('priority_queue', { mode: 'boolean' }).notNull().default(false),
  customProviders: integer('custom_providers', { mode: 'boolean' }).notNull().default(false),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
});

// ── Usage Logs ──

export const usageLogs = sqliteTable('usage_logs', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').notNull().references(() => users.id),
  apiKeyId: text('api_key_id').references(() => apiKeys.id),
  model: text('model').notNull(),
  provider: text('provider').notNull(),
  inputTokens: integer('input_tokens').default(0),
  outputTokens: integer('output_tokens').default(0),
  latencyMs: integer('latency_ms'),
  status: text('status', { enum: ['success', 'error', 'rate_limited'] }).notNull(),
  errorMessage: text('error_message'),
  sourceLanguage: text('source_language'),
  targetLanguage: text('target_language'),
  imageSizeBytes: integer('image_size_bytes'),
  createdAt: integer('created_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
}, (table) => [
  index('idx_usage_user_date').on(table.userId, table.createdAt),
  index('idx_usage_date').on(table.createdAt),
  index('idx_usage_status').on(table.status),
]);

// ── Usage Counters (fast lookups) ──

export const usageCounters = sqliteTable('usage_counters', {
  userId: text('user_id').notNull().references(() => users.id),
  period: text('period').notNull(), // 'daily:2026-03-31' or 'monthly:2026-03'
  count: integer('count').notNull().default(0),
}, (table) => [
  primaryKey({ columns: [table.userId, table.period] }),
]);

// ── Translation History (cloud sync) ──

export const translationHistory = sqliteTable('translation_history', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  originalText: text('original_text'),
  translatedText: text('translated_text'),
  sourceLanguage: text('source_language'),
  targetLanguage: text('target_language'),
  confidence: real('confidence'),
  segments: text('segments'), // JSON
  model: text('model'),
  provider: text('provider'),
  createdAt: integer('created_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
}, (table) => [
  index('idx_history_user').on(table.userId, table.createdAt),
]);

// ── Rate Limit Counters ──

export const rateLimitCounters = sqliteTable('rate_limit_counters', {
  key: text('key').notNull(),
  window: integer('window').notNull(),
  count: integer('count').notNull().default(0),
  expiresAt: integer('expires_at').notNull(),
}, (table) => [
  primaryKey({ columns: [table.key, table.window] }),
  index('idx_rl_expires').on(table.expiresAt),
]);

// ── Feature Flags ──

export const featureFlags = sqliteTable('feature_flags', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  description: text('description'),
  updatedAt: integer('updated_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
});

// ── Provider Configs (admin-managed) ──

export const providerConfigs = sqliteTable('provider_configs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  baseUrl: text('base_url').notNull(),
  apiKeyEncrypted: text('api_key_encrypted').notNull(),
  models: text('models').notNull(), // JSON array
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  priority: integer('priority').notNull().default(0),
  costPer1kInput: real('cost_per_1k_input').default(0),
  costPer1kOutput: real('cost_per_1k_output').default(0),
  createdAt: integer('created_at').notNull().$defaultFn(() => Math.floor(Date.now() / 1000)),
});

// ── Type Exports ──

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type ApiKey = typeof apiKeys.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type UsageLog = typeof usageLogs.$inferSelect;
export type UsageCounter = typeof usageCounters.$inferSelect;
export type TranslationHistoryRow = typeof translationHistory.$inferSelect;
export type RateLimitCounter = typeof rateLimitCounters.$inferSelect;
export type FeatureFlag = typeof featureFlags.$inferSelect;
export type ProviderConfig = typeof providerConfigs.$inferSelect;
