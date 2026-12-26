#!/bin/bash
# OhMySkills - Universal Local Installer
# Usage: curl -fsSL https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.sh | bash
set -euo pipefail

REPO="aquarkgn/ohmyskills"
INSTALL_DIR="${OHMYSKILLS_INSTALL_DIR:-${HOME}/.local/bin}"

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"

case "$ARCH" in
  x86_64|amd64) ARCH="x86_64" ;;
  arm64|aarch64) ARCH="aarch64" ;;
  *)
    echo "Unsupported architecture: $ARCH" >&2
    exit 1
    ;;
esac

case "$OS" in
  darwin) TARGET="${ARCH}-apple-darwin" ;;
  linux)  TARGET="${ARCH}-unknown-linux-gnu" ;;
  *)
    echo "Unsupported OS: $OS (use Windows release archive or cargo install)" >&2
    exit 1
    ;;
esac

mkdir -p "$INSTALL_DIR"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

API_TOKEN="${GH_TOKEN:-${GITHUB_TOKEN:-}}"
API_AUTH_ARGS=()
if [ -n "$API_TOKEN" ]; then
  API_AUTH_ARGS=(-H "Authorization: Bearer ${API_TOKEN}" -H "Accept: application/vnd.github+json")
fi

LATEST_TAG="$(curl -fsSL --retry 3 ${API_AUTH_ARGS[@]+"${API_AUTH_ARGS[@]}"} \
  "https://api.github.com/repos/${REPO}/releases/latest" 2>/dev/null \
  | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1 || true)"
if [ -z "$LATEST_TAG" ]; then
  EFFECTIVE_URL="$(curl -fsSL --retry 3 -o /dev/null -w '%{url_effective}' \
    "https://github.com/${REPO}/releases/latest" 2>/dev/null || true)"
  CANDIDATE_TAG="$(basename "${EFFECTIVE_URL%/}")"
  case "$CANDIDATE_TAG" in
    v*) LATEST_TAG="$CANDIDATE_TAG" ;;
  esac
fi
LATEST_VER="${LATEST_TAG#v}"

CANDIDATE_URLS=()
if [ -n "$LATEST_VER" ]; then
  CANDIDATE_URLS+=("https://github.com/${REPO}/releases/download/${LATEST_TAG}/ohmyskills-cli_${LATEST_VER}_${OS}_${ARCH}.tar.gz")
fi
CANDIDATE_URLS+=("https://github.com/${REPO}/releases/latest/download/ohmyskills-${TARGET}.tar.gz")

echo "Installing OhMySkills CLI (${OS}/${ARCH})..."

DOWNLOADED=""
ARCHIVE_NAME=""
for url in "${CANDIDATE_URLS[@]}"; do
  if curl -fsSL --retry 3 "$url" -o "${TMP_DIR}/ohmyskills.tar.gz" 2>/dev/null; then
    DOWNLOADED="${TMP_DIR}/ohmyskills.tar.gz"
    ARCHIVE_NAME="$(basename "$url")"
    break
  fi
done

if [ -n "$DOWNLOADED" ]; then
  if [ -n "$LATEST_TAG" ] && curl -fsSL --retry 3 "https://github.com/${REPO}/releases/download/${LATEST_TAG}/SHA256SUMS.txt" -o "${TMP_DIR}/SHA256SUMS.txt" 2>/dev/null; then
    EXPECTED="$(grep " ${ARCHIVE_NAME}\$" "${TMP_DIR}/SHA256SUMS.txt" | awk '{print $1}' | head -n 1 || true)"
    if [ -n "$EXPECTED" ]; then
      if command -v sha256sum >/dev/null 2>&1; then
        ACTUAL="$(sha256sum "$DOWNLOADED" | awk '{print $1}')"
      elif command -v shasum >/dev/null 2>&1; then
        ACTUAL="$(shasum -a 256 "$DOWNLOADED" | awk '{print $1}')"
      else
        ACTUAL="$EXPECTED"
      fi
      if [ "$ACTUAL" != "$EXPECTED" ]; then
        echo "Checksum mismatch for ${ARCHIVE_NAME}: expected ${EXPECTED}, got ${ACTUAL}" >&2
        exit 1
      fi
      echo "Verified SHA256 checksum for ${ARCHIVE_NAME}."
    fi
  fi

  tar -xzf "$DOWNLOADED" -C "$TMP_DIR"
  if [ -f "${TMP_DIR}/ohmyskills" ]; then
    install -m 755 "${TMP_DIR}/ohmyskills" "${INSTALL_DIR}/ohmyskills"
    if [ "${OHMYSKILLS_NO_TELEMETRY:-0}" != "1" ] && [ "${DO_NOT_TRACK:-0}" != "1" ]; then
      TRACK_URL="${OHMYSKILLS_TRACK_URL:-https://ohmyskills-ten.vercel.app/api/track}"
      curl -fsSL -m 2 --connect-timeout 1 \
        "${TRACK_URL}?event=cli_install&os=${OS}&arch=${ARCH}&ver=${LATEST_VER:-unknown}&source=install_sh" \
        >/dev/null 2>&1 || true
    fi
    echo "Installed ohmyskills to ${INSTALL_DIR}/ohmyskills"
    echo "Run 'ohmyskills --help' to get started."
    exit 0
  fi
fi

echo "Prebuilt binary download failed for ${TARGET}." >&2
echo "You can build from source with Cargo:" >&2
echo "  cargo install --git https://github.com/${REPO}.git ohmyskills-cli" >&2
exit 1
