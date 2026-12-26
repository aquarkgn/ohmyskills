#!/bin/bash
# Automatically launch the real OhMySkills macOS desktop app in isolated showcase
# sandboxes, capture crisp EN & ZH desktop screenshots, synthesize demo GIFs,
# and sync assets for the promotional homepage.
#
# Usage:
#   bash scripts/capture-screenshots.sh [--skip-build]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

SKIP_BUILD=0
for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=1 ;;
    *)
      echo "usage: bash scripts/capture-screenshots.sh [--skip-build]" >&2
      exit 2
      ;;
  esac
done

if [ "$(uname -s)" != "Darwin" ]; then
  echo "error: scripts/capture-screenshots.sh must run on macOS to launch OhMySkills.app" >&2
  exit 1
fi

for cmd in node cargo ffmpeg; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "error: missing required command '$cmd'" >&2
    exit 1
  fi
done

VERSION="$(tr -d '[:space:]' < VERSION)"

if [ "$SKIP_BUILD" -eq 0 ]; then
  echo "==> Building desktop frontend (dist-app)"
  bash scripts/build-web.sh --app
  echo "==> Building macOS desktop bundle (OhMySkills.app)"
  bash scripts/release.sh --desktop
fi

APP_BIN="$ROOT/target/release/bundle/macos/OhMySkills.app/Contents/MacOS/ohmyskills-desktop"
if [ ! -x "$APP_BIN" ]; then
  APP_BIN="$ROOT/target/release/ohmyskills-desktop"
fi
if [ ! -x "$APP_BIN" ]; then
  echo "error: desktop binary not found; run without --skip-build first" >&2
  exit 1
fi

WORK_DIR="$(mktemp -d /tmp/oms-shots.XXXXXX)"
cleanup() {
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT

run_lang_capture() {
  local lang="$1"
  local out_dir="$2"
  local sandbox_home="$WORK_DIR/home-$lang"
  local spec_path="$WORK_DIR/spec-$lang.json"

  mkdir -p "$out_dir"
  node "$ROOT/scripts/screenshot-demo-seed.mjs" --home "$sandbox_home" --lang "$lang"

  cat > "$spec_path" <<EOF
{
  "width": 1440,
  "height": 920,
  "target_pixel_width": 2880,
  "settle_ms": 950,
  "captures": [
    { "lang": "$lang", "tab": "dashboard", "theme": "light", "out": "$out_dir/dashboard.png" },
    { "lang": "$lang", "tab": "skills",    "theme": "light", "out": "$out_dir/skills.png" },
    { "lang": "$lang", "tab": "scans",     "subtab": "rules", "theme": "light", "out": "$out_dir/editors.png" },
    { "lang": "$lang", "tab": "audit",     "audit_dir": "$sandbox_home/demo-project", "theme": "light", "out": "$out_dir/audit.png" },
    { "lang": "$lang", "tab": "sessions",  "theme": "light", "out": "$out_dir/sessions.png" }
  ]
}
EOF

  echo "==> Launching OhMySkills.app ($lang) -> $out_dir"
  HOME="$sandbox_home" OHMYSKILLS_SCREENSHOT_SPEC="$spec_path" "$APP_BIN"

  for f in dashboard.png skills.png editors.png audit.png sessions.png; do
    if [ ! -s "$out_dir/$f" ]; then
      echo "error: expected screenshot missing or empty: $out_dir/$f" >&2
      exit 1
    fi
  done

  echo "==> Building demo-workflow.gif ($lang, 1120x716)"
  ffmpeg -y -loglevel error \
    -loop 1 -t 2.5 -i "$out_dir/dashboard.png" \
    -loop 1 -t 2.5 -i "$out_dir/skills.png" \
    -loop 1 -t 2.5 -i "$out_dir/editors.png" \
    -loop 1 -t 2.5 -i "$out_dir/audit.png" \
    -loop 1 -t 2.5 -i "$out_dir/sessions.png" \
    -filter_complex "\
[0:v]scale=1120:716:flags=lanczos,fps=10,setpts=PTS-STARTPTS[v0];\
[1:v]scale=1120:716:flags=lanczos,fps=10,setpts=PTS-STARTPTS[v1];\
[2:v]scale=1120:716:flags=lanczos,fps=10,setpts=PTS-STARTPTS[v2];\
[3:v]scale=1120:716:flags=lanczos,fps=10,setpts=PTS-STARTPTS[v3];\
[4:v]scale=1120:716:flags=lanczos,fps=10,setpts=PTS-STARTPTS[v4];\
[v0][v1]xfade=transition=fade:duration=0.4:offset=2.1[x01];\
[x01][v2]xfade=transition=fade:duration=0.4:offset=4.2[x02];\
[x02][v3]xfade=transition=fade:duration=0.4:offset=6.3[x03];\
[x03][v4]xfade=transition=fade:duration=0.4:offset=8.4,split[s0][s1];\
[s0]palettegen=max_colors=256:stats_mode=diff[pal];\
[s1][pal]paletteuse=dither=sierra2_4a" \
    "$out_dir/demo-workflow.gif"
}

run_lang_capture "en" "$ROOT/web/assets/screenshots"
run_lang_capture "zh" "$ROOT/web/assets/screenshots/zh"

# Keep landing cache-buster query string aligned with VERSION
node -e '
const fs = require("fs");
const ver = process.argv[1];
const p = "web/landing/index.html";
let html = fs.readFileSync(p, "utf8");
html = html.replace(/(\/assets\/screenshots\/(?:zh\/)?[^"'\''?]+\.(?:png|gif))\?v=[^"'\''&]+/g, `$1?v=${ver}`);
html = html.replace(/(const SHOWCASE_ASSET_VERSION\s*=\s*['\''"])([^'\''"]+)(['\''"])/, `$1${ver}$3`);
fs.writeFileSync(p, html);
' "$VERSION"

echo "==> Rebuilding promotional site (dist-site)"
bash scripts/build-web.sh --site

echo "done: updated EN & ZH desktop screenshots and rebuilt dist-site (v$VERSION)"
