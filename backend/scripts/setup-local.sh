#!/usr/bin/env bash
set -euo pipefail

# Local development bootstrap script for OCR AI Translator backend.
#
# Reads secrets from backend/.dev.vars automatically. Env vars override .dev.vars.
#
# Usage:
#   ./scripts/setup-local.sh                              # reads from .dev.vars
#   OPENROUTER_API_KEY=sk-or-... ./scripts/setup-local.sh  # override via env
#
# What it does:
#   1. Installs dependencies
#   2. Applies D1 migrations locally
#   3. Seeds plans & feature flags
#   4. Starts the dev server
#   5. Creates an admin account via /auth/setup
#   6. Creates an AI provider via the admin API (encrypts your API key)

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

BASE_URL="http://localhost:8787"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@local.dev}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-adminpass123}"
PROVIDER_BASE_URL="${PROVIDER_BASE_URL:-https://openrouter.ai/api/v1}"
PROVIDER_MODEL="${PROVIDER_MODEL:-google/gemma-4-31b-it}"

# ── Validate ──
if [[ -z "${OPENROUTER_API_KEY:-}" ]]; then
  echo "ERROR: OPENROUTER_API_KEY is required."
  echo "  Set it in backend/.dev.vars or pass as env var:"
  echo "  OPENROUTER_API_KEY=sk-or-... ./scripts/setup-local.sh"
  exit 1
fi

# ── 1. Install deps ──
echo "==> Installing dependencies..."
pnpm install --frozen-lockfile 2>/dev/null || pnpm install

# ── 2. Apply migrations ──
echo "==> Applying D1 migrations locally..."
pnpm db:migrate:local

# ── 3. Seed data ──
echo "==> Seeding plans & feature flags..."
pnpm db:seed

# ── 4. Start dev server in background ──
echo "==> Starting dev server..."
pnpm dev &
DEV_PID=$!

cleanup() {
  echo "==> Stopping dev server (PID $DEV_PID)..."
  kill "$DEV_PID" 2>/dev/null || true
}
trap cleanup EXIT

# Wait for server to be ready
echo "    Waiting for server at $BASE_URL..."
for i in $(seq 1 30); do
  if curl -sf "$BASE_URL/health" >/dev/null 2>&1; then
    echo "    Server is ready."
    break
  fi
  if [[ $i -eq 30 ]]; then
    echo "ERROR: Server did not start within 30 seconds."
    exit 1
  fi
  sleep 1
done

# ── 5. Create admin account ──
echo "==> Creating admin account ($ADMIN_EMAIL)..."
SETUP_RESPONSE=$(curl -sf -X POST "$BASE_URL/auth/setup" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\",\"name\":\"Admin\"}" 2>&1) || {
  # If setup already completed, try logging in instead
  echo "    Setup already completed, logging in..."
  SETUP_RESPONSE=$(curl -sf -X POST "$BASE_URL/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}")
}

ACCESS_TOKEN=$(echo "$SETUP_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])" 2>/dev/null) || {
  echo "ERROR: Failed to extract access token from response:"
  echo "$SETUP_RESPONSE"
  exit 1
}
echo "    Admin token obtained."

# ── 6. Create AI provider ──
echo "==> Creating OpenRouter provider..."
PROVIDER_RESPONSE=$(curl -sf -X POST "$BASE_URL/admin/providers" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -d "{
    \"id\": \"openrouter\",
    \"name\": \"OpenRouter\",
    \"baseUrl\": \"$PROVIDER_BASE_URL\",
    \"apiKey\": \"$OPENROUTER_API_KEY\",
    \"models\": [\"$PROVIDER_MODEL\"],
    \"priority\": 100
  }" 2>&1) || {
  echo "    Provider may already exist, trying to update..."
  curl -sf -X PATCH "$BASE_URL/admin/providers/openrouter" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -d "{
      \"apiKey\": \"$OPENROUTER_API_KEY\",
      \"models\": [\"$PROVIDER_MODEL\"]
    }" || echo "    WARNING: Could not create or update provider."
}

echo ""
echo "============================================"
echo "  Local backend setup complete!"
echo "============================================"
echo ""
echo "  Backend:  $BASE_URL"
echo "  Admin:    $ADMIN_EMAIL / $ADMIN_PASSWORD"
echo "  Provider: OpenRouter ($PROVIDER_MODEL)"
echo ""
echo "  The dev server is still running (PID $DEV_PID)."
echo "  Press Ctrl+C to stop."
echo ""

# Keep the server running
trap - EXIT
wait "$DEV_PID"
