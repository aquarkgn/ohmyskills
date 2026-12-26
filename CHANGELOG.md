# Changelog

All notable changes to OhMySkills are documented in this file.

Versioning follows Semantic Versioning (`MAJOR.MINOR.PATCH`), with `./VERSION` as the single source of truth:
- `PATCH`: Bug fixes, UI polish, and non-breaking tweaks.
- `MINOR`: Backward-compatible features (e.g. auto-update detection, skip version).
- `MAJOR`: Breaking architecture or data contract changes.

Release rule: A new version is published only when effective source/config changes exist (`src/`, `web/`, `integrations/`, `scripts/`, `Cargo.toml`, `Cargo.lock`, `install.sh`) since the last `v*` tag.

## [0.5.7] - 2026-12-26

- Converge `release.yml` macOS build matrix (`.github/workflows/release.yml`): consolidate 2 macOS CLI jobs and 3 macOS desktop jobs into 1 `build-cli` (`darwin/all`) and 1 `build-desktop` (`darwin/all`) runner building sequentially with warm cache, reducing peak concurrent hosted macOS runners from 5 to 2 while preserving all 57 release assets and 7/7 signed `latest.json` platforms.
- Unify rule discovery scope in `ohmyskills-core` (`src/crates/ohmyskills-core/src/{doctor,lib}.rs`, `src/crates/ohmyskills-cli/src/main.rs`, `src/desktop/tauri/src/commands/workbench.rs`): centralize `collect_rule_files` / `collect_rule_files_with_options` / `is_rule_file_candidate` to focus audits on AI rule/skill files (`*.mdc`, `SKILL.md`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, recognized AI rule dirs) instead of ordinary docs like `README.md`/`CHANGELOG.md`/`docs/*.md`; add `--all-md` CLI flag to restore scanning all `.md` files when desired.
- Eliminate remaining inline event attributes on the public site (`web/landing/{index,changelog}.html`, `scripts/build-web.sh`, `tests/web/csp-and-events.test.mjs`): copy `web/shared/events.js` into `dist-site/events.js` and migrate all 25 `onclick=` handlers (23 in `index.html`, 2 in `changelog.html`) to `data-oms-on-click`, bringing verified delegated specs to 192 with runtime dispatch tests for `toggleFaq` and `I18n.setLanguage`.
- Add client-side Ed25519/Minisign updater signature verification (`src/desktop/tauri/Cargo.toml`, `src/desktop/tauri/src/commands/updater.rs`, `src/desktop/tauri/src/lib.rs`, `web/shared/bridge.js`, `web/shared/views/updater.js`): verify downloaded auto-update packages against the embedded `plugins.updater.pubkey` using streaming `minisign-verify` (`0.3.2`) before extraction/installation, deleting any file that fails download, parsing, or signature verification and enforcing signed-asset policies on `.app.tar.gz`, `.AppImage`, `.deb`, `.rpm`, `-setup.exe`, and `.msi`.

## [0.5.6] - 2026-12-26

