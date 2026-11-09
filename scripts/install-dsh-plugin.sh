#!/bin/bash
# Build the OhMySkills DSH plugin and install it into the current DSH profile.
#
#   integrations/dsh-plugin/  ->  build/  ->  $DSH_PROFILE_DIR/node_modules/dsh-plugin-prompt-peek
#
# The profile links `dsh-plugin-prompt-peek` (legacy package alias, see
# ~/.dsh/profiles/<profile>/package.json) at that path, and the loaded package
# names itself `dsh-plugin-ohmyskills-peek`.
#
# Usage: bash scripts/install-dsh-plugin.sh [target-dir]
#   target-dir  defaults to $HOME/Documents/deepseek-harness/default-workspace/prompt-peek
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${1:-$HOME/Documents/deepseek-harness/default-workspace/prompt-peek}"

echo "==> building plugin bundle"
node "$ROOT/integrations/dsh-plugin/build.cjs"

if [ ! -d "$TARGET" ]; then
  echo "error: install target not found: $TARGET" >&2
  echo "       pass the linked plugin directory as the first argument" >&2
  exit 1
fi

echo "==> installing into $TARGET"
mkdir -p "$TARGET/lib"
cp -f "$ROOT/integrations/dsh-plugin/build/package.json" "$TARGET/package.json"
cp -f "$ROOT/integrations/dsh-plugin/build/cordis.patch.yml" "$TARGET/cordis.patch.yml"
cp -f "$ROOT/integrations/dsh-plugin/build/icon.svg" "$TARGET/icon.svg"
cp -f "$ROOT/integrations/dsh-plugin/build/lib/client.js" "$TARGET/lib/client.js"
cp -f "$ROOT/integrations/dsh-plugin/build/lib/index.js" "$TARGET/lib/index.js"

echo "==> installed $(node -p "require('$TARGET/package.json').name + ' v' + require('$TARGET/package.json').version")"
echo "    reload the DSH Web page to pick up the new client bundle"