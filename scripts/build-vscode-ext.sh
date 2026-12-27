#!/bin/bash
# Build, test, and package the OhMySkills VS Code / Cursor extension (.vsix).
# Usage:
#   bash scripts/build-vscode-ext.sh [output-dir]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
EXT_DIR="$ROOT/integrations/vscode-extension"
CALLER_PWD="$PWD"
RAW_OUT_DIR="${1:-$ROOT/dist-vscode-ext}"
case "$RAW_OUT_DIR" in
  /*) OUT_DIR="$RAW_OUT_DIR" ;;
  *)  OUT_DIR="$CALLER_PWD/$RAW_OUT_DIR" ;;
esac
VER="$(tr -d '[:space:]' < "$ROOT/VERSION")"
VSIX_NAME="ohmyskills-vscode_${VER}.vsix"
VSIX_PATH="$OUT_DIR/$VSIX_NAME"

cd "$EXT_DIR"

if [ ! -d "node_modules" ]; then
  if [ -f "package-lock.json" ]; then
    npm ci
  else
    npm install
  fi
fi

npm run compile
npm test

mkdir -p "$OUT_DIR"
rm -f "$VSIX_PATH" "${VSIX_PATH}.sha256"

# Use pinned @vscode/vsce from devDependencies; supports offline packaging once installed.
"$EXT_DIR/node_modules/.bin/vsce" package --no-dependencies --out "$VSIX_PATH"

if [ ! -s "$VSIX_PATH" ]; then
  echo "error: failed to produce VSIX bundle at $VSIX_PATH" >&2
  exit 1
fi
if command -v unzip >/dev/null 2>&1; then
  if ! unzip -l "$VSIX_PATH" | grep -E 'extension/LICENSE(\.txt|\.md)?$' >/dev/null; then
    echo "error: extension/LICENSE missing from VSIX bundle $VSIX_PATH" >&2
    exit 1
  fi
fi

if command -v sha256sum >/dev/null 2>&1; then
  (cd "$OUT_DIR" && sha256sum "$VSIX_NAME" > "${VSIX_NAME}.sha256")
elif command -v shasum >/dev/null 2>&1; then
  (cd "$OUT_DIR" && shasum -a 256 "$VSIX_NAME" > "${VSIX_NAME}.sha256")
fi

echo "built VSIX: $VSIX_PATH"
ls -lh "$VSIX_PATH"
