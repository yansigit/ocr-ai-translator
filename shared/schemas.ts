import { z } from 'zod';

// ── AI Translation Schemas (shared between extension BYOK mode and backend) ──

export const TranslationSegmentSchema = z.object({
  original: z.string().describe('A sentence or phrase from the original text'),
  translated: z.string().describe('The translated version of the same sentence or phrase'),
});

export const TranslationResultSchema = z.object({
  originalText: z.string().describe('The complete original text extracted from the image'),
  translatedText: z.string().describe('The translated text in the target language'),
  sourceLanguage: z.string().describe('ISO 639-1 source language code'),
  targetLanguage: z.string().describe('ISO 639-1 target language code'),
  confidence: z.number().min(0).max(1).describe('OCR confidence between 0 and 1'),
  segments: z.array(TranslationSegmentSchema).describe('Segment-aligned original and translated text'),
});

export type TranslationResult = z.infer<typeof TranslationResultSchema>;
export type TranslationSegment = z.infer<typeof TranslationSegmentSchema>;

// ── API Request / Response Schemas ──

export const TranslateRequestSchema = z.object({
  image: z.string().min(1, 'Image data is required').max(70_000_000, 'Image data exceeds maximum size'),
  targetLanguage: z.string().min(1).default('en'),
  sourceLanguage: z.string().optional().default('auto'),
});

export type TranslateRequest = z.infer<typeof TranslateRequestSchema>;

export const TranslateResponseSchema = z.object({
  result: TranslationResultSchema,
  usage: z.object({
    daily: z.number(),
    monthly: z.number(),
    dailyLimit: z.number(),
    monthlyLimit: z.number(),
  }),
});

export type TranslateResponse = z.infer<typeof TranslateResponseSchema>;

// ── Auth Schemas ──

export const RegisterSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(1).max(100).optional(),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const RefreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export const VerifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification token is required'),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8),
});

// ── User Schemas ──

export const UpdateUserSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  targetLanguage: z.string().optional(),
  sourceLanguage: z.string().optional(),
});

export const CreateApiKeySchema = z.object({
  name: z.string().min(1).max(100).default('Default'),
});

// ── Billing Schemas ──

export const CreateCheckoutSchema = z.object({
  planId: z.string().min(1),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
});

export const CreatePortalSchema = z.object({
  flow: z.enum(['upgrade', 'cancel', 'payment_update']).optional(),
  planId: z.string().optional(),
}).refine(
  (d) => d.flow !== 'upgrade' || !!d.planId,
  { message: 'planId is required for upgrade flow' },
);

// ── Admin Schemas ──

export const AdminUpdateUserSchema = z.object({
  planId: z.string().optional(),
  role: z.enum(['user', 'admin']).optional(),
  isBanned: z.boolean().optional(),
  banReason: z.string().optional(),
});

export const BanUserSchema = z.object({
  reason: z.string().min(1, 'Ban reason is required'),
});

export const CreatePlanSchema = z.object({
  id: z.string().min(1).max(50),
  name: z.string().min(1).max(100),
  stripePriceId: z.string().optional(),
  priceCents: z.number().int().min(0).default(0),
  billingInterval: z.enum(['month', 'year']).default('month'),
  translationsPerDay: z.number().int().min(0).default(20),
  translationsPerMonth: z.number().int().min(0).default(500),
  maxImageSizeBytes: z.number().int().min(0).default(5242880),
  allowedModels: z.array(z.string()).optional(),
  historySync: z.boolean().default(false),
  priorityQueue: z.boolean().default(false),
  customProviders: z.boolean().default(false),
});

export const UpdatePlanSchema = CreatePlanSchema.partial().omit({ id: true });

export const CreateProviderSchema = z.object({
  id: z.string().min(1).max(50),
  name: z.string().min(1).max(100),
  baseUrl: z.string().url(),
  apiKey: z.string().min(1),
  models: z.array(z.string()).min(1),
  priority: z.number().int().default(0),
  costPer1kInput: z.number().min(0).default(0),
  costPer1kOutput: z.number().min(0).default(0),
});

export const UpdateProviderSchema = CreateProviderSchema.partial().omit({ id: true });

export const UpdateFeatureFlagSchema = z.object({
  value: z.string().min(1),
  description: z.string().optional(),
});

// ── Pagination Schema ──

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ── Error Response Schema ──

export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    retryAfter: z.number().optional(),
  }),
});

export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
