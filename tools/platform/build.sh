#!/usr/bin/env bash
# Builds the platform site: lobby + back office + every game, in apps/web/dist.
# Serve it statically (browser demo RGS) or with apps/server (real RGS).
set -euo pipefail
cd "$(dirname "$0")/../.."
npx tsx tools/platform/catalogue.ts
npx tsx tools/platform/seed.ts
npx tsx tools/platform/sdk-pack.ts
npx tsx tools/platform/brand-head.ts
npx vite build --config apps/web/vite.config.ts --logLevel warn
for meta in games/*/meta.json; do
  id=$(basename "$(dirname "$meta")")
  (cd "games/$id/client" && npx vite build --logLevel warn)
  rm -rf "apps/web/dist/games/$id" && mkdir -p "apps/web/dist/games/$id"
  cp -r "games/$id/client/dist/." "apps/web/dist/games/$id/"
done
# Content-Security-Policy for every page: only our own scripts (and the human check) can run
npx tsx tools/platform/csp.ts
# a real page per address for search engines, plus sitemap.xml and robots.txt (after the CSP, which it keeps)
npx tsx tools/platform/seo.ts
echo "platform built: $(du -sh apps/web/dist | cut -f1)"
