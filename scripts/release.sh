#!/bin/bash
# Release helper: every artifact reads its version from ./VERSION.
#
#   ohmyskills     Rust CLI binary           -> target/<profile>/ohmyskills
#   desktop        Tauri app bundle  -> target/release/bundle/ (needs npx + Xcode CLT)
#   dsh-plugin     DSH client plugin bundle  -> integrations/dsh-plugin/build
#   web            static site               -> dist-site/ (deploy to Vercel)
#   app            desktop frontend          -> dist-app/  (embedded by Tauri)
#
# Usage:
#   bash scripts/release.sh --check              verify every manifest matches VERSION
#   bash scripts/release.sh --gate               verify effective changes exist & VERSION > last tag
#   bash scripts/release.sh --bump patch|minor|major  bump VERSION, manifests, and CHANGELOG.md
#   bash scripts/release.sh --all                run --gate and build every artifact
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
  local cargo_v plugin_v tauri_v vscode_v plan_v
  cargo_v="$(release_version)"
  [ "$cargo_v" = "$VERSION" ] || { echo "  MISMATCH Cargo.workspace.package.version = $cargo_v"; ok=1; }
  tauri_v="$(node -p "require('./src/desktop/tauri/tauri.conf.json').version")"
  [ "$tauri_v" = "$VERSION" ] || { echo "  MISMATCH src/desktop/tauri/tauri.conf.json version = $tauri_v"; ok=1; }
  if [ -f "integrations/vscode-extension/package.json" ]; then
    vscode_v="$(node -p "require('./integrations/vscode-extension/package.json').version")"
    [ "$vscode_v" = "$VERSION" ] || { echo "  MISMATCH integrations/vscode-extension/package.json version = $vscode_v"; ok=1; }
  fi
  if [ -f "docs/PROJECT_PLAN.md" ]; then
    plan_v="$(sed -n 's/^> \*\*当前基线\*\*：`v\([0-9][0-9.]*\)`.*/\1/p' docs/PROJECT_PLAN.md | head -n 1)"
    if [ -n "$plan_v" ] && [ "$plan_v" != "$VERSION" ]; then
      echo "  MISMATCH docs/PROJECT_PLAN.md baseline = v$plan_v (expected v$VERSION)"
      ok=1
    fi
  fi
  plugin_v="$(node -p "require('./integrations/dsh-plugin/src/package.json').version")"
  [ "$plugin_v" = "0.0.0" ] || { echo "  note: integrations/dsh-plugin/src/package.json version is $plugin_v (overwritten by VERSION at build time)"; }
  if ! node "$ROOT/scripts/validate-editors.js"; then
    echo "  MISMATCH data/editors.json parity validation failed"
    ok=1
  fi
  [ "$ok" = "0" ] && echo "  all manifests match $VERSION"
  return "$ok"
}

compare_semver() {
  node -e '
    const parse = v => v.replace(/^v/, "").split("-")[0].split(".").map(n => parseInt(n, 10) || 0);
    const a = parse(process.argv[1]), b = parse(process.argv[2]);
    for (let i = 0; i < 3; i++) {
      if ((a[i] || 0) > (b[i] || 0)) process.exit(10);
      if ((a[i] || 0) < (b[i] || 0)) process.exit(11);
    }
    process.exit(0);
  ' "$1" "$2"
}

collect_effective_changes() {
  local base_ref="$1"
  local effective_paths=(src web integrations scripts data Cargo.toml Cargo.lock install.sh install.ps1)
  if [ -n "$base_ref" ]; then
    {
      git diff --name-only "$base_ref"..HEAD -- "${effective_paths[@]}" 2>/dev/null || true
      git status --porcelain -- "${effective_paths[@]}" 2>/dev/null | sed 's/^...//; s/.* -> //' || true
    } | sort -u | sed '/^$/d'
  else
    git status --porcelain -- "${effective_paths[@]}" 2>/dev/null | sed 's/^...//; s/.* -> //' | sort -u | sed '/^$/d'
  fi
}