- Complete `T07` CSP hardening (`web/shared/events.js`, `web/app/app.html`, `web/shared/{audit,analytics,editors}.js`, `web/shared/views/*.js`, `src/desktop/tauri/tauri.conf.json`, `scripts/build-web.sh`, `tests/web/{csp-and-events,analytics-helpers}.test.mjs`): migrate all 167 inline `on*=` event attributes to a zero-`eval` delegated event dispatcher (`data-oms-on-*`) and delegated editor image fallback; tighten Tauri CSP from `script-src-attr 'unsafe-inline'` to `script-src-attr 'none'`; verify zero `securitypolicyviolation` events inside real macOS `WKWebView` across all core views.
- Complete `T10` tray menu, v0.5 screenshots, and landing showcase (`src/desktop/tauri/src/{lib,screenshot}.rs`, `scripts/{capture-screenshots.sh,screenshot-demo-seed.mjs}`, `web/assets/screenshots/**`, `web/landing/index.html`, `web/shared/i18n.js`): expand opt-in `tray` menu with Spotlight and incremental scan actions; add automated Rule Audit capture and real `WKWebView` CSP probe to `screenshot.rs`; regenerate EN/ZH 5-view screenshots and `demo-workflow.gif` (including Rule Audit); add the `Rule Audit` showcase tab and bump `SHOWCASE_ASSET_VERSION` to `0.5.6`.
- Fix `window.I18n` exposure in `web/shared/i18n.js` so `audit.js` and `editors.js` properly follow English/Chinese language switching in desktop and browser environments (caught during visual screenshot verification).
- Upgrade GitHub Actions to native Node 24 runtimes and close out `v0.5.x` docs (`.github/workflows/{ci,release,stats-archive}.yml`, `.github/actions/audit/action.yml`, `docs/{PROJECT_PLAN,DEPLOY}.md`): migrate `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, `actions/download-artifact@v8`, and `softprops/action-gh-release@v3` to eliminate Node 20 deprecation warnings; add optional `GH_TOKEN` auth, `--retry 3`, and redirect fallback in `.github/actions/audit/action.yml`; sync `PROJECT_PLAN.md` and `DEPLOY.md` to `v0.5.6` (retaining `cursor`/`codebuddy` scanners as unverified until real local samples exist).

## [0.5.5] - 2026-12-26

- Harden release verification and installer resilience (`.github/workflows/release.yml`, `install.sh`, `scripts/gen-homebrew-formula.sh`): authenticate `releases/latest` API checks with `GH_TOKEN`/`github.token` and `--retry 3` in `verify-published-release` (failing loudly instead of silently skipping `install.sh` on anonymous `403`); validate generated Homebrew Formula syntax against published `SHA256SUMS.txt` during release verification; support optional `GH_TOKEN`/`GITHUB_TOKEN` auth headers, `--retry 3`, and a zero-rate-limit `releases/latest` HTTP redirect fallback in `install.sh` so `SHA256SUMS.txt` checksum verification is preserved.
- Update `v0.5.5` version references in `web/landing/index.html` and `docs/DEPLOY.md`.

## [0.5.4] - 2026-12-26

- Add Tauri updater configuration for signed artifacts (`src/desktop/tauri/tauri.conf.json`, `.github/workflows/release.yml`): add `plugins.updater.pubkey` and GitHub Releases `latest.json` endpoint so `createUpdaterArtifacts: true` builds cleanly across Linux, Windows, and macOS; re-sign macOS `.app.tar.gz` archives if ad-hoc re-signing re-tars the bundle; assert every platform in `latest.json` carries a signature when `TAURI_SIGNING_PRIVATE_KEY` is configured.
- Fix Windows desktop compilation and CLI verification regressions (`src/desktop/tauri/src/commands/{jump,scan,workbench,updater}.rs`, `src/crates/ohmyskills-core/src/scanner/copilot.rs`, `.github/workflows/release.yml`): restore `#[cfg(target_os = "windows")]` imports for `hide_console_window` and `resolve_platform_path` after the `T05` module split; gate unused `home` and `PathBuf` warnings on Windows; replace PowerShell array `-notlike` checks with joined `.Contains(...)` assertions in `build-cli` and `verify-published-release`.
- Update `v0.5.4` version references in `web/landing/index.html` and `docs/DEPLOY.md` (superseding unpublished `v0.5.3` tag).

## [0.5.3] - 2026-12-26

- Multi-target Meta-Router, desktop rule export, and empirical editor governance (`src/crates/ohmyskills-core/src/{router,skillsync,lib}.rs`, `src/desktop/tauri/src/commands/workbench.rs`, `web/shared/{bridge,audit,i18n}.js`, `data/editors.json`, `src/crates/ohmyskills-cli/src/main.rs`): add `ROUTER_TARGETS` with `codex`, `windsurf`, and `cline` targets plus aliases (and path output for `copilot`); switch desktop `audit_directory` to `diagnose_skills_in_dir` across all 7 targets; add `list_export_targets` and `export_project_rules_cmd` with dry-run-first desktop UI; record empirical `last_verified_at`/`evidence` fields (promoting `gemini-cli` to verified on macOS), warn on unverified `sync` targets, and add `ohmyskills doctor --editors`.
- Real session scanners, modular refactoring, stdio MCP server, and skill lifecycle (`src/crates/ohmyskills-core/src/{security.rs,scanner/{copilot,deepseek,doubao/*,mod.rs}}`, `src/desktop/tauri/src/{lib.rs,commands/*}`, `src/crates/ohmyskills-cli/src/{mcp,server,main}.rs`, `web/shared/{analytics.js,views/*}`): add read-only streaming scanners for VS Code Copilot JSONL and DeepSeek Harness `.jsonl.zstd` sessions and bump `SCAN_CACHE_SCHEMA_VERSION` to `4` (keeping `cursor`/`codebuddy` unverified until local samples exist); split `doubao.rs`, `tauri/src/lib.rs`, and `analytics.js` cleanly with zero behavioral change; add portless stdio JSON-RPC 2.0 `ohmyskills mcp` (5 tools) and `mcp config --target`; add `security.rs` and `ohmyskills skill init|diff|check` (redacted secret, dangerous shell, and prompt-injection checks).
- Distribution tooling, optional tray, landing refresh, and end-to-end release verification (`scripts/{gen-homebrew-formula,verify-release}.sh`, `src/desktop/tauri/Cargo.toml`, `web/landing/index.html`, `docs/DEPLOY.md`, `.github/workflows/{ci,release}.yml`): add Homebrew Formula generator, opt-in `tray` Cargo feature (`OHMYSKILLS_ENABLE_TRAY=1`), updated landing/DEPLOY docs, native-arch CLI smoke verification during `build-cli`, and a cross-platform `verify-published-release` job verifying live downloaded archives, `SHA256SUMS.txt`, `latest.json` signatures, `install.sh`, and full CLI/MCP commands.

