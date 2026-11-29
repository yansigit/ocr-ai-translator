import type { DrizzleD1Database } from 'drizzle-orm/d1';
import type * as schema from './db/schema';

export type AppEnv = {
  Bindings: {
    DB: D1Database;
    RATE_LIMITER: DurableObjectNamespace;
    SESSIONS: KVNamespace;
    CACHE: KVNamespace;
    JWT_SECRET: string;
    STRIPE_SECRET_KEY: string;
    STRIPE_WEBHOOK_SECRET: string;
    ENCRYPTION_KEY: string;
    MAILJET_API_KEY: string;
    MAILJET_SECRET_KEY: string;
    SENDER_EMAIL: string;
    ENVIRONMENT: string;
    CORS_ORIGINS: string;
    APP_URL: string;
    STAGING_TEST_SECRET?: string;
    CHROME_EXTENSION_ID?: string;
  };
  Variables: {
    db: DrizzleD1Database<typeof schema>;
    userId: string;
    userRole: 'user' | 'admin';
    userPlanId: string;
    apiKeyId: string | null;
    planMaxImageSizeBytes?: number;
    planHistorySync?: boolean;
    guestDeviceId?: string;
    guestUsageCount?: number;
  };
};
