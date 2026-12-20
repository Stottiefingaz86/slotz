#!/usr/bin/env bash
# Local preview with the real casino server: accounts, balances, rains, the Weekly Raffle and the back office,
# all at http://localhost:8790 . Nothing is pushed and nothing touches the live site or its database.
#
#   cd ~/Downloads/slotz-push && bash tools/preview-live.sh                      # build and run
#   cd ~/Downloads/slotz-push && bash tools/preview-live.sh ~/Downloads/x.bundle  # pull an update first
#
# Back office: http://localhost:8790/admin/  (this preview's own owner account: admin@slotmaker.dev / change-me-now)
# Test tools are on here only: Marketing → Weekly Raffle → "Draw in 5 minutes" or "Draw now".
# Sign-up codes show on screen (no email service is connected locally). Data is kept in ~/.raw-preview between runs;
# delete that folder to start fresh.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${1:-}" ]; then
  echo "→ pulling $1"
  git pull --ff-only "$1" master
fi

if [ ! -d node_modules ] || [ package-lock.json -nt node_modules ]; then
  echo "→ installing packages (first time only)"
  npm ci --no-audit --no-fund
fi

if [ "${SKIP_BUILD:-}" != "1" ]; then
  echo "→ building the site (a couple of minutes; SKIP_BUILD=1 to reuse the last build)"
  VITE_CONFIG_NATIVE_IGNORE_WARNING=true bash tools/platform/build.sh >/tmp/slotzi-preview-build.log 2>&1 || {
    echo "Build failed. The last lines of /tmp/slotzi-preview-build.log:"
    tail -20 /tmp/slotzi-preview-build.log
    exit 1
  }
  # the build stamps these; keep the checkout clean so the next pull and push stay simple
  git checkout -- apps/web/index.html apps/web/public/seed.json apps/web/public/catalogue.json 2>/dev/null || true
fi

PORT="${PORT:-8790}"
DATA="${PREVIEW_DATA:-$HOME/.raw-preview}"
mkdir -p "$DATA"
echo "→ casino at http://localhost:$PORT  ·  back office http://localhost:$PORT/admin/  (Ctrl+C to stop)"
( sleep 8; open "http://localhost:$PORT/promotions/raffle" 2>/dev/null || true ) &
# a local server only: no live keys are read from your shell
env -u DATABASE_URL -u RESEND_API_KEY -u ADMIN_EMAIL -u ADMIN_PASSWORD -u NODE_ENV \
  PORT="$PORT" DATA_DIR="$DATA" WEB_DIR="$PWD/apps/web/dist" GAMES_DIR="$PWD/games" PUBLIC_URL="http://localhost:$PORT/" \
  SITE_STAGE=beta STAFF_MFA=off TEST_TOOLS=on MOCK_OPERATOR=off BREACH_CHECK=off \
  npx tsx apps/server/src/main.ts