## [0.5.2] - 2026-12-26

- Rule Audit engine expansion and SARIF 2.1.0 output (`src/crates/ohmyskills-core/src/{parser,doctor,lib}.rs`): add `validate_frontmatter`, `has_unclosed_frontmatter`, `extract_frontmatter_and_body`, and YAML list `globs:` parsing while keeping `parse_frontmatter` and `diagnose_skills` backward-compatible; extend `DiagnosticIssue` with optional `path` and `line` fields; add 5 diagnostic rules (`FRONTMATTER_INVALID`, `EMPTY_BODY`, `DEAD_PATH_REF`, `GLOB_CONFLICT`, `PROMPT_INJECTION_RISK`) alongside `DUPLICATE_NAME`, `MISSING_DESCRIPTION`, and `ALWAYS_APPLY_BLOAT`, plus `diagnose_skills_in_dir`, `rule_catalog`, and `format_sarif` (SARIF 2.1.0 with relative POSIX URIs).
- CLI audit gates and reusable GitHub Action (`src/crates/ohmyskills-cli/src/main.rs`, `.github/actions/audit/action.yml`, `.github/workflows/ci.yml`): extend `ohmyskills audit` with `--json`, `--format <text|json|sarif>`, `--fail-on <none|error|warning|info>`, `-h`/`--help`, directory existence validation (exit code `2`), deterministic file sorting, and `dist`/`dist-site`/`dist-app` exclusions; add composite GitHub Action with `env:`-bound inputs, optional `binary-path` or `SHA256SUMS.txt`-verified release download, and `sarif-file`/`exit-code` outputs; run the fixture SARIF gate in CI (`rust-tests`).

## [0.5.1] - 2026-12-25

- Release baseline hardening and SSOT validator extraction (`scripts/validate-editors.js`, `scripts/build-web.sh`, `scripts/release.sh`): extract `data/editors.json` validation and primary-key subset parity check into a shared `scripts/validate-editors.js` invoked by both `build-web.sh` and `release.sh --check`; include `data/` in `effective_paths` and harden `git status --porcelain` path parsing; reject missing, empty, or default TODO placeholder entries for the active version section in `release.sh --gate`.
- CI and Release workflow hardening (`.github/workflows/ci.yml`, `.github/workflows/release.yml`, `tests/web/audit-helpers.test.mjs`, `docs/PROJECT_PLAN.md`): fix `rust-tests` CI build by compiling `dist-app/` beforehand (`f441b45`); add pure-helper, contract, and `vm`-isolated DOM state-flow tests for `web/shared/audit.js` and run them in CI; unify `release.yml` on Node 22; add optional env-gated macOS code signing and notarization hooks (`APPLE_*` with empty-var unset and temporary API key cleanup, keeping ad-hoc fallback); validate `latest.json` and generate/self-verify non-empty `SHA256SUMS.txt` without self-referencing; sync `docs/PROJECT_PLAN.md` to the v0.5 architecture, CLI commands, 8 scanners, and `v0.5.1`–`v0.5.10` roadmap.

## [0.5.0] - 2026-12-25

