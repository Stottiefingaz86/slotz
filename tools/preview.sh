#!/usr/bin/env bash
# Local preview of an update before it goes live.
#
#   cd ~/Downloads/slotz-push && bash tools/preview.sh ~/Downloads/slotzi-update.bundle
#
# Pulls Claude's update bundle (if one is given), builds the whole site and serves it at
# http://localhost:8790 . Nothing is pushed: once you're happy, `git push origin main` deploys it.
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

echo "→ building the site (a couple of minutes)"
VITE_CONFIG_NATIVE_IGNORE_WARNING=true bash tools/platform/build.sh >/tmp/slotzi-preview-build.log 2>&1 || {
  echo "Build failed. The last lines of /tmp/slotzi-preview-build.log:"
  tail -20 /tmp/slotzi-preview-build.log
  exit 1
}
# the build stamps these two; keep the checkout clean so the next pull and push stay simple
git checkout -- apps/web/index.html apps/web/public/seed.json apps/web/public/catalogue.json 2>/dev/null || true

PORT="${PORT:-8790}"
echo "→ preview at http://localhost:$PORT  (Ctrl+C to stop)"
( sleep 1; open "http://localhost:$PORT" 2>/dev/null || true ) &
python3 -m http.server "$PORT" --directory apps/web/dist
