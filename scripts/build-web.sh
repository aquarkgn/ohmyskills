#!/bin/bash
# Build OhMySkills web artifacts with physical separation:
#   --site (Cloudflare Pages): dist-site/ -> landing index.html + SEO rule directory
#   --app  (Tauri desktop):    dist-app/  -> app.html + offline shared scripts & assets
#   --all  (default):          builds both dist-site/ and dist-app/
#
# Usage: bash scripts/build-web.sh [--site|--app|--all]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v node >/dev/null 2>&1; then
  echo "error: node is required to build web artifacts" >&2
  exit 1
fi

# Validate SSOT editors registry
node -e '
const fs = require("fs");
const raw = JSON.parse(fs.readFileSync("data/editors.json", "utf8"));
const ids = new Set();
for (const e of raw.editors || []) {
  if (!e.id || !e.vendor || !e.region || !e.sync_mode) {
    throw new Error("invalid editor entry: " + JSON.stringify(e));
  }
  if (ids.has(e.id)) throw new Error("duplicate editor id: " + e.id);
  ids.add(e.id);
}
console.log("validated data/editors.json:", ids.size, "editors");
'
node scripts/gen-release-fallback.js

build_site() {
  rm -rf dist-site
  node web/seo/build-seo-pages.js
  # Copy landing page & its direct scripts/icons into dist-site/
  cp web/landing/index.html dist-site/index.html
  cp web/shared/i18n.js dist-site/i18n.js
  cp web/shared/editors.js dist-site/editors.js
  cp web/shared/bridge.js dist-site/bridge.js
  cp web/shared/release-fallback.js dist-site/release-fallback.js
  cp web/assets/favicon.svg dist-site/favicon.svg
  cp web/assets/favicon.ico dist-site/favicon.ico
  cp web/assets/apple-touch-icon.png dist-site/apple-touch-icon.png
  mkdir -p dist-site/changelog
  cp web/landing/changelog.html dist-site/changelog/index.html
  mkdir -p dist-site/assets/editors
  cp -R web/assets/editors/. dist-site/assets/editors/
  mkdir -p dist-site/assets/screenshots
  cp -R web/assets/screenshots/. dist-site/assets/screenshots/
  cp web/assets/tailwind.cdn.js dist-site/assets/tailwind.cdn.js
  cp web/assets/lucide.min.js dist-site/assets/lucide.min.js
  echo "done: $ROOT/dist-site (Cloudflare Pages static site)"
}

build_app() {
  rm -rf dist-app
  mkdir -p dist-app/assets
  cp web/app/app.html dist-app/app.html
  cp data/editors.json dist-app/editors.json
  cp web/shared/i18n.js dist-app/i18n.js
  cp web/shared/editors.js dist-app/editors.js
  cp web/shared/bridge.js dist-app/bridge.js
  cp web/shared/release-fallback.js dist-app/release-fallback.js
  cp web/shared/analytics.js dist-app/analytics.js
  cp -R web/assets/. dist-app/assets/
  cp web/assets/favicon.svg dist-app/favicon.svg
  cp web/assets/favicon.ico dist-app/favicon.ico
  cp web/assets/apple-touch-icon.png dist-app/apple-touch-icon.png
  echo "done: $ROOT/dist-app (Tauri desktop frontendDist)"
}

case "${1:---all}" in
  --site) build_site ;;
  --app)  build_app ;;
  --all)  build_site; build_app ;;
  *)
    echo "usage: bash scripts/build-web.sh [--site|--app|--all]" >&2
    exit 2
    ;;
esac
