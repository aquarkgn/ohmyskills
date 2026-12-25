#!/bin/bash
# Build OhMySkills web artifacts with physical separation:
#   --site (Vercel static site): dist-site/ -> landing index.html + SEO rule directory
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
const editorsMod = require("./web/shared/editors.js");
const ids = new Set();
const aliasOwner = new Map();
for (const e of raw.editors || []) {
  if (!e.id || !e.vendor || !e.region || !e.sync_mode) {
    throw new Error("invalid editor entry: " + JSON.stringify(e));
  }
  if (ids.has(e.id)) throw new Error("duplicate editor id: " + e.id);
  ids.add(e.id);
  for (const alias of e.aliases || []) {
    if (aliasOwner.has(alias)) {
      throw new Error(`duplicate alias "${alias}" across ${aliasOwner.get(alias)} and ${e.id}`);
    }
    aliasOwner.set(alias, e.id);
  }
}
const missingInJs = [...ids].filter((id) => !Object.prototype.hasOwnProperty.call(editorsMod.EDITORS_REGISTRY, id));
if (missingInJs.length > 0) {
  throw new Error("editors.json IDs missing as primary keys in web/shared/editors.js: " + missingInJs.join(", "));
}
console.log("validated data/editors.json:", ids.size, "editors,", aliasOwner.size, "unique aliases, 100% primary-key parity with editors.js");
'
node -e '
const fs = require("fs");
const reg = JSON.parse(fs.readFileSync("data/registry.json", "utf8"));
const skillKeys = Object.keys(reg.skills || {});
if (!reg.total || reg.total !== skillKeys.length) {
  throw new Error("invalid data/registry.json: total mismatch (" + reg.total + " vs " + skillKeys.length + ")");
}
for (const [k, s] of Object.entries(reg.skills)) {
  if (s.path) throw new Error("private path leak in data/registry.json: " + k);
}
const sp = JSON.parse(fs.readFileSync("data/sponsor.json", "utf8"));
if (sp.sponsor && sp.sponsor.enabled) {
  for (const r of sp.featured_rules || []) {
    if ((r.url || "").includes("aquarkgn/ohmyskills")) {
      throw new Error("placeholder self-link in data/sponsor.json: " + r.name);
    }
  }
}
console.log("validated data/registry.json:", reg.total, "skills; data/sponsor.json ok");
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
  mkdir -p dist-site/data
  cp data/registry.json dist-site/data/registry.json
  cp data/editors.json dist-site/data/editors.json
  echo "done: $ROOT/dist-site (Vercel static site)"
}

resolve_tailwindcss() {
  if command -v tailwindcss >/dev/null 2>&1; then
    TW_CMD=(tailwindcss)
    return 0
  fi

  local cand
  for cand in "$HOME"/.npm/_npx/*/node_modules/.bin/tailwindcss; do
    if [ -x "$cand" ]; then
      TW_CMD=("$cand")
      return 0
    fi
  done

  if command -v npx >/dev/null 2>&1; then
    TW_CMD=(npx --yes tailwindcss@3.4.17)
    return 0
  fi

  echo "error: tailwindcss not found (checked global PATH, npx cache, and npx)" >&2
  return 1
}

build_app() {
  if [ ! -f "web/app/tailwind.config.js" ]; then
    echo "error: missing web/app/tailwind.config.js" >&2
    exit 1
  fi
  local -a TW_CMD=()
  if ! resolve_tailwindcss; then
    exit 1
  fi
  echo "compiling Tailwind CSS with: ${TW_CMD[*]}"
  "${TW_CMD[@]}" -c web/app/tailwind.config.js -i web/app/tailwind.input.css -o web/assets/app.tailwind.css --minify
  rm -rf dist-app
  mkdir -p dist-app/assets
  cp web/app/app.html dist-app/app.html
  cp data/editors.json dist-app/editors.json
  cp web/shared/i18n.js dist-app/i18n.js
  cp web/shared/editors.js dist-app/editors.js
  cp web/shared/bridge.js dist-app/bridge.js
  cp web/shared/release-fallback.js dist-app/release-fallback.js
  cp web/shared/analytics.js dist-app/analytics.js
  cp web/shared/audit.js dist-app/audit.js
  cp -R web/assets/. dist-app/assets/
  rm -f dist-app/assets/tailwind.cdn.js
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
