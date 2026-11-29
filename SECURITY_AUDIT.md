# Security Audit Report

**Project:** Kimchigoose AI Translator (Chrome Extension + Cloudflare Workers Backend)  
**Date:** 2026-04-03  
**Scope:** Full-stack audit — codebase, deployed Workers (production + staging), Stripe integration, extension security  

---

## Executive Summary

**Overall Risk Level: LOW-MEDIUM** — The application has a solid security foundation with proper authentication, encryption, and input validation. No critical vulnerabilities that would allow immediate exploitation were found. Several medium-severity issues should be addressed to harden the application against sophisticated attacks.

### Findings Overview

| Severity | Count | Status |
|----------|-------|--------|
| Critical | 0 | — |
| High | 3 | Action required |
| Medium | 6 | Should fix |
| Low | 8 | Best-practice improvements |
| Passed | 15+ | Secure |

---

## Deployed Infrastructure Status

### Cloudflare Workers Secrets (Verified)

| Secret | Production | Staging |
|--------|-----------|---------|
| `JWT_SECRET` | ✅ Set | ✅ Set |
| `STRIPE_SECRET_KEY` | ✅ Set | ✅ Set |
| `STRIPE_WEBHOOK_SECRET` | ✅ Set | ✅ Set |
| `ENCRYPTION_KEY` | ✅ Set | ✅ Set |

### Secret Leak Scan

| Check | Result |
|-------|--------|
| `.dev.vars` in git history | ✅ Never committed |
| `opencode.json` in git history | ✅ Never committed |
| `.vscode/mcp.json` in git history | ✅ Never committed |
| `.gitignore` coverage | ✅ All secret files excluded |
| Hardcoded secrets in source code | ✅ None found |
| Stripe live keys in code | ✅ None (only test price IDs in seed.sql) |

---

## HIGH Severity Issues

### H1: CORS Allows Any Chrome Extension Origin

**File:** `backend/src/middleware/cors.ts`  
**OWASP:** A01:2021 – Broken Access Control

```typescript
origin.startsWith('chrome-extension://');  // Allows ANY extension
```

**Risk:** Any malicious Chrome extension installed on a user's browser can make authenticated requests to the API if it obtains the user's token. While auth is still required, this broadens the attack surface significantly.

**Recommendation:** Whitelist the specific extension ID:
```typescript
const EXTENSION_ID = 'your-published-extension-id';
origin === `chrome-extension://${EXTENSION_ID}`;
```

---

### H2: No Rate Limiting on Authentication Endpoints

**File:** `backend/src/index.ts` (line ~35)  
**OWASP:** A07:2021 – Identification and Authentication Failures

```typescript
app.route('/auth', authRoutes);  // No rate limit middleware
```

**Risk:** `/auth/login` and `/auth/register` are unprotected from brute-force attacks. An attacker can attempt unlimited password guesses or mass account creation.

**Recommendation:** Apply dedicated rate limiting to auth routes:
- Login: 5 attempts per IP per 15 minutes
- Register: 3 accounts per IP per hour
- Refresh: 10 per user per hour

---

### H3: Missing Image Size Enforcement in Translation Endpoint

**File:** `backend/src/routes/translate.ts`  
**OWASP:** A04:2021 – Insecure Design

The endpoint calculates `imageSizeBytes` from the base64 payload but does not reject oversized images against the user's plan `maxImageSizeBytes` limit.

**Risk:** Users can submit images exceeding their plan limits, consuming disproportionate AI API resources and costs.

**Recommendation:** Add server-side validation before calling the AI proxy:
```typescript
if (imageSizeBytes > plan.maxImageSizeBytes) {
  throw new ValidationError(`Image exceeds ${plan.maxImageSizeBytes} byte limit`);
}
```

---

## MEDIUM Severity Issues

### M1: Guest Rate Limit Fallback to "unknown" IP Bucket

**File:** `backend/src/middleware/guest-rate-limit.ts`  
**OWASP:** A07:2021 – Identification and Authentication Failures

```typescript
const ip = c.req.header('CF-Connecting-IP') || 
           c.req.header('X-Forwarded-For') || 
           'unknown';
