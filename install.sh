#!/bin/bash
# OhMySkills - Universal Local Installer
# Usage: curl -fsSL https://ohmyskills.dev/install.sh | bash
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

ARCHIVE_URL="https://github.com/${REPO}/releases/latest/download/ohmyskills-${TARGET}.tar.gz"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Installing OhMySkills CLI (${TARGET})..."

if curl -fsSL "$ARCHIVE_URL" -o "${TMP_DIR}/ohmyskills.tar.gz"; then
  tar -xzf "${TMP_DIR}/ohmyskills.tar.gz" -C "$TMP_DIR"
  if [ -f "${TMP_DIR}/ohmyskills" ]; then
    install -m 755 "${TMP_DIR}/ohmyskills" "${INSTALL_DIR}/ohmyskills"
    echo "Installed ohmyskills to ${INSTALL_DIR}/ohmyskills"
    echo "Run 'ohmyskills --help' to get started."
    exit 0
  fi
fi

echo "Prebuilt binary download failed for ${TARGET}." >&2
echo "You can build from source with Cargo:" >&2
echo "  cargo install --git https://github.com/${REPO}.git ohmyskills-cli" >&2
exit 1