- SSOT alignment, security hardening, and CI gate (`web/shared/editors.js`, `scripts/build-web.sh`, `src/desktop/tauri/tauri.conf.json`, `web/app/app.html`, `src/crates/ohmyskills-cli/src/server.rs`, `.github/workflows/ci.yml`, `README.md`, `docs/PROJECT_INFO.md`): align `editors.js` primary keys to `data/editors.json` hyphenated IDs (44 editors, 61 unique aliases, 100% parity check + `dist-site/data/editors.json` copy); replace `"csp": null` with an explicit baseline CSP and remove the `unpkg.com` fallback script so `dist-app/app.html` stays 100% offline; enforce a local/Tauri CORS origin allowlist (`OHMYSKILLS_CORS_ORIGINS` supported) in `server.rs` returning `403` for disallowed cross-origin `POST /record`; add CI workflow running `release.sh --check`, `build-web.sh --all`, Node tests, and `cargo test --workspace`; update stale `Cloudflare Pages` and 4-editor scan wording to Vercel and current scanner coverage.
- Incremental scan cache and analytics storage slimming (`src/crates/ohmyskills-core/src/models.rs`, `src/crates/ohmyskills-core/src/scanner/mod.rs`, `src/crates/ohmyskills-cli/src/main.rs`, `web/shared/analytics.js`): introduce schema-versioned `~/.ohmyskills/scan_cache.json` fingerprinting with `ohmyskills scan --full` override; stop duplicating `recent_invocations` in `analytics.json` (keeping `#[serde(default)]` deserialization compatibility) and derive view lists from `sessions_tree` via `getEffectiveInvocations()`. Verified locally: `~/.ohmyskills/analytics.json` shrank from `10,691,977` to `8,031,206` bytes (-24.9%, even after adding OpenCode sessions), and incremental scan completed in `1113 ms` vs `6291 ms` full scan.
- Rule Audit UI, `project_export`, and OpenCode scanner (`web/app/app.html`, `web/shared/audit.js`, `web/shared/i18n.js`, `web/app/tailwind.config.js`, `web/assets/app.tailwind.css`, `src/crates/ohmyskills-core/src/skillsync.rs`, `src/crates/ohmyskills-core/src/scanner/opencode.rs`, `src/crates/ohmyskills-cli/src/main.rs`): add desktop `#tab-view-audit` view with A~F health grading, issue diagnostics, and `cursor`/`claude`/`antigravity` Meta-Router preview/copy (including `zh` `app.nav.audit` label); implement `ohmyskills export --target <id> [--project <dir>] [--dry-run]` for `devin`, `tabnine`, `replit`, `bolt`, and `v0` without writing to home directories; add `opencode.rs` pushing `json_extract` into read-only SQLite queries (verified 66 sessions / 299 invocations locally).
- Cross-assistant session jump, Doubao source attribution & Codex rollout fix (`src/desktop/tauri/src/lib.rs`, `src/crates/ohmyskills-core/src/models.rs`, `src/crates/ohmyskills-core/src/scanner/{mod,doubao,antigravity,claude,codex,qoder,qwenworkcn,workbuddy}.rs`, `web/shared/bridge.js`, `web/shared/analytics.js`, `tests/web/analytics-helpers.test.mjs`): add optional `source_app` field to `SessionInvocation` and `SessionGroup` so Doubao vs. DoubaoWork sessions preserve source priority (merging newer timestamp and message source on tie); add Tauri command `get_jump_capabilities` and generalize `open_session_in_app` / `resolve_session_jump_plan` with strict session ID validation and tiered deep-link/browser/terminal/copy-command fallbacks; enable verified direct session deep links in both session cards and detail headers for `doubao`/`doubaowork`, `codex` (`codex://threads/<id>`), `workbuddy` (`workbuddy://chat/<id>`), and `qwenworkcn` (`qwenwork-cn://notification-click?chatId=<id>`); resolve original project `cwd` for `claude --resume` / `codex resume` and discover `~/.opencode/bin/opencode` (`--session`); expose `EngineBridge.getJumpCapabilities()`, pass `sourceApp`, add `qwenworkcn` local-only cloud-task hint, and extend `codex.rs` to parse modern `response_item` rollout messages and `session_meta` UUIDs (bumping `SCAN_CACHE_SCHEMA_VERSION` to `3`).

## [0.4.7] - 2026-12-21

- Redesign conversation history and dashboard recent session cards into a clipping-free 2-layer layout (`web/shared/analytics.js`, `tests/web/analytics-helpers.test.mjs`): extract shared `getSessionCardMeta` helper for `session_title` priority and deduplicated prompt previews; show assistant badge + title and time + turns + copy/detail actions on Row 1 (switching to compact `MM-DD HH:mm` below `lg` to prevent narrow-viewport collisions), and move skill pills (`<= 2` + `+N`) to Row 2 alongside the prompt preview; align Dashboard `最近会话活动` (`lg:col-span-5`) to the same 2-layer layout.
- Unify AI assistant ordering with hybrid usage-frequency + language-featured ranking (`compareAssistantsByUsageAndPriority` in `web/shared/analytics.js`): sort assistants with recorded usage ahead of zero-usage entries across HUD top icons, Dashboard assistant matrix, and Skills/Sessions dropdowns (`calls` for Skills, `sessions` for Sessions), falling back to installed status and `LANGUAGE_FEATURED_EDITORS` default order on ties and cold starts; widen the dropdown popover to `sm:w-[560px]`, move `主推`/installed/`CN` badges to the subtitle row to prevent name truncation, and display subtle frequency pills when `> 0`.
- Add verified Doubao & DoubaoWork native conversation deep-link jump (`src/desktop/tauri/src/lib.rs`, `web/shared/bridge.js`, `web/shared/analytics.js`, `tests/web/analytics-helpers.test.mjs`): implement Tauri command `open_session_in_app` with strict numeric `session_id` validation (`doubao://doubao-chat/chat/<id>`, `doubaowork://doubaowork-chat/chat/<id>`, web fallback `https://www.doubao.com/chat/<id>`) and macOS targeted `open -b com.bot.pc.doubao` / `com.work.pc.doubao` dispatch to avoid Link Router hijacking; expose `EngineBridge.openSessionInApp` (native command in desktop, protocol link fallback in web); add compact quick-jump icon button on Doubao cards and `在豆包打开` / `工作版` / `网页版` actions in the session detail header.