check_changelog_section() {
  node -e '
    const fs = require("fs");
    const ver = process.argv[1].trim().replace(/^v/, "");
    const clPath = "CHANGELOG.md";
    if (!fs.existsSync(clPath)) {
      console.error("  MISSING_CHANGELOG: CHANGELOG.md not found.");
      process.exit(1);
    }
    const lines = fs.readFileSync(clPath, "utf8").split(/\r?\n/);
    const escaped = ver.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const headingRe = new RegExp(`^##\\s+\\[?v?${escaped}\\]?(?:\\s|$|-)`);
    const start = lines.findIndex((line) => headingRe.test(line));
    if (start === -1) {
      console.error(`  CHANGELOG_MISSING_VERSION: section ## [${ver}] not found in CHANGELOG.md.`);
      process.exit(1);
    }
    const bodyLines = [];
    for (let i = start + 1; i < lines.length; i++) {
      if (/^##\s+\[/.test(lines[i])) break;
      bodyLines.push(lines[i]);
    }
    const body = bodyLines.join("\n").trim();
    if (!body) {
      console.error(`  CHANGELOG_EMPTY_SECTION: section ## [${ver}] in CHANGELOG.md has no release notes.`);
      process.exit(1);
    }
    if (/TODO:\s*summarize changes/i.test(body)) {
      console.error(`  CHANGELOG_TODO_PLACEHOLDER: section ## [${ver}] still contains "TODO: summarize changes" placeholder.`);
      process.exit(1);
    }
    console.log(`  CHANGELOG.md [${ver}] section check passed`);
  ' "$VERSION"
}

check_release_gate() {
  check
  check_changelog_section
  local last_tag=""
  last_tag="$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || true)"
  local changes=""
  if [ -n "$last_tag" ]; then
    changes="$(collect_effective_changes "$last_tag")"
    if [ -z "$changes" ]; then
      echo "  NO_EFFECTIVE_CHANGES: no code/config changes since $last_tag; skip publishing a new version." >&2
      return 1
    fi
    set +e
    compare_semver "$VERSION" "${last_tag#v}"
    local cmp=$?
    set -e
    if [ "$cmp" -ne 10 ]; then
      echo "  VERSION_NOT_BUMPED: effective changes detected since $last_tag, but VERSION ($VERSION) <= $last_tag." >&2
      echo "  Run: bash scripts/release.sh --bump patch   (or minor / major)" >&2
      return 1
    fi
    echo "  release gate passed: $VERSION > $last_tag ($(printf '%s\n' "$changes" | wc -l | tr -d ' ') changed files)"
  else
    echo "  no existing v* release tag found; baseline release $VERSION is allowed"
  fi
}

bump_version() {
  local kind="${1:-}"
  if [ -z "$kind" ]; then
    echo "usage: bash scripts/release.sh --bump <patch|minor|major>" >&2
    exit 2
  fi
  local changes=""
  local last_tag=""
  last_tag="$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || true)"
  if [ -n "$last_tag" ]; then
    changes="$(collect_effective_changes "$last_tag")"
    if [ -z "$changes" ]; then
      echo "  NO_EFFECTIVE_CHANGES: no code/config changes since $last_tag; refusing to bump VERSION." >&2
      exit 1
    fi
  fi
  local next_ver=""
  next_ver="$(node -e '
    const [cur, kind] = process.argv.slice(1);
    const parts = cur.trim().replace(/^v/, "").split(".").map(n => parseInt(n, 10) || 0);
    while (parts.length < 3) parts.push(0);
    if (kind === "major") { parts[0]++; parts[1] = 0; parts[2] = 0; }
    else if (kind === "minor") { parts[1]++; parts[2] = 0; }
    else if (kind === "patch") { parts[2]++; }
    else { console.error("Invalid bump kind: " + kind); process.exit(2); }
    console.log(parts.slice(0, 3).join("."));
  ' "$VERSION" "$kind")"

  printf '%s' "$next_ver" > VERSION
  node -e '
    const fs = require("fs");
    const next = process.argv[1];
    const cargo = fs.readFileSync("Cargo.toml", "utf8").replace(/(^\[workspace\.package\][\s\S]*?^version\s*=\s*")([^"]+)(")/m, `$1${next}$3`);
    fs.writeFileSync("Cargo.toml", cargo);
    const tauriPath = "src/desktop/tauri/tauri.conf.json";
    const tauri = JSON.parse(fs.readFileSync(tauriPath, "utf8"));
    tauri.version = next;
    fs.writeFileSync(tauriPath, JSON.stringify(tauri, null, 2) + "\n");
    const today = new Date().toISOString().slice(0, 10);
    const clPath = "CHANGELOG.md";
    if (fs.existsSync(clPath)) {
      const cl = fs.readFileSync(clPath, "utf8");
      if (!cl.includes(`## [${next}]`)) {
        const marker = "\n## [";
        const entry = `\n## [${next}] - ${today}\n\n- TODO: summarize changes for v${next}.\n`;
        const idx = cl.indexOf(marker);
        const updated = idx !== -1 ? cl.slice(0, idx) + entry + cl.slice(idx) : cl + entry;
        fs.writeFileSync(clPath, updated);
      }
    }
  ' "$next_ver"
  VERSION="$next_ver"
  echo "  bumped version to $VERSION (VERSION, Cargo.toml, tauri.conf.json, CHANGELOG.md)"
  check
}

do_cli() {
  echo "==> cargo build --release -p ohmyskills-cli"
  cargo build --release -p ohmyskills-cli

  local uname_s os arch ext bin_name archive_name compat_name
  uname_s="$(uname -s)"
  case "$uname_s" in
    Darwin) os="darwin"; ext="tar.gz"; bin_name="ohmyskills" ;;
    Linux)  os="linux";  ext="tar.gz"; bin_name="ohmyskills" ;;
    MINGW*|MSYS*|CYGWIN*) os="windows"; ext="zip"; bin_name="ohmyskills.exe" ;;
    *)
      os="$(printf '%s' "$uname_s" | tr '[:upper:]' '[:lower:]')"
      ext="tar.gz"
      bin_name="ohmyskills"
      ;;
  esac

  arch="$(uname -m)"
  case "$arch" in
    arm64|aarch64) arch="aarch64" ;;
    x86_64|amd64) arch="x86_64" ;;
  esac

  echo "    target/release/${bin_name} ($(target/release/${bin_name} --version | head -1))"
  mkdir -p dist/release

  if [ "$os" = "windows" ]; then
    archive_name="dist/release/ohmyskills-cli_${VERSION}_windows_${arch}.zip"
    compat_name="dist/release/ohmyskills-${arch}-pc-windows-msvc.zip"
    if command -v pwsh >/dev/null 2>&1; then
      pwsh -NoProfile -Command "Compress-Archive -Path 'target/release/${bin_name}' -DestinationPath '${archive_name}' -Force"
    elif command -v powershell.exe >/dev/null 2>&1; then
      powershell.exe -NoProfile -Command "Compress-Archive -Path 'target/release/${bin_name}' -DestinationPath '${archive_name}' -Force"
    elif command -v zip >/dev/null 2>&1; then
      (cd target/release && zip -q "../../${archive_name}" "${bin_name}")
    else
      archive_name="dist/release/ohmyskills-cli_${VERSION}_windows_${arch}.tar.gz"
      compat_name="dist/release/ohmyskills-${arch}-pc-windows-msvc.tar.gz"
      tar -C target/release -czf "$archive_name" "$bin_name"
    fi
  else
    archive_name="dist/release/ohmyskills-cli_${VERSION}_${os}_${arch}.tar.gz"
    tar -C target/release -czf "$archive_name" "$bin_name"
    if [ "$os" = "darwin" ]; then
      compat_name="dist/release/ohmyskills-${arch}-apple-darwin.tar.gz"
    else
      compat_name="dist/release/ohmyskills-${arch}-unknown-linux-gnu.tar.gz"
    fi
  fi

  cp "$archive_name" "$compat_name"
  echo "    archive: $archive_name"
}

