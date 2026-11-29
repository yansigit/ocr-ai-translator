#!/usr/bin/env bash
set -euo pipefail

# ============================================================================
# Full automated production environment setup with resume support.
#
# Reads secrets from backend/.dev.vars automatically. Env vars override .dev.vars.
#
# Usage:
#   ./scripts/setup-production.sh           # run (or resume from last failure)
#   ./scripts/setup-production.sh --clean   # wipe state and start fresh
#
# Required (in .dev.vars or env):
#   STRIPE_SECRET_KEY   — Stripe live-mode secret key (sk_live_...)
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
STATE_FILE="$BACKEND_DIR/.production-setup-state"

SKIP_CONFIRM=false
for arg in "$@"; do
  case "$arg" in
    --clean) echo "==> Cleaning state file..."; rm -f "$STATE_FILE" ;;
    --yes|-y) SKIP_CONFIRM=true ;;
  esac
done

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
DB_NAME="kimchigoose-translator-db"
PROD_DOMAIN="translator-api.kimchigoose.com"
BASE_URL="https://$PROD_DOMAIN"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@kimchigoose.com}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-$(openssl rand -base64 16)}"
PROVIDER_BASE_URL="${PROVIDER_BASE_URL:-https://openrouter.ai/api/v1}"
PROVIDER_MODEL="${PROVIDER_MODEL:-google/gemma-4-31b-it}"

# ── Validate required env vars ──
if [[ -z "${STRIPE_SECRET_KEY:-}" ]]; then
  echo "ERROR: STRIPE_SECRET_KEY is required."
  echo "  Add it to backend/.dev.vars or pass as env var."
  echo "  Get it from: https://dashboard.stripe.com/apikeys (live mode)"
  exit 1
fi

if [[ -z "${OPENROUTER_API_KEY:-}" ]]; then
  echo "ERROR: OPENROUTER_API_KEY is required."
  echo "  Add it to backend/.dev.vars or pass as env var."
  exit 1
fi

TOTAL_STEPS=8
echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║  Kimchigoose AI Translator — Production Setup    ║"
echo "╚══════════════════════════════════════════════╝"
echo ""
echo "  WARNING: This script configures the PRODUCTION environment."
echo "  Make sure you are using live Stripe keys, not test keys."
echo ""
if [[ "$SKIP_CONFIRM" != true ]]; then
  read -r -p "  Continue? [y/N] " confirm
  if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
    echo "Aborted."
    exit 0
  fi
fi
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
# Step 2: Verify production resources exist in wrangler.toml
# ═══════════════════════════════════════════════════
if step_done "resources_verified"; then
  echo "==> [2/$TOTAL_STEPS] Resources verified ✓ (cached)"
else
  echo "==> [2/$TOTAL_STEPS] Verifying production resources in wrangler.toml..."

  if grep -q 'placeholder-' "$WRANGLER_TOML"; then
    echo "ERROR: wrangler.toml contains placeholder resource IDs."
    echo "  Production D1 database and KV namespaces must be created first."
    echo "  Create them via the Cloudflare dashboard or wrangler CLI, then"
    echo "  update the IDs in wrangler.toml (top-level section, not [env.staging])."
    exit 1
  fi

  # Verify D1 database ID is present
  D1_ID=$(grep -A2 '^\[\[d1_databases\]\]' "$WRANGLER_TOML" | head -4 | grep 'database_id' | sed 's/.*= "//;s/".*//')
  if [[ -z "$D1_ID" || "$D1_ID" == "placeholder"* ]]; then
    echo "ERROR: Production D1 database_id not found in wrangler.toml."
    exit 1
  fi
  echo "    D1 database: $DB_NAME ($D1_ID)"
  echo "    KV namespaces: configured"
  mark_done "resources_verified"
fi

# ═══════════════════════════════════════════════════
# Step 3: Set secrets
# ═══════════════════════════════════════════════════
if step_done "secrets_set"; then
  echo "==> [3/$TOTAL_STEPS] Worker secrets ✓ (cached)"
else
  echo "==> [3/$TOTAL_STEPS] Setting Worker secrets..."
  JWT_SECRET=$(openssl rand -hex 32)
  ENCRYPTION_KEY=$(openssl rand -hex 32)

  # Validate format before pushing (must be 64-char hex for AES-GCM)
  if [[ ! "$ENCRYPTION_KEY" =~ ^[0-9a-fA-F]{64}$ ]]; then
    echo "ERROR: Generated ENCRYPTION_KEY is not a 64-character hex string. This should not happen."
    exit 1
  fi

  echo "$JWT_SECRET" | pnpm wrangler secret put JWT_SECRET 2>&1 | tail -1
  echo "    JWT_SECRET set"
  echo "$ENCRYPTION_KEY" | pnpm wrangler secret put ENCRYPTION_KEY 2>&1 | tail -1
  echo "    ENCRYPTION_KEY set (64-char hex, validated)"
  echo "$STRIPE_SECRET_KEY" | pnpm wrangler secret put STRIPE_SECRET_KEY 2>&1 | tail -1
  echo "    STRIPE_SECRET_KEY set"
  # Placeholder — updated after Stripe webhook creation in step 6
  echo "placeholder" | pnpm wrangler secret put STRIPE_WEBHOOK_SECRET 2>&1 | tail -1
  echo "    STRIPE_WEBHOOK_SECRET set (placeholder)"
  mark_done "secrets_set"