## [0.4.6] - 2026-12-20

- Fix Doubao / DoubaoWork conversation history mismatch against client sidebar (`src/crates/ohmyskills-core/src/scanner/doubao.rs`): add Chromium IndexedDB value-level Snappy envelope decompression (`\xff\x11\x02`), LevelDB WAL WriteBatch and SSTable `.ldb` KV extraction, strict `conversation_id`-anchored V8 record parsing (eliminating `skillDomainData` UI noise such as `视频生成`), `logifier-report` `meta.conversation_info` parsing (including nested JSON strings), deletion synchronization (`conversation_status == 8` / `deletedT` / `conversation_status_change_notify`), and microsecond/millisecond/second timestamp normalization without falling back to file `mtime`.

## [0.4.5] - 2026-12-20

- Fix P0 desktop startup crash (`web/shared/analytics.js`, `tests/web/analytics-helpers.test.mjs`): rename top-level `getCliUpgradeCommand` to `resolveCliUpgradeCommand` to eliminate global `window.getCliUpgradeCommand` self-recursion (`RangeError: Maximum call stack size exceeded`) that broke assistant scanning display (`本机已安装 (0)`), skills list rendering, and auto-update checks; wrap `syncSidebarUpdateUI()` in `try/catch` during `DOMContentLoaded` and add a browser-global `DOMContentLoaded` regression test.
- Fix cross-assistant real session title extraction and display (`src/crates/ohmyskills-core/src/scanner/{mod,antigravity,claude,codex}.rs`, `web/shared/analytics.js`, `web/assets/app.tailwind.css`): read Antigravity official titles from `conversation_summaries.db` via read-only immutable SQLite URI, enforce Claude title priority (`custom-title > ai-title > summary`) while discarding random 3-word `slug`s, support Codex `session_index.jsonl` exact and `rollout-*` suffix lookup, strip `<voice_instructions>`, `<talker_agent_context>`, `@image#`, and `@share-html#` noise, and sharpen session list title typography.
- Rewrite Doubao conversation history scanner (`src/crates/ohmyskills-core/src/scanner/doubao.rs`): parse plaintext `sdk_storage/log/saman_frontend_*.log` (`update_conv_info_notify` titles and deduplicated multi-turn `new_message_notify` messages), add pure Rust Snappy decompression for IndexedDB LevelDB `.ldb`/`.log` V8 records with strict `cid`/title cross-channel deduplication, and filter `confirm`/`confirm3`/short workspace draft noise.

## [0.4.4] - 2026-12-20

- Replace 4h cooldown & background polling with interaction-driven auto-update detection and forced upgrade prompt (`web/shared/analytics.js`, `web/shared/bridge.js`, `web/app/app.html`, `web/shared/i18n.js`, `tests/web/analytics-helpers.test.mjs`): check GitHub Releases on app launch and on user interactions (`mouseenter`, `pointerdown`, `keydown`, `visibilitychange`, `focus`) with a 60s in-memory throttle (including offline failure backoff) and zero background `setInterval` timers; disable WebView fetch caching (`cache: 'no-store'`) and enrich minimal release notes from `CHANGELOG.md`; automatically pop up `#updatePromptModal` whenever a newer remote release is detected (queuing behind Spotlight/Lightbox modals until closed) while keeping upgrade confirmation under user control.

## [0.4.3] - 2026-12-20

- Fix global Spotlight search modal layering, backdrop, and layout regression (`web/app/app.html`, `web/shared/analytics.js`, `web/assets/app.tailwind.css`): add explicit `#spotlightSearchModal` `z-index: 140` guard, replace invalid Tailwind v3 utility classes (`bg-*-500/12`, `py-0.2`, `w-4.5`, `h-4.5`, `p-4.5`), restore inline search input filtering on `#skillSearchInput` and `#sessionPromptSearchInput` (opening Spotlight only via `⌘K` button, sidebar entry, or `Cmd/Ctrl+K`), clean dead `onfocus` stub, and localize Spotlight footer sort hint.
- Fix Tailwind CSS build pipeline and release freshness (`scripts/build-web.sh`, `scripts/release.sh`, `tests/web/analytics-helpers.test.mjs`): resolve `tailwindcss` across global `PATH`, local npx cache, and `npx --yes tailwindcss@3.4.17` with fail-fast erroring instead of silently skipping compilation, always rebuild `dist-app/` in `do_desktop`, and add contract tests verifying compiled modal/highlight CSS classes and no inline search click hijacking.

