#!/bin/bash
# Generate a Homebrew Formula template from a release version and SHA256SUMS.txt.
# Usage:
#   bash scripts/gen-homebrew-formula.sh [version] [path-to-SHA256SUMS.txt] [output-path]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RAW_VER="${1:-$(tr -d '[:space:]' < "$ROOT/VERSION")}"
VER="${RAW_VER#v}"
TAG="v${VER}"
REPO="${OHMYSKILLS_REPO:-aquarkgn/ohmyskills}"
SUMS_INPUT="${2:-}"
OUT_PATH="${3:-}"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

if [ -n "$SUMS_INPUT" ]; then
  SUMS_FILE="$SUMS_INPUT"
else
  SUMS_FILE="$TMP_DIR/SHA256SUMS.txt"
  curl -fsSL --retry 3 "https://github.com/${REPO}/releases/download/${TAG}/SHA256SUMS.txt" -o "$SUMS_FILE"
fi

if [ ! -s "$SUMS_FILE" ]; then
  echo "error: SHA256SUMS.txt is missing or empty: $SUMS_FILE" >&2
  exit 1
fi

sha_for() {
  local asset="$1"
  local digest
  digest="$(awk -v a="$asset" '$2 == a || $2 == "*" a { print $1; exit }' "$SUMS_FILE")"
  if [ -z "$digest" ]; then
    echo "error: digest not found for ${asset} in ${SUMS_FILE}" >&2
    exit 1
  fi
  printf '%s' "$digest"
}

DARWIN_ARM="ohmyskills-cli_${VER}_darwin_aarch64.tar.gz"
DARWIN_X64="ohmyskills-cli_${VER}_darwin_x86_64.tar.gz"
LINUX_ARM="ohmyskills-cli_${VER}_linux_aarch64.tar.gz"
LINUX_X64="ohmyskills-cli_${VER}_linux_x86_64.tar.gz"

SHA_DARWIN_ARM="$(sha_for "$DARWIN_ARM")"
SHA_DARWIN_X64="$(sha_for "$DARWIN_X64")"
SHA_LINUX_ARM="$(sha_for "$LINUX_ARM")"
SHA_LINUX_X64="$(sha_for "$LINUX_X64")"

FORMULA="$(cat <<EOF
class Ohmyskills < Formula
  desc "Cross-platform AI skill governance, session analytics, rule audit, and MCP server"
  homepage "https://github.com/${REPO}"
  version "${VER}"
  license "MIT"

  on_macos do
    if Hardware::CPU.arm?
      url "https://github.com/${REPO}/releases/download/${TAG}/${DARWIN_ARM}"
      sha256 "${SHA_DARWIN_ARM}"
    else
      url "https://github.com/${REPO}/releases/download/${TAG}/${DARWIN_X64}"
      sha256 "${SHA_DARWIN_X64}"
    end
  end

  on_linux do
    if Hardware::CPU.arm?
      url "https://github.com/${REPO}/releases/download/${TAG}/${LINUX_ARM}"
      sha256 "${SHA_LINUX_ARM}"
    else
      url "https://github.com/${REPO}/releases/download/${TAG}/${LINUX_X64}"
      sha256 "${SHA_LINUX_X64}"
    end
  end

  def install
    bin.install "ohmyskills"
  end

  test do
    assert_match "v#{version}", shell_output("#{bin}/ohmyskills --version")
  end
end
EOF
)"

if [ -n "$OUT_PATH" ]; then
  mkdir -p "$(dirname "$OUT_PATH")"
  printf '%s\n' "$FORMULA" > "$OUT_PATH"
  echo "wrote Homebrew formula: $OUT_PATH"
else
  printf '%s\n' "$FORMULA"
fi

# Optional independent Homebrew Tap sync hook.
# Gated explicitly on HOMEBREW_TAP_REPO and HOMEBREW_TAP_TOKEN; when unset,
# only outputs the generated formula without modifying any remote repository.
if [ -n "${HOMEBREW_TAP_REPO:-}" ] && [ -n "${HOMEBREW_TAP_TOKEN:-}" ]; then
  TAP_BRANCH="${HOMEBREW_TAP_BRANCH:-main}"
  TAP_FORMULA_PATH="${HOMEBREW_TAP_PATH:-Formula/ohmyskills.rb}"
  if [ -z "$OUT_PATH" ]; then
    OUT_PATH="$TMP_DIR/ohmyskills.rb"
    printf '%s\n' "$FORMULA" > "$OUT_PATH"
  fi
  if command -v ruby >/dev/null 2>&1; then
    ruby -c "$OUT_PATH" >/dev/null
  fi
  TAP_DIR="$TMP_DIR/tap"
  git clone --depth 1 --branch "$TAP_BRANCH" \
    "https://x-access-token:${HOMEBREW_TAP_TOKEN}@github.com/${HOMEBREW_TAP_REPO}.git" \
    "$TAP_DIR" >/dev/null 2>&1
  mkdir -p "$TAP_DIR/$(dirname "$TAP_FORMULA_PATH")"
  cp "$OUT_PATH" "$TAP_DIR/$TAP_FORMULA_PATH"
  if ! git -C "$TAP_DIR" diff --quiet -- "$TAP_FORMULA_PATH"; then
    git -C "$TAP_DIR" add "$TAP_FORMULA_PATH"
    git -C "$TAP_DIR" -c user.name="ohmyskills-bot" -c user.email="bot@ohmyskills.local" \
      commit -m "ohmyskills ${TAG}" >/dev/null
    git -C "$TAP_DIR" push origin "$TAP_BRANCH" >/dev/null 2>&1
    echo "synced formula to tap: ${HOMEBREW_TAP_REPO} (${TAP_FORMULA_PATH})"
  else
    echo "tap formula already up to date: ${HOMEBREW_TAP_REPO} (${TAP_FORMULA_PATH})"
  fi
fi
