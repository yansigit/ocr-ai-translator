#!/usr/bin/env bash
set -euo pipefail

# ============================================================================
# Full automated staging environment setup with resume support.
#
# Reads secrets from backend/.dev.vars automatically. Env vars override .dev.vars.
#
# Usage:
#   ./scripts/setup-staging.sh           # run (or resume from last failure)
#   ./scripts/setup-staging.sh --clean   # wipe state and start fresh
#
# Required (in .dev.vars or env):
#   STRIPE_SECRET_KEY   — Stripe test-mode secret key (sk_test_...)
#   OPENROUTER_API_KEY  — OpenRouter API key for the AI provider
#
# Optional env vars:
#   ADMIN_EMAIL         — Admin account email    (default: admin@kimchigoose.com)
#   ADMIN_PASSWORD      — Admin account password  (default: auto-generated)
#   SKIP_ADMIN_DASH     — Set to "1" to skip admin dashboard deployment
# ============================================================================

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$(dirname "$SCRIPT_DIR")"
cd "$BACKEND_DIR"

# ── Load .dev.vars if present (KEY=VALUE format, env vars take precedence) ──
if [[ -f "$BACKEND_DIR/.dev.vars" ]]; then
  echo "==> Loading secrets from .dev.vars..."
  while IFS='=' read -r key value || [[ -n "$key" ]]; do
    [[ -z "$key" || "$key" == \#* ]] && continue
    if [[ -z "${!key:-}" ]]; then
      export "$key=$value"
    fi
  done < "$BACKEND_DIR/.dev.vars"
fi

# ── State file for resume ──
STATE_FILE="$BACKEND_DIR/.staging-setup-state"

if [[ "${1:-}" == "--clean" ]]; then
  echo "==> Cleaning state file..."
  rm -f "$STATE_FILE"
fi

step_done() { grep -qxF "$1" "$STATE_FILE" 2>/dev/null; }
mark_done() { echo "$1" >> "$STATE_FILE"; }

# Save/load variables across steps via the state file
save_var() { echo "$1=$2" >> "$STATE_FILE"; }
load_var() {
  local val
  val=$(grep "^$1=" "$STATE_FILE" 2>/dev/null | tail -1 | cut -d= -f2-)
  echo "$val"
}

# ── Config ──
WRANGLER_TOML="$BACKEND_DIR/wrangler.toml"
ENV_FLAG="--env staging"
DB_NAME="kimchigoose-translator-staging-db"
STAGING_DOMAIN="translator-api-staging.kimchigoose.com"
BASE_URL="https://$STAGING_DOMAIN"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@kimchigoose.com}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-$(openssl rand -base64 16)}"
PROVIDER_BASE_URL="${PROVIDER_BASE_URL:-https://openrouter.ai/api/v1}"
PROVIDER_MODEL="${PROVIDER_MODEL:-google/gemma-4-31b-it}"

# ── Validate required env vars ──
if [[ -z "${STRIPE_SECRET_KEY:-}" ]]; then
  echo "ERROR: STRIPE_SECRET_KEY is required."
  echo "  Add it to backend/.dev.vars or pass as env var."
  echo "  Get it from: https://dashboard.stripe.com/test/apikeys"
  exit 1
fi

if [[ -z "${OPENROUTER_API_KEY:-}" ]]; then
  echo "ERROR: OPENROUTER_API_KEY is required."
  echo "  Add it to backend/.dev.vars or pass as env var."
  exit 1
fi

TOTAL_STEPS=10
echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║  Kimchigoose AI Translator — Staging Setup      ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

# ═══════════════════════════════════════════════════
# Step 1: Verify wrangler auth
# ═══════════════════════════════════════════════════
if step_done "wrangler_auth"; then
  echo "==> [1/$TOTAL_STEPS] Wrangler auth ✓ (cached)"
else
  echo "==> [1/$TOTAL_STEPS] Verifying wrangler authentication..."
  if ! pnpm wrangler whoami >/dev/null 2>&1; then
    echo "ERROR: Not authenticated. Run 'pnpm wrangler login' first."
    exit 1
  fi
  echo "    Authenticated."
  mark_done "wrangler_auth"
fi