## [0.4.2] - 2026-12-20

- Harden cross-platform (Windows/Linux/macOS) CLI, core, and desktop runtime (`src/crates/ohmyskills-core/src/{paths,catalog,parser,skillsync,scanner/*}.rs`, `src/crates/ohmyskills-cli/src/{archive,daemon/mod,server,main}.rs`, `src/desktop/tauri/src/lib.rs`, `data/editors.json`): replace hardcoded home path fallback, unify symlink/junction creation and removal, add UTF-8 safe response truncation (`append_truncated_response`), strict `parse_iso_timestamp` validation, BOM/CRLF-safe `parser::split_frontmatter`, Windows CRLF handling in `sync_rule_file_target`, backslash traversal guard in `server::record_json`, pure-Rust `sha2::Sha256` update verification, native Windows/Linux folder pickers, and Windows/Linux editor detection paths.
- Update cross-platform build/release toolchain and add Windows installer (`install.ps1`, `scripts/release.sh`, `.github/workflows/release.yml`, `README.md`): fix Linux Tauri dependencies and AppImage build env, align macOS/Windows release packaging, and support Windows PowerShell CLI installation.
- Fix Web/Desktop UI compatibility and interaction bugs (`web/shared/{analytics,bridge}.js`, `web/app/app.html`, `tests/web/analytics-helpers.test.mjs`): read `CustomDirScanDetail.matched_skills` on Scan History cards, support Windows/Unix separators via `pathBasename`, harden `escapeQuotes`/`Toast` and Node `typeof window` guards, consolidate conflicting `Cmd/Ctrl+K` and z-index-ordered `Escape` handlers (`#scanRuleAddDirModal`), and adapt CLI upgrade commands between `install.ps1` and `install.sh`.

## [0.4.1] - 2026-12-19

- Add native session scanners for Chinese AI assistants (`src/crates/ohmyskills-core/src/scanner/workbuddy.rs`, `qwenworkcn.rs`, `doubao.rs`, registered in `scanner/mod.rs`): parse WorkBuddy `~/.workbuddy/projects/*/*.jsonl` (`<user_query>`, `ai-title`, `Skill` tool calls, `@skill:` tags), QwenWorkCN SQLite `agents.db` (`chats`/`messages`/`tool-Skill`), and Doubao / DoubaoWork workspace chat artifacts plus IndexedDB `.log` V8 records; expand `SkillMeta.installed_editors` directory attribution in `catalog.rs` and `read_local_image_data_url` `allowed_roots` in `src/desktop/tauri/src/lib.rs`.
- Implement language-aware assistant prioritization (`getEditorLanguagePriority` in `web/shared/editors.js`, applied across `getAiAssistantCatalogItems`, `renderDashboardView`, and `renderGlobalHUD` in `web/shared/analytics.js`) without removing any assistants: `zh` prioritizes WorkBuddy, Doubao, QwenWorkCN, Qoder, TRAE, CodeBuddy, and Kimi CLI; `en` prioritizes Claude, Codex, Cursor, and Antigravity.
- Add a global Spotlight fuzzy search modal (`#spotlightSearchModal` in `web/app/app.html`, `Cmd/Ctrl+K` or search bar triggers) with mixed CJK/ASCII tokenization, multi-field relevance scoring (`tokenizeSearchQuery`, `scoreFieldTokens`, `searchSpotlight`), keyboard navigation, and direct jump-to-detail scrolling with `<mark>` highlighting in both `openSessionPage` (turn anchor) and `openSkillInspector`.

## [0.3.10] - 2026-12-15

- Replace runtime `tailwind.cdn.js` in the desktop app (`web/app/app.html`, `web/app/tailwind.config.js`, `web/assets/app.tailwind.css`, `scripts/build-web.sh`) with a precompiled static stylesheet (`48KB`), eliminating `MutationObserver` full-DOM re-scans and runtime PostCSS compilation freezes.
- Convert blocking Tauri I/O commands (`get_workbench_data`, `get_scan_history`, `route_skills`, `read_local_image_data_url` in `src/desktop/tauri/src/lib.rs`) to `async` with `spawn_blocking` so reading large `analytics.json` snapshots never blocks the macOS AppKit main thread.
- Scope all remaining global `lucide.createIcons()` calls to `refreshIcons(targetEl)` (`web/shared/analytics.js`, `web/app/app.html`), lazily cache per-session `_searchBlob` strings for instant session search, and defer off-tab skill filter DOM rebuilds during background scans.

