#!/usr/bin/env bash
# The sportsbook preview: run this once in ~/Downloads/slotz-sports and leave it running.
# Claude keeps this folder updated; the server restarts itself when its code changes, so you only reload the page.
#
#   cd ~/Downloads/slotz-sports && bash tools/preview-sports.sh
#
# Opens http://localhost:8791/sports . Back office: http://localhost:8791/admin/ (admin@slotmaker.dev / change-me-now).
# Its own data lives in ~/.raw-preview-sports, apart from your normal preview. Nothing here is ever pushed.
set -euo pipefail
cd "$(dirname "$0")/.."

# the packages come from your normal folder, so nothing extra to install
if [ ! -e node_modules ] && [ -d ../slotz-push/node_modules ]; then ln -s ../slotz-push/node_modules node_modules; fi

PORT="${PORT:-8791}"
DATA="${PREVIEW_DATA:-$HOME/.raw-preview-sports}"
mkdir -p "$DATA"
echo "→ sportsbook preview at http://localhost:$PORT/sports  (Ctrl+C to stop)"
( sleep 8; open "http://localhost:$PORT/sports" 2>/dev/null || true ) &
env -u DATABASE_URL -u RESEND_API_KEY -u ADMIN_EMAIL -u ADMIN_PASSWORD -u NODE_ENV -u OPTICODDS_API_KEY \
  PORT="$PORT" DATA_DIR="$DATA" WEB_DIR="$PWD/apps/web/dist" GAMES_DIR="$PWD/games" PUBLIC_URL="http://localhost:$PORT/" \
  SITE_STAGE=beta STAFF_MFA=off TEST_TOOLS=on MOCK_OPERATOR=off BREACH_CHECK=off \
  npx tsx watch --clear-screen=false apps/server/src/main.ts
