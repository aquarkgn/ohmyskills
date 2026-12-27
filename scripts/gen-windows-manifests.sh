#!/bin/bash
# Generate offline Scoop JSON and Winget YAML manifest templates from SHA256SUMS.txt.
# Usage:
#   bash scripts/gen-windows-manifests.sh <version> [sha256sums_file] [output_dir]
set -euo pipefail

VER="${1:-$(tr -d '[:space:]' < VERSION)}"
VER="${VER#v}"
TAG="v${VER}"
SUMS_FILE="${2:-}"
OUT_DIR="${3:-dist-manifests}"
REPO="aquarkgn/ohmyskills"
BASE_URL="https://github.com/${REPO}/releases/download/${TAG}"

if [ -z "$SUMS_FILE" ] || [ ! -f "$SUMS_FILE" ]; then
  TMP_SUMS="$(mktemp)"
  trap 'rm -f "$TMP_SUMS"' EXIT
  curl -fsSL --retry 3 "${BASE_URL}/SHA256SUMS.txt" -o "$TMP_SUMS"
  SUMS_FILE="$TMP_SUMS"
fi

lookup_sha() {
  local asset="$1"
  awk -v a="$asset" '$2 == a || $2 == "*" a { print $1; exit }' "$SUMS_FILE"
}

X64_ASSET="ohmyskills-cli_${VER}_windows_x86_64.zip"
ARM64_ASSET="ohmyskills-cli_${VER}_windows_aarch64.zip"
X64_SHA="$(lookup_sha "$X64_ASSET")"
ARM64_SHA="$(lookup_sha "$ARM64_ASSET")"

if [ -z "$X64_SHA" ]; then
  echo "error: missing checksum for ${X64_ASSET} in ${SUMS_FILE}" >&2
  exit 1
fi

mkdir -p "${OUT_DIR}/scoop" "${OUT_DIR}/winget"

cat > "${OUT_DIR}/scoop/ohmyskills.json" <<EOF
{
  "version": "${VER}",
  "description": "Zero-backend AI Agent Skills & Rules governance CLI (MIT).",
  "homepage": "https://github.com/${REPO}",
  "license": "MIT",
  "architecture": {
    "64bit": {
      "url": "${BASE_URL}/${X64_ASSET}",
      "hash": "${X64_SHA}"
    }$(if [ -n "$ARM64_SHA" ]; then printf ',\n    "arm64": {\n      "url": "%s/%s",\n      "hash": "%s"\n    }' "$BASE_URL" "$ARM64_ASSET" "$ARM64_SHA"; fi)
  },
  "bin": "ohmyskills.exe",
  "checkver": "github",
  "autoupdate": {
    "architecture": {
      "64bit": {
        "url": "https://github.com/${REPO}/releases/download/v\$version/ohmyskills-cli_\$version_windows_x86_64.zip"
      }
    }
  }
}
EOF

cat > "${OUT_DIR}/winget/ohmyskills.ohmyskills.yaml" <<EOF
PackageIdentifier: OhMySkills.OhMySkillsCLI
PackageVersion: ${VER}
PackageName: OhMySkills CLI
Publisher: OhMySkills Contributors
License: MIT
ShortDescription: Zero-backend multi-editor AI agent skills sync, routing, and rule auditing CLI.
Installers:
  - Architecture: x64
    InstallerType: zip
    NestedInstallerType: portable
    NestedInstallerFiles:
      - RelativeFilePath: ohmyskills.exe
        PortableCommandAlias: ohmyskills
    InstallerUrl: ${BASE_URL}/${X64_ASSET}
    InstallerSha256: $(echo "$X64_SHA" | tr '[:lower:]' '[:upper:]')
$(if [ -n "$ARM64_SHA" ]; then
cat <<ARM
  - Architecture: arm64
    InstallerType: zip
    NestedInstallerType: portable
    NestedInstallerFiles:
      - RelativeFilePath: ohmyskills.exe
        PortableCommandAlias: ohmyskills
    InstallerUrl: ${BASE_URL}/${ARM64_ASSET}
    InstallerSha256: $(echo "$ARM64_SHA" | tr '[:lower:]' '[:upper:]')
ARM
fi)
ManifestType: singleton
ManifestVersion: 1.6.0
EOF

echo "Generated offline Windows manifests in ${OUT_DIR}/scoop and ${OUT_DIR}/winget"