# ═══════════════════════════════════════════════════
# Step 2: Create D1 database
# ═══════════════════════════════════════════════════
if step_done "d1_created"; then
  D1_ID=$(load_var "D1_ID")
  echo "==> [2/$TOTAL_STEPS] D1 database ✓ (cached: $D1_ID)"
else
  echo "==> [2/$TOTAL_STEPS] Creating D1 database: $DB_NAME..."

  # Try creating first
  CREATE_OUTPUT=$(pnpm wrangler d1 create "$DB_NAME" 2>&1) && {
    D1_ID=$(echo "$CREATE_OUTPUT" | grep 'database_id' | sed 's/.*= "//;s/".*//')
    echo "    Created D1: $D1_ID"
  } || {
    # Already exists or error — try to find it
    echo "    D1 create returned error, looking up existing..."
    D1_ID=$(pnpm wrangler d1 list --json 2>&1 | python3 -c "
import sys, json
dbs = json.load(sys.stdin)
for db in dbs:
    if db.get('name') == '$DB_NAME':
        print(db.get('uuid', db.get('id', '')))
        sys.exit(0)
print('')
") || true

    if [[ -z "$D1_ID" ]]; then
      echo "ERROR: Could not create or find D1 database '$DB_NAME'."
      echo "  Create it manually: pnpm wrangler d1 create $DB_NAME"
      exit 1
    fi
    echo "    Found existing D1: $D1_ID"
  }

  save_var "D1_ID" "$D1_ID"
  mark_done "d1_created"
fi

# ═══════════════════════════════════════════════════
# Step 3: Create KV namespaces
# ═══════════════════════════════════════════════════
create_or_find_kv() {
  local binding="$1"
  local state_key="$2"

  # Try creating — parse ID from text output
  local output
  output=$(pnpm wrangler kv namespace create "$binding" $ENV_FLAG 2>&1) && {
    local kv_id
    kv_id=$(echo "$output" | grep -oE '[0-9a-f]{32}')
    if [[ -n "$kv_id" ]]; then
      echo "$kv_id"
      return 0
    fi
  } || true

  # Fall back: search in existing namespaces
  # kv namespace list outputs JSON directly (no --json flag needed)
  local target="kimchigoose-translator-api-staging-$binding"
  local kv_id
  kv_id=$(pnpm wrangler kv namespace list 2>&1 | python3 -c "
import sys, json
ns = json.load(sys.stdin)
for n in ns:
    if n.get('title') == '$target':
        print(n['id'])
        sys.exit(0)
print('')
") || true

  if [[ -n "$kv_id" ]]; then
    echo "$kv_id"
    return 0
  fi

  echo ""
  return 1
}

if step_done "kv_created"; then
  KV_RATE_LIMITS_ID=$(load_var "KV_RATE_LIMITS_ID")
  KV_SESSIONS_ID=$(load_var "KV_SESSIONS_ID")
  KV_CACHE_ID=$(load_var "KV_CACHE_ID")
  echo "==> [3/$TOTAL_STEPS] KV namespaces ✓ (cached)"
else
  echo "==> [3/$TOTAL_STEPS] Creating KV namespaces..."

  echo "    Creating RATE_LIMITS..."
  KV_RATE_LIMITS_ID=$(create_or_find_kv "RATE_LIMITS" "KV_RATE_LIMITS_ID")
  if [[ -z "$KV_RATE_LIMITS_ID" ]]; then echo "ERROR: Failed to create/find KV RATE_LIMITS"; exit 1; fi
  echo "    RATE_LIMITS: $KV_RATE_LIMITS_ID"

  echo "    Creating SESSIONS..."
  KV_SESSIONS_ID=$(create_or_find_kv "SESSIONS" "KV_SESSIONS_ID")
  if [[ -z "$KV_SESSIONS_ID" ]]; then echo "ERROR: Failed to create/find KV SESSIONS"; exit 1; fi
  echo "    SESSIONS: $KV_SESSIONS_ID"

  echo "    Creating CACHE..."
  KV_CACHE_ID=$(create_or_find_kv "CACHE" "KV_CACHE_ID")
  if [[ -z "$KV_CACHE_ID" ]]; then echo "ERROR: Failed to create/find KV CACHE"; exit 1; fi
  echo "    CACHE: $KV_CACHE_ID"

  save_var "KV_RATE_LIMITS_ID" "$KV_RATE_LIMITS_ID"
  save_var "KV_SESSIONS_ID" "$KV_SESSIONS_ID"
  save_var "KV_CACHE_ID" "$KV_CACHE_ID"
  mark_done "kv_created"
fi

# ═══════════════════════════════════════════════════
# Step 4: Update wrangler.toml
# ═══════════════════════════════════════════════════
if step_done "toml_updated"; then
  echo "==> [4/$TOTAL_STEPS] wrangler.toml ✓ (cached)"
else
  echo "==> [4/$TOTAL_STEPS] Updating wrangler.toml with resource IDs..."

  # Only replace placeholders (idempotent — won't break if already replaced)
  sed -i.bak "s/placeholder-staging-db/$D1_ID/" "$WRANGLER_TOML" 2>/dev/null || true
  sed -i.bak "s/placeholder-staging-rate-limits/$KV_RATE_LIMITS_ID/" "$WRANGLER_TOML" 2>/dev/null || true
  sed -i.bak "s/placeholder-staging-sessions/$KV_SESSIONS_ID/" "$WRANGLER_TOML" 2>/dev/null || true
  sed -i.bak "s/placeholder-staging-cache/$KV_CACHE_ID/" "$WRANGLER_TOML" 2>/dev/null || true
  rm -f "$WRANGLER_TOML.bak"
  echo "    wrangler.toml updated."
  mark_done "toml_updated"
fi

# ═══════════════════════════════════════════════════
# Step 5: Set secrets
# ═══════════════════════════════════════════════════
if step_done "secrets_set"; then
  echo "==> [5/$TOTAL_STEPS] Worker secrets ✓ (cached)"
else
  echo "==> [5/$TOTAL_STEPS] Setting Worker secrets..."
  JWT_SECRET=$(openssl rand -hex 32)
  ENCRYPTION_KEY=$(openssl rand -hex 32)

  # Validate format before pushing (must be 64-char hex for AES-GCM)
  if [[ ! "$ENCRYPTION_KEY" =~ ^[0-9a-fA-F]{64}$ ]]; then
    echo "ERROR: Generated ENCRYPTION_KEY is not a 64-character hex string. This should not happen."
    exit 1
  fi

  echo "$JWT_SECRET" | pnpm wrangler secret put JWT_SECRET $ENV_FLAG 2>&1 | tail -1
  echo "    JWT_SECRET set"
  echo "$ENCRYPTION_KEY" | pnpm wrangler secret put ENCRYPTION_KEY $ENV_FLAG 2>&1 | tail -1
  echo "    ENCRYPTION_KEY set (64-char hex, validated)"
  echo "$STRIPE_SECRET_KEY" | pnpm wrangler secret put STRIPE_SECRET_KEY $ENV_FLAG 2>&1 | tail -1
  echo "    STRIPE_SECRET_KEY set"
  # Placeholder — updated after Stripe webhook creation in step 9
  echo "placeholder" | pnpm wrangler secret put STRIPE_WEBHOOK_SECRET $ENV_FLAG 2>&1 | tail -1
  echo "    STRIPE_WEBHOOK_SECRET set (placeholder)"
  mark_done "secrets_set"
fi

# ═══════════════════════════════════════════════════
# Step 6: Run migrations + seed
# ═══════════════════════════════════════════════════
if step_done "db_migrated"; then
  echo "==> [6/$TOTAL_STEPS] Database migrated ✓ (cached)"
else
  echo "==> [6/$TOTAL_STEPS] Applying D1 migrations..."
  pnpm wrangler d1 migrations apply "$DB_NAME" --remote $ENV_FLAG
  echo "    Seeding database..."
  pnpm wrangler d1 execute "$DB_NAME" --remote --file=src/db/seed.sql $ENV_FLAG
  mark_done "db_migrated"
fi

# ═══════════════════════════════════════════════════
# Step 7: Deploy Worker
# ═══════════════════════════════════════════════════
if step_done "worker_deployed"; then
  echo "==> [7/$TOTAL_STEPS] Worker deployed ✓ (cached)"
else
  echo "==> [7/$TOTAL_STEPS] Deploying Worker..."
  DEPLOY_OUTPUT=$(pnpm wrangler deploy $ENV_FLAG 2>&1)
  echo "$DEPLOY_OUTPUT"
  echo "    Worker deployed."

  # Extract the workers.dev URL from deploy output
  WORKERS_DEV_URL=$(echo "$DEPLOY_OUTPUT" | grep -oE 'https://[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev' | head -1) || true
  # If not in output, try to extract subdomain from triggers line
  if [[ -z "$WORKERS_DEV_URL" ]]; then
    WORKERS_DEV_DOMAIN=$(echo "$DEPLOY_OUTPUT" | grep -oE '[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev' | head -1) || true
    if [[ -n "$WORKERS_DEV_DOMAIN" ]]; then
      WORKERS_DEV_URL="https://$WORKERS_DEV_DOMAIN"
    fi
  fi
  echo "    Workers.dev URL: ${WORKERS_DEV_URL:-not detected}"

  echo "    Waiting for Worker to be reachable..."
  LIVE_URL=""
  for i in $(seq 1 15); do
    if curl -sf "$BASE_URL/health" >/dev/null 2>&1; then
      LIVE_URL="$BASE_URL"
      break
    fi
    if curl -sf "$WORKERS_DEV_URL/health" >/dev/null 2>&1; then
      LIVE_URL="$WORKERS_DEV_URL"
      break
    fi
    sleep 2
  done

  if [[ -n "$LIVE_URL" ]]; then
    echo "    Worker is live at $LIVE_URL"
    if [[ "$LIVE_URL" != "$BASE_URL" ]]; then
      echo "    NOTE: Custom domain not yet active. Using workers.dev URL for setup."
      BASE_URL="$LIVE_URL"
    fi
  else
    echo "WARNING: Worker not reachable at custom domain or workers.dev after 30s."
    echo "    Falling back to workers.dev URL for remaining steps."
    BASE_URL="$WORKERS_DEV_URL"
  fi
  save_var "BASE_URL" "$BASE_URL"
  mark_done "worker_deployed"
fi

# ═══════════════════════════════════════════════════
# Step 8: Configure Stripe (webhook + portal)
# ═══════════════════════════════════════════════════
if step_done "stripe_configured"; then
  echo "==> [8/$TOTAL_STEPS] Stripe configured ✓ (cached)"
else
  echo "==> [8/$TOTAL_STEPS] Configuring Stripe..."

  # Create webhook endpoint
  echo "    Creating webhook endpoint..."
  WEBHOOK_RESPONSE=$(curl -sf -X POST "https://api.stripe.com/v1/webhook_endpoints" \
    -u "$STRIPE_SECRET_KEY:" \
    -d "url=$BASE_URL/webhooks/stripe" \
    -d "enabled_events[]=checkout.session.completed" \
    -d "enabled_events[]=customer.subscription.updated" \
    -d "enabled_events[]=customer.subscription.deleted" \
    -d "enabled_events[]=invoice.payment_failed" \
    -d "enabled_events[]=invoice.paid" 2>&1) || {
    echo "WARNING: Failed to create webhook. Create manually in Stripe Dashboard."
    WEBHOOK_RESPONSE=""
  }

  if [[ -n "$WEBHOOK_RESPONSE" ]]; then
    WEBHOOK_SECRET=$(echo "$WEBHOOK_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('secret',''))" 2>/dev/null) || WEBHOOK_SECRET=""
    WEBHOOK_ID=$(echo "$WEBHOOK_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null) || WEBHOOK_ID=""

    if [[ -n "$WEBHOOK_SECRET" && "$WEBHOOK_SECRET" != "" ]]; then
      echo "$WEBHOOK_SECRET" | pnpm wrangler secret put STRIPE_WEBHOOK_SECRET $ENV_FLAG 2>&1 | tail -1
      echo "    Webhook created: $WEBHOOK_ID"
      echo "    STRIPE_WEBHOOK_SECRET updated"
      save_var "WEBHOOK_ID" "$WEBHOOK_ID"
    else
      echo "WARNING: Could not extract webhook secret."
    fi
  fi

  # Configure Customer Portal
  echo "    Configuring Customer Portal..."
  PRO_PRICE_ID=$(python3 -c "
with open('src/db/seed.sql') as f:
    for line in f:
        if \"'pro'\" in line and 'price_' in line:
            parts = line.split(\"'\")
            for p in parts:
                if p.startswith('price_'):
                    print(p)
                    break
            break
" 2>/dev/null) || PRO_PRICE_ID=""

  ENT_PRICE_ID=$(python3 -c "
with open('src/db/seed.sql') as f:
    for line in f:
        if \"'enterprise'\" in line and 'price_' in line:
            parts = line.split(\"'\")
            for p in parts:
                if p.startswith('price_'):
                    print(p)
                    break
            break
" 2>/dev/null) || ENT_PRICE_ID=""

  PRO_PRODUCT=""
  ENT_PRODUCT=""
  if [[ -n "$PRO_PRICE_ID" ]]; then
    PRO_PRODUCT=$(curl -sf "https://api.stripe.com/v1/prices/$PRO_PRICE_ID" \
      -u "$STRIPE_SECRET_KEY:" | python3 -c "import sys,json; print(json.load(sys.stdin).get('product',''))" 2>/dev/null) || PRO_PRODUCT=""
  fi
  if [[ -n "$ENT_PRICE_ID" ]]; then
    ENT_PRODUCT=$(curl -sf "https://api.stripe.com/v1/prices/$ENT_PRICE_ID" \
      -u "$STRIPE_SECRET_KEY:" | python3 -c "import sys,json; print(json.load(sys.stdin).get('product',''))" 2>/dev/null) || ENT_PRODUCT=""
  fi

  if [[ -n "$PRO_PRODUCT" && -n "$ENT_PRODUCT" ]]; then
    PORTAL_RESPONSE=$(curl -sf -X POST "https://api.stripe.com/v1/billing_portal/configurations" \
      -u "$STRIPE_SECRET_KEY:" \
      -d "business_profile[headline]=Manage your Kimchigoose AI Translator subscription" \
      -d "features[customer_update][enabled]=true" \
      -d "features[customer_update][allowed_updates][]=email" \
      -d "features[payment_method_update][enabled]=true" \
      -d "features[subscription_cancel][enabled]=true" \
      -d "features[subscription_cancel][mode]=at_period_end" \
      -d "features[subscription_update][enabled]=true" \
      -d "features[subscription_update][default_allowed_updates][]=price" \
      -d "features[subscription_update][proration_behavior]=create_prorations" \
      -d "features[subscription_update][products][0][product]=$PRO_PRODUCT" \
      -d "features[subscription_update][products][0][prices][]=$PRO_PRICE_ID" \
      -d "features[subscription_update][products][1][product]=$ENT_PRODUCT" \
      -d "features[subscription_update][products][1][prices][]=$ENT_PRICE_ID" \
      -d "default_return_url=https://staging.translator.kimchigoose.com" 2>&1) || PORTAL_RESPONSE=""

    PORTAL_ID=$(echo "$PORTAL_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null) || PORTAL_ID=""
    if [[ -n "$PORTAL_ID" && "$PORTAL_ID" != "" ]]; then
      echo "    Customer Portal configured: $PORTAL_ID"
      save_var "PORTAL_ID" "$PORTAL_ID"
    else
      echo "WARNING: Portal config may have failed. Configure manually if needed."
    fi
  else
    echo "WARNING: Could not resolve product IDs. Configure Customer Portal manually."
  fi

  mark_done "stripe_configured"
fi

# ═══════════════════════════════════════════════════
# Step 9: Create admin account + AI provider
# ═══════════════════════════════════════════════════
if step_done "admin_created"; then
  echo "==> [9/$TOTAL_STEPS] Admin account ✓ (cached)"
else
  echo "==> [9/$TOTAL_STEPS] Creating admin account..."

  # Check if setup is needed first
  SETUP_STATUS=$(curl -sf "$BASE_URL/auth/setup/status" 2>&1) || SETUP_STATUS=""
  NEEDS_SETUP=$(echo "$SETUP_STATUS" | python3 -c "import sys,json; print(json.load(sys.stdin).get('needsSetup',True))" 2>/dev/null) || NEEDS_SETUP="True"

  ACCESS_TOKEN=""
  API_KEY=""

  if [[ "$NEEDS_SETUP" == "True" ]]; then
    echo "    No admin exists, creating via /auth/setup..."
    SETUP_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/auth/setup" \
      -H "Content-Type: application/json" \
      -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\",\"name\":\"Admin\"}" 2>&1)
    SETUP_HTTP=$(echo "$SETUP_RESPONSE" | tail -1)
    SETUP_BODY=$(echo "$SETUP_RESPONSE" | sed '$d')

    if [[ "$SETUP_HTTP" == "201" ]]; then
      ACCESS_TOKEN=$(echo "$SETUP_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin).get('accessToken',''))" 2>/dev/null) || ACCESS_TOKEN=""
      API_KEY=$(echo "$SETUP_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin).get('apiKey',''))" 2>/dev/null) || API_KEY=""
      echo "    Admin account created."
      save_var "ADMIN_PASSWORD" "$ADMIN_PASSWORD"
      [[ -n "$API_KEY" ]] && save_var "API_KEY" "$API_KEY"
    else
      echo "ERROR: Failed to create admin (HTTP $SETUP_HTTP): $SETUP_BODY"
      exit 1
    fi
  else
    echo "    Admin already exists, logging in..."
    LOGIN_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/auth/login" \
      -H "Content-Type: application/json" \
      -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}" 2>&1)
    LOGIN_HTTP=$(echo "$LOGIN_RESPONSE" | tail -1)
    LOGIN_BODY=$(echo "$LOGIN_RESPONSE" | sed '$d')

    if [[ "$LOGIN_HTTP" == "200" ]]; then
      ACCESS_TOKEN=$(echo "$LOGIN_BODY" | python3 -c "import sys,json; print(json.load(sys.stdin).get('accessToken',''))" 2>/dev/null) || ACCESS_TOKEN=""
      echo "    Logged in."
    else
      echo "ERROR: Admin exists but login failed (HTTP $LOGIN_HTTP): $LOGIN_BODY"
      echo "    Pass the correct password via ADMIN_PASSWORD env var, or check credentials."
      exit 1
    fi
  fi

  if [[ -n "$ACCESS_TOKEN" ]]; then
    # Check if provider already exists
    EXISTING_PROVIDERS=$(curl -sf "$BASE_URL/admin/providers" \
      -H "Authorization: Bearer $ACCESS_TOKEN" 2>&1) || EXISTING_PROVIDERS="[]"
    HAS_OPENROUTER=$(echo "$EXISTING_PROVIDERS" | python3 -c "
import sys,json
providers = json.load(sys.stdin)
print('true' if any(p.get('id') == 'openrouter' for p in providers) else 'false')
" 2>/dev/null) || HAS_OPENROUTER="false"

    if [[ "$HAS_OPENROUTER" == "true" ]]; then
      echo "    Provider 'openrouter' already exists, updating..."
      RESP=$(curl -s -w "\n%{http_code}" -X PATCH "$BASE_URL/admin/providers/openrouter" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $ACCESS_TOKEN" \
        -d "{\"apiKey\": \"$OPENROUTER_API_KEY\", \"models\": [\"$PROVIDER_MODEL\"]}" 2>&1)
      RESP_HTTP=$(echo "$RESP" | tail -1)
      RESP_BODY=$(echo "$RESP" | sed '$d')
      if [[ "$RESP_HTTP" == "200" ]]; then
        echo "    Provider updated."
      else
        echo "ERROR: Failed to update provider (HTTP $RESP_HTTP): $RESP_BODY"
      fi
    else
      echo "    Creating AI provider (OpenRouter)..."
      RESP=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/admin/providers" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $ACCESS_TOKEN" \
        -d "{
          \"id\": \"openrouter\",
          \"name\": \"OpenRouter\",
          \"baseUrl\": \"$PROVIDER_BASE_URL\",
          \"apiKey\": \"$OPENROUTER_API_KEY\",
          \"models\": [\"$PROVIDER_MODEL\"],
          \"priority\": 100
        }" 2>&1)
      RESP_HTTP=$(echo "$RESP" | tail -1)
      RESP_BODY=$(echo "$RESP" | sed '$d')
      if [[ "$RESP_HTTP" == "201" || "$RESP_HTTP" == "200" ]]; then
        echo "    Provider created."
      else
        echo "ERROR: Failed to create provider (HTTP $RESP_HTTP): $RESP_BODY"
      fi
    fi

    # Verify provider exists
    echo "    Verifying provider..."
    VERIFY_RESPONSE=$(curl -sf "$BASE_URL/admin/providers" \
      -H "Authorization: Bearer $ACCESS_TOKEN" 2>&1) || VERIFY_RESPONSE="[]"
    PROVIDER_COUNT=$(echo "$VERIFY_RESPONSE" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null) || PROVIDER_COUNT=0
    if [[ "$PROVIDER_COUNT" -gt 0 ]]; then
      echo "    AI provider verified ($PROVIDER_COUNT provider(s) active)."
    else
      echo "ERROR: Provider verification failed — no providers found after creation."
      echo "    This usually means ENCRYPTION_KEY is misconfigured."
      echo "    Re-run with --clean or manually set: openssl rand -hex 32 | pnpm wrangler secret put ENCRYPTION_KEY $ENV_FLAG"
      exit 1
    fi
  fi

  mark_done "admin_created"
fi

# ═══════════════════════════════════════════════════
# Step 10: Deploy admin dashboard
# ═══════════════════════════════════════════════════
if step_done "dashboard_deployed"; then
  echo "==> [10/$TOTAL_STEPS] Admin dashboard ✓ (cached)"
elif [[ "${SKIP_ADMIN_DASH:-}" == "1" ]]; then
  echo "==> [10/$TOTAL_STEPS] Skipping admin dashboard (SKIP_ADMIN_DASH=1)"
  mark_done "dashboard_deployed"
else
  echo "==> [10/$TOTAL_STEPS] Building & deploying admin dashboard..."
  cd "$BACKEND_DIR/admin-dashboard"
  pnpm install --frozen-lockfile 2>/dev/null || pnpm install
  VITE_API_URL="$BASE_URL" pnpm build
  # Create Pages project if it doesn't exist (ignore error if it does)
  WRANGLER="$BACKEND_DIR/node_modules/.bin/wrangler"
  "$WRANGLER" pages project create kimchigoose-translator-admin-staging --production-branch=main 2>&1 || true
  "$WRANGLER" pages deploy dist --project-name=kimchigoose-translator-admin-staging 2>&1 || {
    echo "WARNING: Pages deploy failed. You may need to run this manually."
  }
  cd "$BACKEND_DIR"
  echo "    Admin dashboard deployed."
  mark_done "dashboard_deployed"
fi

# ═══════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════
# Reload saved values for summary
ADMIN_PASSWORD=$(load_var "ADMIN_PASSWORD")
API_KEY=$(load_var "API_KEY")
WEBHOOK_ID=$(load_var "WEBHOOK_ID")
PORTAL_ID=$(load_var "PORTAL_ID")
D1_ID=$(load_var "D1_ID")
KV_RATE_LIMITS_ID=$(load_var "KV_RATE_LIMITS_ID")
KV_SESSIONS_ID=$(load_var "KV_SESSIONS_ID")
KV_CACHE_ID=$(load_var "KV_CACHE_ID")

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║  Staging setup complete!                      ║"
echo "╚══════════════════════════════════════════════╝"
echo ""
echo "  API:             $BASE_URL"
echo "  Health check:    $BASE_URL/health"
echo "  Admin dashboard: https://translator-admin-staging.kimchigoose.com"
echo ""
echo "  Admin credentials:"
echo "    Email:    $ADMIN_EMAIL"
[[ -n "${ADMIN_PASSWORD:-}" ]] && echo "    Password: $ADMIN_PASSWORD"
[[ -n "${API_KEY:-}" ]] && echo "    API Key:  $API_KEY"
echo ""
echo "  Cloudflare resources:"
[[ -n "${D1_ID:-}" ]] && echo "    D1:         $DB_NAME ($D1_ID)"
[[ -n "${KV_RATE_LIMITS_ID:-}" ]] && echo "    KV:         RATE_LIMITS ($KV_RATE_LIMITS_ID)"
[[ -n "${KV_SESSIONS_ID:-}" ]] && echo "                SESSIONS ($KV_SESSIONS_ID)"
[[ -n "${KV_CACHE_ID:-}" ]] && echo "                CACHE ($KV_CACHE_ID)"
echo ""
echo "  Stripe:"
[[ -n "${WEBHOOK_ID:-}" ]] && echo "    Webhook:    $WEBHOOK_ID"
[[ -n "${PORTAL_ID:-}" ]] && echo "    Portal:     $PORTAL_ID"
echo ""
echo "  AI Provider:  OpenRouter ($PROVIDER_MODEL)"
echo ""
echo "  State file: $STATE_FILE"
echo "  Re-run to resume from any failed step. Use --clean to start fresh."
echo ""