do_desktop() {
  # The embedded frontend is ../../../dist-app, so always rebuild the desktop frontend.
  bash scripts/build-web.sh --app
  local uname_s bundles=""
  uname_s="$(uname -s)"
  case "$uname_s" in
    Darwin) bundles="app" ;;
    Linux)  bundles="deb,appimage" ;;
    MINGW*|MSYS*|CYGWIN*) bundles="nsis,msi" ;;
    *) bundles="all" ;;
  esac

  echo "==> building desktop app (src/desktop/tauri, bundles: $bundles)"
  if [ "$uname_s" = "Linux" ]; then
    export APPIMAGE_EXTRACT_AND_RUN="${APPIMAGE_EXTRACT_AND_RUN:-1}"
  fi
  if ( cd src/desktop/tauri && npx --yes @tauri-apps/cli@2 build --bundles "$bundles" --no-sign --ci ) 2>/dev/null; then
    echo "    built via tauri cli"
  else
    echo "    offline / fallback mode: compiling via cargo workspace"
    cargo build --release -p ohmyskills-desktop
    if [ "$uname_s" = "Darwin" ] && [ -d "target/release/bundle/macos/OhMySkills.app/Contents/MacOS" ]; then
      cp target/release/ohmyskills-desktop target/release/bundle/macos/OhMySkills.app/Contents/MacOS/ohmyskills-desktop
    fi
  fi
  if [ "$uname_s" = "Darwin" ] && [ -d "target/release/bundle/macos/OhMySkills.app" ]; then
    echo "==> applying ad-hoc codesign to OhMySkills.app"
    codesign --force --deep -s - target/release/bundle/macos/OhMySkills.app
    echo "    bundle: target/release/bundle/macos/OhMySkills.app"
  elif [ -d "target/release/bundle" ]; then
    echo "    bundles directory: target/release/bundle"
  else
    echo "    binary: target/release/ohmyskills-desktop"
  fi
}

do_plugin() {
  echo "==> dsh plugin"
  node integrations/dsh-plugin/build.cjs
}

do_web() {
  echo "==> web (dist-site)"
  bash scripts/build-web.sh --site
}

case "${1:---check}" in
  --check)   check ;;
  --gate)    check_release_gate ;;
  --bump)    bump_version "${2:-}" ;;
  --cli)     do_cli ;;
  --desktop) do_desktop ;;
  --plugin)  do_plugin ;;
  --web)     do_web ;;
  --all)     check_release_gate; do_web; do_plugin; do_cli; do_desktop ;;
  *) echo "usage: bash scripts/release.sh [--check|--gate|--bump <patch|minor|major>|--all|--cli|--desktop|--plugin|--web]" >&2; exit 2 ;;
esac