## [0.3.9] - 2026-12-14

- Fix session history search click freeze (`web/shared/analytics.js`): implement safe `highlightSearchMatch` for `renderSessionTurnsHtml`, prevent `_actionStore` from clearing active UI bindings, and remove redundant global icon re-scans.
- Implement in-app auto-download, SHA256 verification, and self-restart update flow (`src/desktop/tauri/src/lib.rs`, `web/shared/bridge.js`, `web/shared/analytics.js`, `web/app/app.html`) via `install_release_update` and `update-install-progress` events.
- Fix macOS update architecture selection and damaged bundle issue (`get_platform_info`, `pickDownloadAssetForCurrentPlatform`, `.github/workflows/release.yml`): match `aarch64`/`x64` packages accurately instead of `universal`, and enforce ad-hoc `codesign` during macOS release packaging.

## [0.3.8] - 2026-12-13

- Add full English/Chinese language switching to the Tauri desktop app (`web/app/app.html`, `web/shared/i18n.js`, `web/shared/analytics.js`, `web/shared/bridge.js`) with a sidebar bottom toggle (`#langToggleBtn`) and automatic system-locale detection on first launch.
- Add `app.*` desktop dictionary entries, `ohmyskills:langchange` event hook, `data-i18n-title`/`data-i18n-aria-label` support, bilingual skill card descriptions via `SkillTranslator`, and English translations for the Quick Start guide and all 22 Common Scenarios.

## [0.3.7] - 2026-12-13

- Increase information density in the Session Detail Q&A turns list (`web/shared/analytics.js`) by disabling inline expansion and rendering compact single-line question/answer previews with click-to-open side drawer inspection.
- Redesign the right-side Q&A detail drawer (`web/app/app.html` `.skill-popover.drawer-wide`) with a wider responsive layout (`min(860px, calc(100vw - 48px))`), full user prompt + AI response sections, turn navigation (`上一轮`/`下一轮`), and horizontal-scroll-safe Markdown tables.
- Fix global `Escape` key handling so `ESC` closes the topmost open modal, lightbox, or side drawer instead of navigating back to the session list.
- Extract prompt-associated local images (`images` field in `SessionInvocation`/`SessionMessageItem`) and `task_boundary.TaskName` / `walkthrough.md` session titles in the Antigravity scanner (`src/crates/ohmyskills-core/src/scanner/antigravity.rs`), add Tauri command `read_local_image_data_url` (`src/desktop/tauri/src/lib.rs`), and support in-app lightbox zoom (`#imageLightboxModal`) plus missing/deleted image fallback UI.

## [0.3.6] - 2026-12-13

- Reposition landing page (`web/landing/index.html` and `web/shared/i18n.js`) around multi-assistant skill sync, local chat history search, built-in skill hub downloads, and zero-upload local privacy with plain-language EN/ZH copy, a new pain-points section, a 2x2 core capabilities grid, and an expanded 5-item FAQ.
- Overhaul desktop onboarding, dashboard, FAQ (`web/app/app.html`), and quickstart scenarios (`web/shared/analytics.js`) for general users: unified terminology, rewrote `GUIDE_UNIVERSAL_PROMPT_TEXT`, reorganized `GUIDE_COMMON_SCENES` into 22 prompts (`sync`, `history`, `download`, `dev`, `office`), and removed `[未实现预览]` preview tags.
- Add `session_title` field and `normalize_session_title` / `derive_session_title` helpers across Antigravity, Claude Code, Codex, and Qoder session scanners (`src/crates/ohmyskills-core/src/models.rs` and `scanner/`).
- Expand static PNG editor icon assets in `web/assets/editors/` and update `OFFICIAL_EDITOR_ICON_ASSETS` in `web/shared/editors.js`.

## [0.3.5] - 2026-12-13

- Fix `matchesEditorFilter` in Skills Catalog so selecting an AI assistant only shows skills invoked in that assistant or built-in to it, instead of showing all custom skills whenever the assistant is installed.
- Fix `EDITORS_META.qoder` mismatch (`Qoder CN` / `~/.qoder-cn/skill-usage.json` -> `Qoder 国际版` / `~/.qoder/skills`) and prioritize SSOT `editors.js` metadata in `renderSkillEditorMetaStrip`.
- Redesign Skills Catalog filter rows with responsive multi-line `flex-wrap` layout so all 7 domain tabs render completely without horizontal clipping, remove numeric count badges from selector options/triggers, and lift the `max-w-[270px]` truncation on assistant/skill trigger buttons.