fi

# ═══════════════════════════════════════════════════
# Step 4: Run migrations + seed
# ═══════════════════════════════════════════════════
if step_done "db_migrated"; then
  echo "==> [4/$TOTAL_STEPS] Database migrated ✓ (cached)"
else
  echo "==> [4/$TOTAL_STEPS] Applying D1 migrations..."
  pnpm wrangler d1 migrations apply "$DB_NAME" --remote
  echo "    Seeding database..."
  pnpm wrangler d1 execute "$DB_NAME" --remote --file=src/db/seed.sql
  mark_done "db_migrated"
fi

# ═══════════════════════════════════════════════════
# Step 5: Deploy Worker
# ═══════════════════════════════════════════════════
if step_done "worker_deployed"; then
  echo "==> [5/$TOTAL_STEPS] Worker deployed ✓ (cached)"
else
  echo "==> [5/$TOTAL_STEPS] Deploying Worker..."
  DEPLOY_OUTPUT=$(pnpm wrangler deploy 2>&1)
  echo "$DEPLOY_OUTPUT"
  echo "    Worker deployed."

  echo "    Waiting for Worker to be reachable..."
  for i in $(seq 1 15); do
    if curl -sf "$BASE_URL/health" >/dev/null 2>&1; then
      echo "    Worker is live at $BASE_URL"
      break
    fi
    if [[ $i -eq 15 ]]; then
      echo "WARNING: Worker not reachable at $BASE_URL after 30s."
      echo "    DNS may not be propagated yet. Continuing anyway."
    fi
    sleep 2
  done

  mark_done "worker_deployed"
fi

# ═══════════════════════════════════════════════════
# Step 6: Configure Stripe (webhook + portal)
# ═══════════════════════════════════════════════════
if step_done "stripe_configured"; then
  echo "==> [6/$TOTAL_STEPS] Stripe configured ✓ (cached)"
else
  echo "==> [6/$TOTAL_STEPS] Configuring Stripe..."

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
      echo "$WEBHOOK_SECRET" | pnpm wrangler secret put STRIPE_WEBHOOK_SECRET 2>&1 | tail -1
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
      -d "default_return_url=https://translator.kimchigoose.com" 2>&1) || PORTAL_RESPONSE=""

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
# Step 7: Create admin account + AI provider
# ═══════════════════════════════════════════════════
if step_done "admin_created"; then
  echo "==> [7/$TOTAL_STEPS] Admin account ✓ (cached)"
else
  echo "==> [7/$TOTAL_STEPS] Creating admin account..."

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
      echo "    Re-run with --clean or manually set: openssl rand -hex 32 | pnpm wrangler secret put ENCRYPTION_KEY"
      exit 1
    fi
  fi

  mark_done "admin_created"
fi

# ═══════════════════════════════════════════════════
# Step 8: Deploy admin dashboard
# ═══════════════════════════════════════════════════
if step_done "dashboard_deployed"; then
  echo "==> [8/$TOTAL_STEPS] Admin dashboard ✓ (cached)"
elif [[ "${SKIP_ADMIN_DASH:-}" == "1" ]]; then
  echo "==> [8/$TOTAL_STEPS] Skipping admin dashboard (SKIP_ADMIN_DASH=1)"
  mark_done "dashboard_deployed"
else
  echo "==> [8/$TOTAL_STEPS] Building & deploying admin dashboard..."
  cd "$BACKEND_DIR/admin-dashboard"
  pnpm install --frozen-lockfile 2>/dev/null || pnpm install
  VITE_API_URL="$BASE_URL" pnpm build
  # Create Pages project if it doesn't exist (ignore error if it does)
  WRANGLER="$BACKEND_DIR/node_modules/.bin/wrangler"
  "$WRANGLER" pages project create kimchigoose-translator-admin --production-branch=main 2>&1 || true
  "$WRANGLER" pages deploy dist --project-name=kimchigoose-translator-admin 2>&1 || {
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

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║  Production setup complete!                    ║"
echo "╚══════════════════════════════════════════════╝"
echo ""
echo "  API:             $BASE_URL"
echo "  Health check:    $BASE_URL/health"
echo "  Admin dashboard: https://kimchigoose-translator-admin.pages.dev"
echo ""
echo "  Admin credentials:"
echo "    Email:    $ADMIN_EMAIL"
[[ -n "${ADMIN_PASSWORD:-}" ]] && echo "    Password: $ADMIN_PASSWORD"
[[ -n "${API_KEY:-}" ]] && echo "    API Key:  $API_KEY"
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
echo "  IMPORTANT: Save the admin password and API key securely!"
echo "  They will not be shown again."
echo ""
