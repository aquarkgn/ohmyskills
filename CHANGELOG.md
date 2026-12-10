# Changelog

All notable changes to OhMySkills are documented in this file.

Versioning follows Semantic Versioning (`MAJOR.MINOR.PATCH`), with `./VERSION` as the single source of truth:
- `PATCH`: Bug fixes, UI polish, and non-breaking tweaks.
- `MINOR`: Backward-compatible features (e.g. auto-update detection, skip version).
- `MAJOR`: Breaking architecture or data contract changes.

Release rule: A new version is published only when effective source/config changes exist (`src/`, `web/`, `integrations/`, `scripts/`, `Cargo.toml`, `Cargo.lock`, `install.sh`) since the last `v*` tag.

## [0.2.0] - 2026-11-09

- Initial unified Rust CLI (`ohmyskills`), Core engine (`ohmyskills-core`), and Tauri 2 desktop workbench (`OhMySkills.app`).
