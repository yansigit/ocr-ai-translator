# Staging E2E / Smoke Test Suite

Comprehensive integration tests that run against the **live staging environment** after deployment.

## What's tested

| Suite | Coverage |
|-------|----------|
| `health.test.ts` | Health endpoint, CORS headers, error format |
| `auth.test.ts` | Register, login, refresh, banned user flow |
| `user.test.ts` | Profile CRUD, usage stats |
| `translation.test.ts` | Image OCR + translation via LLM, structured output validation |
| `guest.test.ts` | Guest translation, device-ID flow, rate limits |
| `history.test.ts` | Translation history CRUD, pagination |
| `api-keys.test.ts` | Key create/list/revoke, auth via API key |
| `billing.test.ts` | Checkout session, portal URL, billing status |
| `providers.test.ts` | List providers (user), model filtering |
| `admin-users.test.ts` | Admin user management, ban/unban |
| `admin-plans.test.ts` | Plan CRUD |
| `admin-providers.test.ts` | Provider CRUD, provider health test |
| `admin-analytics.test.ts` | Dashboard stats, usage/revenue/model analytics |
| `admin-system.test.ts` | System health, feature flags |
| `rate-limit.test.ts` | Rate limiting headers, quota enforcement |
| `error-handling.test.ts` | Validation errors, auth errors, not-found |

## Running locally

```bash
cd backend
STAGING_BASE_URL=https://translator-api-staging.kimchigoose.com \
STAGING_ADMIN_EMAIL=admin@kimchigoose.com \
STAGING_ADMIN_PASSWORD=<password> \
pnpm test:staging
```

## Running in CI

Tests run automatically after staging deployment via the `staging-tests.yml` GitHub Actions workflow.

## Required secrets (GitHub Actions)

- `STAGING_ADMIN_EMAIL` — Admin email for staging
- `STAGING_ADMIN_PASSWORD` — Admin password for staging
- `STAGING_BASE_URL` — Staging API base URL
- `STRIPE_TEST_SECRET_KEY` — Stripe test-mode key (for billing tests)
