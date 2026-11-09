#!/bin/bash
# Build the deployable web/ tree into dist/.
#   web/landing  -> dist/index.html
#   web/app      -> dist/app.html
#   web/shared   -> dist/shared.bundle.js (+ bridge.js, analytics.js)
#   web/assets   -> dist/assets
#   data/*.json  -> dist/*.json
#   web/seo      -> dist/rules/, dist/changelog/, dist/sitemap.xml, dist/robots.txt
#
# Usage: bash scripts/build-web.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v node >/dev/null 2>&1; then
  echo "error: node is required to build the web/ tree" >&2
  exit 1
fi

# Clean generated output so stale pages never leak into a deploy.
rm -rf dist

node web/seo/build-seo-pages.js

echo "done: $ROOT/dist (Cloudflare Pages build output directory: dist)"