## [0.3.4] - 2026-12-12

- Split Scan History into two dedicated sub-tabs ("扫描记录" and "配置规则"), enable all discovered assistant scan rules by default, and display scan titles alongside asset package change badges in each history record.
- Adopt official static editor brand icons (referencing Cockpit Tools icon asset management) in `web/assets/editors/` and `web/shared/editors.js` with offline fallback support.
- Redesign Session Detail Q&A cards with distinct background containers for questions and answers, inline compact action buttons, and a 4-line max collapsible layout for higher information density.
- Replace the redundant "会话记录 / 提示词流" tabs in Sessions History with a unified view and 6-dimension sorting selector (newest, oldest, most turns, most skills, longest prompt, longest response).
- Add inline skill auto-scan directory and rule configuration management in the Scan History view (`scan_rules.json` with global defaults, per-directory overrides, installed AI assistant skill dirs, and `include_in_auto_scan` control).
- Redesign Skills Catalog toolbar into a clean 3-row layout (search/sort/scan-dirs, AI assistant/source/single-line domain scroll, dedicated pagination row) and enforce independent pagination rows across Skills, Sessions, and Scan History.
- Unify AI assistant dropdown styling and terminology ("已探测" -> "本机已安装"), align session count badges, and upgrade the Sessions skill selector into a liquid-glass dual-line summary dropdown.
- Rebuild Dashboard around the AI Assistant dimension with assistant KPI cards, an interactive AI Assistant Panorama Matrix, and focus-linked Top Skills & Recent Sessions insights.

## [0.3.3] - 2026-12-11

- Fix transparent popover background by defining `--surface-card` and `--surface-popover` tokens in `web/app/app.html` and updating dropdown panels in `web/shared/analytics.js`.
- Reorganize Sessions toolbar layout: move the AI assistant source filter below the search bar, upgrade the skill selector to a searchable Prism-styled dropdown, and display match count and pagination on a single bottom row.
- Make associated skill badges in session lists, prompt cards, session detail headers, and turn cards clickable to jump to the Skills catalog, search for the skill, and open its inspector drawer.

## [0.3.2] - 2026-12-11

- Fix Claude Code session scanner (`claude.rs`) to extract `type == "user"` and `type == "assistant"` text responses, clean `<command-name>` / `<command-args>` tags, filter out `isMeta`/`isSidechain` noise, and avoid duplicate fallback entries from `history.jsonl`.
- Deduplicate session turns sharing the same `(timestamp, user_prompt)` in `sessions_tree` (`scanner/mod.rs`), merging multi-skill badges into a single turn card instead of rendering duplicate cards.
- Enhance conversation history formatting & interaction (`web/shared/analytics.js`): support `####` headings and horizontal rules in Markdown replies, allow clicking collapsed 3-line preview boxes directly to expand full formatted content, and render multi-skill badges cleanly.

## [0.3.1] - 2026-12-11

- Rename left sidebar menu "会话与提示词" to "对话历史" across app navigation and showcase labels.
- Add "扫描记录" sidebar menu with persisted scan history (`scan_history.json`), auto-scan policy configuration (`auto_scan_config.json`), startup/scheduled auto-scan execution, and a full Scan Detail modal (skill diffs, per-editor breakdown, custom scan dirs, warnings/errors, JSON export).
- Replace dynamic menu title/subtitle in the Topbar with a clean product brand placeholder (`OhMySkills`), reserving space for future header promotions/announcements.

## [0.2.2] - 2026-12-11

- Fix sidebar/topbar version update button (`handleSidebarUpdateClick`) failing silently due to out-of-IIFE `switchTab` reference error.
- Redesign Session Detail turns into a compact, single-layer timeline stream with `border-l-2` indicators, removing 3-level nested borders and redundant English labels.
- Redesign Quickstart (`#tab-view-guide`) into an action-first two-column compact layout with prompt copy elevated above the fold.
- Tighten workspace padding and grid gaps across Dashboard, Sessions, FAQ, and About views for higher information density.

## [0.2.1] - 2026-12-11

- Fix Tauri desktop external link handling (`open_external_url` + `EngineBridge.openExternalUrl`) so update download and GitHub links open the system browser reliably.
- Improve version check feedback and session-level auto-refresh when opening the About & Updates view.
- Refactor desktop layout: fix collapsed sidebar expand button visibility, deduplicate `立即扫描`, and move theme/version/GitHub utilities to the Topbar.
- Sync landing page header scroll behavior and 44 AI assistants coverage.

## [0.2.0] - 2026-11-09

- Initial unified Rust CLI (`ohmyskills`), Core engine (`ohmyskills-core`), and Tauri 2 desktop workbench (`OhMySkills.app`).