```

**Risk:** If IP detection fails, all unidentified requests share a single rate-limit bucket, effectively disabling per-IP rate limiting.

**Recommendation:** Reject requests with unknown IP:
```typescript
const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For');
if (!ip) return c.json({ error: { message: 'Unable to verify client' } }, 403);
```

---

### M2: KV Rate-Limit Race Condition (TOCTOU)

**File:** `backend/src/middleware/rate-limit.ts`  
**OWASP:** A04:2021 – Insecure Design

```typescript
kv.get(key).then(val => {
  const count = val ? parseInt(val, 10) + 1 : 1;
  return kv.put(key, String(count), { expirationTtl: ttl });
});
```

**Risk:** Non-atomic read-then-write allows burst requests to bypass rate limits under high concurrency.

**Mitigation:** Cloudflare KV does not support atomic increments. This is a known limitation. The impact is bounded by concurrent request count. Accept this trade-off or migrate to Durable Objects for strict enforcement.

---

### M3: Stripe Webhook Missing Idempotency Check

**File:** `backend/src/routes/stripe-webhook.ts`  
**OWASP:** A04:2021 – Insecure Design

Webhook signature is correctly verified via `stripe.webhooks.constructEventAsync()`. However, if the same webhook event is delivered multiple times (Stripe retries), duplicate processing can occur.

**Risk:** Duplicate subscription updates or plan changes on webhook retry.

**Recommendation:** Store processed `event.id` in KV with a 24-hour TTL:
```typescript
const processed = await c.env.CACHE.get(`webhook:${event.id}`);
if (processed) return c.json({ received: true });
await c.env.CACHE.put(`webhook:${event.id}`, '1', { expirationTtl: 86400 });
```

---

### M4: No Refresh Token Revocation on Logout/Ban

**File:** `backend/src/lib/jwt.ts`  
**OWASP:** A07:2021 – Identification and Authentication Failures

Refresh tokens are single-use (good), but when a user is banned:
- Existing access tokens remain valid for up to 15 minutes
- The `jti` field exists on refresh tokens but is not checked against a blocklist

**Recommendation:** On user ban, store a blocklist entry in SESSIONS KV:
```typescript
await kv.put(`banned:${userId}`, '1', { expirationTtl: 900 });
// Check in auth middleware before proceeding
```

---

### M5: Admin Role Assignment Without Audit Logging

**File:** `backend/src/routes/admin/users.ts`  
**OWASP:** A09:2021 – Security Logging and Monitoring Failures

The `PATCH /admin/users/:id` endpoint allows setting `role: 'admin'` without generating an audit log entry.

**Risk:** Unauthorized privilege escalation is difficult to detect and trace.

**Recommendation:** Log admin role changes to a dedicated audit table:
```typescript
await db.insert(auditLog).values({
  action: 'role_change', actorId: adminId, targetId: userId,
  details: JSON.stringify({ from: oldRole, to: newRole }),
});
```

---

### M6: No Content Security Policy in Extension Manifest

**File:** `wxt.config.ts`  
**OWASP:** A05:2021 – Security Misconfiguration

No explicit CSP is defined for the extension. The default MV3 CSP is restrictive, but defining it explicitly prevents accidental regressions.

**Recommendation:** Add to manifest configuration:
```typescript
content_security_policy: {
  extension_pages: "script-src 'self'; style-src 'self' 'unsafe-inline'",
}
```

---

## LOW Severity Issues

### L1: `generateApiKey()` Returns Empty Hash Field

**File:** `backend/src/lib/hash.ts`

```typescript
return { raw, hash: '', prefix }; // hash is empty string
```

The caller must separately call `hashApiKey(raw)`. While functional, this is an error-prone API contract.

---

### L2: Guest Device ID is Client-Controlled

**File:** `backend/src/middleware/guest-rate-limit.ts`

UUID format is validated, but device IDs are freely chosen by the client. An attacker can rotate device IDs to bypass per-device rate limits. The IP-based backstop (15/day) mitigates this.

---

### L3: Admin Analytics Unbounded Query Range

**File:** `backend/src/routes/admin/analytics.ts`

The `days` query parameter has no upper bound. A large value could trigger expensive database scans.

**Recommendation:** `const days = Math.min(parseInt(raw, 10) || 30, 365);`

---

### L4: Plan Soft-Delete Orphans Active Users

**File:** `backend/src/routes/admin/plans.ts`

When an admin deactivates a plan, existing users on that plan retain an invalid `planId`.

**Recommendation:** Migrate affected users to the `free` plan on deactivation.

---

### L5: No Encryption Key Rotation Strategy

**File:** `backend/src/lib/hash.ts`

`ENCRYPTION_KEY` is singular. Rotating it breaks all existing encrypted provider API keys. No key version field exists on encrypted data.

---

### L6: `innerHTML` Usage in InlineResultOverlay

**File:** `src/entrypoints/content/InlineResultOverlay.ts`

Uses `innerHTML` with `escapeHtml()` to render language labels. While `escapeHtml()` is implemented correctly, using `textContent` would eliminate the risk class entirely.

---

### L7: Missing Stripe Price ID Validation on Plan Update

**File:** `backend/src/routes/admin/plans.ts`

Setting a `stripePriceId` on a plan does not validate the ID against Stripe, potentially causing checkout failures.

---

### L8: Admin Dashboard Stores Tokens in `localStorage`

**File:** `backend/admin-dashboard/src/`

Admin tokens in `localStorage` survive browser session closure. Acceptable for admin tools, but `sessionStorage` would be more appropriate for admin panels.

---

## Passed Security Checks ✅

| Area | Detail |
|------|--------|
| **Password Hashing** | PBKDF2-SHA256, 100,000 iterations, 16-byte random salt, timing-safe comparison |
| **API Key Hashing** | SHA-256 one-way hash stored; raw key shown once at creation only |
| **Provider Key Encryption** | AES-GCM 256-bit, random 12-byte IV per encryption, key validated as 64-char hex |
| **SQL Injection** | 100% Drizzle ORM parameterized queries. Zero raw SQL with user input |
| **IDOR Prevention** | All user-scoped queries filter by `userId` from auth context. Verified: history, keys, billing |
| **Mass Assignment** | `UpdateUserSchema` restricts to `name`, `targetLanguage`, `sourceLanguage` only. No `role`/`planId` |
| **Stripe Webhook Signature** | `stripe.webhooks.constructEventAsync()` validates HMAC-SHA256 before processing |
| **JWT Implementation** | HS256 with proper `exp`, `sub`, `iss` claims. Access: 15min, Refresh: 7d single-use |
| **Refresh Token Rotation** | Single-use enforcement via SESSIONS KV; consumed tokens cannot be reused |
| **Error Information Leakage** | Production errors return generic messages; stack traces suppressed |
| **CORS Configuration** | Explicitly scoped to known origins + chrome-extension (see H1 for improvement) |
| **Admin Access Control** | Two-layer middleware: `authMiddleware` → `adminMiddleware` (role check) |
| **Extension Token Storage** | Uses `chrome.storage.local` (not page-accessible `localStorage`) |
| **Shadow DOM Isolation** | Content script overlays isolated via Shadow DOM; no style/DOM leakage |
| **No Hardcoded Secrets** | All secrets in Wrangler secrets (production) or `.dev.vars` (local, gitignored) |
| **Git History Clean** | No secrets ever committed to version control |

---

## Local Development Files (Not a Vulnerability)

The following files contain secrets but are correctly **gitignored** and were **never committed**:

| File | Contains | Git Status |
|------|----------|------------|
| `backend/.dev.vars` | `JWT_SECRET`, `STRIPE_SECRET_KEY`, `ENCRYPTION_KEY`, `OPENROUTER_API_KEY` | ✅ Gitignored |
| `.vscode/mcp.json` | Brave API key, Tavily API key, GitHub PAT (for development tools) | ✅ Gitignored |
| `opencode.json` | Same as above | ✅ Gitignored |

**Note:** The Stripe key in `.dev.vars` is a `sk_test_*` key (test mode). It cannot process real payments. Production uses a separate key set via `wrangler secret put`.

---

## Recommended Action Plan

### Immediate (This Sprint)

1. **H1** — Restrict CORS to specific extension ID
2. **H2** — Add rate limiting to `/auth` endpoints
3. **H3** — Enforce image size limits server-side

### Short-term (Next 2 Weeks)

4. **M1** — Reject requests with unidentifiable IP
5. **M3** — Add webhook idempotency via KV
6. **M5** — Implement admin audit logging
7. **M6** — Define explicit CSP in extension manifest

### Medium-term (Next Month)

8. **M4** — Implement token revocation on ban
9. **L4** — Handle plan deactivation user migration
10. **L5** — Design encryption key rotation strategy

---

## Methodology

- Static analysis of all backend routes, middleware, services, and database schema
- Extension content script, background worker, and side panel code review
- Cloudflare Workers secret configuration verification (`wrangler secret list`)
- Git history scan for leaked credentials
- Stripe account configuration check
- OWASP Top 10 (2021) mapping for all findings
