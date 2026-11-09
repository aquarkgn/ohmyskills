#!/bin/bash
# Release helper: every artifact reads its version from ./VERSION.
#
#   ohmyskills     Rust CLI binary           -> target/<profile>/ohmyskills
#   desktop        Tauri app bundle (optional, needs the toolchain)
#   dsh-plugin     DSH client plugin bundle  -> integrations/dsh-plugin/build
#   web            static site               -> dist/ (deploy to Cloudflare Pages)
#
# Usage:
#   bash scripts/release.sh --check     verify every manifest matches VERSION
#   bash scripts/release.sh --all       build every artifact
#   bash scripts/release.sh --cli [--desktop] [--plugin] [--web]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

VERSION="$(tr -d '[:space:]' < VERSION)"
echo "OhMySkills release $VERSION"

release_version() {
  # Cargo workspace version -> the single source the crates and the CLI read.
  cargo metadata --no-deps --format-version 1 2>/dev/null \
    | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).packages[0].version))'
}

check() {
  local ok=0
  local cargo_v plugin_v tauri_v
  cargo_v="$(release_version)"
  [ "$cargo_v" = "$VERSION" ] || { echo "  MISMATCH Cargo.workspace.package.version = $cargo_v"; ok=1; }
  tauri_v="$(node -p "require('./src/desktop/tauri/tauri.conf.json').version")"
  [ "$tauri_v" = "$VERSION" ] || { echo "  MISMATCH src/desktop/tauri/tauri.conf.json version = $tauri_v"; ok=1; }
  plugin_v="$(node -p "require('./integrations/dsh-plugin/src/package.json').version")"
  [ "$plugin_v" = "0.0.0" ] || { echo "  note: integrations/dsh-plugin/src/package.json version is $plugin_v (overwritten by VERSION at build time)"; }
  [ "$ok" = "0" ] && echo "  all manifests match $VERSION"
  return "$ok"
}

do_cli() {
  echo "==> cargo build --release -p ohmyskills-cli"
  cargo build --release -p ohmyskills-cli
  echo "    target/release/ohmyskills ($(target/release/ohmyskills --version | head -1))"
}

do_desktop() {
  echo "==> cargo build --release -p ohmyskills-desktop (Tauri bundling is done by tauri-cli)"
  echo "    run: npx --yes @tauri-apps/cli build --config src/desktop/tauri/tauri.conf.json"
  echo "    (the Tauri CLI expects its own project dir; see docs/PROJECT_PLAN.md)"
}

do_plugin() {
  echo "==> dsh plugin"
  node integrations/dsh-plugin/build.cjs
}

do_web() {
  echo "==> web"
  bash scripts/build-web.sh
}

case "${1:---check}" in
  --check)  check ;;
  --cli)    do_cli ;;
  --desktop) do_desktop ;;
  --plugin) do_plugin ;;
  --web)    do_web ;;
  --all)    do_web; do_plugin; do_cli; do_desktop ;;
  *) echo "usage: bash scripts/release.sh [--check|--all|--cli|--desktop|--plugin|--web]" >&2; exit 2 ;;
esac