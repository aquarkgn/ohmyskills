# OhMySkills ⚡

> **The MIT-licensed local control plane for multi-editor AI Agent skills, context, and security.**
> Privacy-first and zero-backend. Manage one canonical skill library, sync across Cursor, Claude Code, Codex, Antigravity (plus 40+ targets), audit project rules with fail-closed security gates, route skills on demand, and inspect verified cross-editor session timelines in one Tauri desktop workbench & Rust CLI.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Open Source](https://img.shields.io/badge/Open--Source-MIT-blue.svg)](LICENSE)
[![Zero Backend](https://img.shields.io/badge/Zero--Backend-100%25%20Client--Side-green.svg)](https://github.com/aquarkgn/ohmyskills)
[![Privacy First](https://img.shields.io/badge/Privacy-100%25%20Local-indigo.svg)](https://github.com/aquarkgn/ohmyskills)

![OhMySkills desktop workbench demo](docs/assets/demo.gif)

### ⚡ One-line install

macOS / Linux:
```bash
curl -fsSL https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.sh | bash
```

Windows (PowerShell):
```powershell
irm https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.ps1 | iex
```

> **License**: Open-source under the [MIT License](LICENSE). Free for personal, academic, and commercial use.

---

## 🌟 Why OhMySkills?

As AI coding workflows evolve from simple prompts to dozens of `.cursor/rules/*.mdc`, `SKILL.md`, and custom instructions, developers hit a critical bottleneck:

1. **Context Window Pollution**: Loading 30+ static rules on every turn wastes 3,000 ~ 6,000 tokens per message, slows down model responses, and increases hallucinations.
2. **Rules Collision & Drift**: Outdated or conflicting directives confuse the LLM (e.g. one rule dictates Next.js Pages router, while another dictates App router).
3. **Forgotten Capabilities**: Developers collect dozens of great skills but forget they exist or don't know the exact trigger phrases to activate them.

**OhMySkills** turns chaotic rules into an organized, high-performance modular ecosystem, with four coexisting surfaces that share one Rust core.

| Pain Point | What OhMySkills Does | Instant Command / Surface |
| :--- | :--- | :--- |
| **3,000 ~ 6,000 tokens wasted per turn** | Audits `.cursor/rules/*.mdc`, `CLAUDE.md`, and `AGENTS.md` (A~F grade, SARIF 2.1.0) and compiles a lean Meta-Router | `ohmyskills audit .` / `ohmyskills compile` |
| **Skills & private sources out of sync** | Syncs canonical skills via absolute symlinks (with backups) and governs private registries with lockfile drift/conflict checks | `ohmyskills sync --dry-run` / `ohmyskills source status` |
| **Unverified prompts & scattered sessions** | Enforces fail-closed security scanning (`skill check`), indexes verified local session logs (10 scanners; Cursor/CodeBuddy log sampling pending), and routes skills on demand | `ohmyskills route "<intent>"` / `ohmyskills open` |

> **100% Local & Privacy-First**: The CLI binary and desktop workbench run 100% locally with zero cloud backend and zero telemetry, open-source under the MIT License. Only `install.sh` sends a single anonymous install ping (`os`, `arch`, `version`) after setup succeeds, which can be disabled with `OHMYSKILLS_NO_TELEMETRY=1` or `DO_NOT_TRACK=1`.

<!-- Optional: replace with a 15-second terminal + workbench demo GIF once recorded -->
<!-- ![OhMySkills Demo](docs/assets/demo.gif) -->

---

## 🚀 Key Features

- **🔄 Cross-Editor Skill Library Sync (`ohmyskills sync`)**: Maintain one canonical skill library and converge absolute symlinks across **Cursor**, **Claude Code**, **Codex**, and **Antigravity** (plus optional targets via `--only`), with automatic backups and conflict protection.
- **📊 Multi-Editor Session Analytics (10 Verified Scanners)**: Incrementally parses local session logs across Antigravity, Claude Code, Codex, Copilot, DeepSeek, Doubao/DoubaoWork, OpenCode, Qoder, QwenWorkCN, and WorkBuddy (`~/.ohmyskills/scan_cache.json` -> `~/.ohmyskills/analytics.json`, `ohmyskills scan [--full]`). Cursor and CodeBuddy symlink sync are verified; their session-log scanners remain pending real sample libraries.
- **🧭 On-Demand Skill Routing (`ohmyskills route`)**: Ranks skills in milliseconds with history-weighted scoring so you always find the right capability without loading monolithic prompts.
- **🩺 Project Rule Audit & Meta-Router (`ohmyskills audit` / `compile` & Desktop Rule Audit Tab)**: Scans project `.cursor/rules/*.mdc`, `CLAUDE.md`, and `AGENTS.md` to quantify per-turn token waste (A~F grade) and compile lean dynamic Meta-Router prompts.
- **📦 Project-Level Rule Export (`ohmyskills export`)**: Exports canonical skills into project-scoped rule files for `project_export` / `rule_file` targets (`devin`, `tabnine`, `replit`, `bolt`, `v0`, etc.) without writing into your home directory (`--dry-run` supported).
- **🧩 Optional DSH Plugin**: An in-composer OhMySkills router panel for DeepSeek Harness (`integrations/dsh-plugin/`).

---

## 🗂️ Repository Layout

| Path | What lives there |
| :--- | :--- |
| `web/landing/` | Public landing page (`index.html`) deployed to Vercel |
| `web/app/` | Workbench source template (`app.html`, Tailwind config/input); built into `dist-app/` and embedded by `OhMySkills.app` (`ohmyskills open`) |
| `web/shared/` | Shared browser modules: parser, doctor, router, i18n, registries, editors, analytics |
| `web/seo/` | Site data builder: page templates (`build-seo-pages.js`) and the stack/concept catalog (`stack-data.js`) |
| `src/site/` | Site shell for the data site: local stylesheet, Tailwind bootstrap, page shell inputs |
| `web/assets/` | Logos, favicons, editor icons |
| `src/crates/` | Rust workspace: `ohmyskills-core` (engine) and `ohmyskills-cli` (the `ohmyskills` binary) |
| `src/desktop/` | Tauri desktop workbench |
| `integrations/dsh-plugin/` | DeepSeek Harness client plugin (source, snapshot, build) |
| `data/` | Publishable metadata (`editors.json`, `registry.json`, `sponsor.json`) |
| `scripts/` | `build-web.sh`, `release.sh`, `install-dsh-plugin.sh` |
| `docs/` | Project overview, roadmap, deployment guide |
| `tests/fixtures/` | Sample rules used by the engine tests |

### Separated Build Artifacts (`dist-site/` & `dist-app/`)

`bash scripts/build-web.sh` produces two physically separated outputs:

- `dist-site/` (`--site`): Public landing page (`index.html`), SEO rule directory (`directory.html`, `rules/<slug>/index.html`), `sitemap.xml`, `robots.txt`, and `llms.txt` for Vercel.
- `dist-app/` (`--app`): Offline-ready desktop workbench (`app.html` + shared scripts & local assets) embedded by Tauri (`src/desktop/tauri/tauri.conf.json`).

Generated output (`dist-site/`, `dist-app/`, `dist/`, `rules/`, `sitemap.xml`, `robots.txt`, `target/`, `changelog/`) is never committed. Runtime user data (`analytics.json`, `history.json`, `registry.json`) lives in `~/.ohmyskills/`, not in this repository.

---

## 🛠️ Quick Start

### One-Line Terminal Install

macOS / Linux:
```bash
curl -fsSL https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.sh | bash
```

Windows (PowerShell):
```powershell
irm https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.ps1 | iex
```

### Build the Web & Desktop App

```bash
bash scripts/build-web.sh                 # builds dist-site/ and dist-app/
python3 -m http.server 39090 -d dist-site # preview landing & SEO directory
bash scripts/release.sh --desktop         # bundle OhMySkills.app from dist-app/
```

### Build the CLI

```bash
cargo build --release -p ohmyskills-cli
./target/release/ohmyskills scan
./target/release/ohmyskills audit tests/fixtures/rules
```

### Install the DSH Plugin

```bash
bash scripts/install-dsh-plugin.sh
```

### Sync Skills to Editor Global Directories

The skill library is the single source of truth; every editor keeps one absolute
symlink per skill in its own global directory. `ohmyskills sync` converges the four
default mainstream targets (and supports optional targets via `--only` or `--only all`):

| Target | Global skill directory | Mode |
| :--- | :--- | :--- |
| Cursor | `~/.cursor/skills/` | Default |
| Claude | `~/.claude/skills/` | Default |
| Codex | `~/.codex/skills/` | Default |
| Antigravity | `~/.gemini/config/skills/` | Default |
| Copilot / DSH / Qoder / Others | `~/.copilot/skills/`, `~/.agents/skills/`, etc. | Optional (`--only`) |

```bash
ohmyskills sync --dry-run                  # preview only, writes nothing
ohmyskills sync                            # links repaired/created, report in ~/.ohmyskills/sync_report.json
ohmyskills sync --only codex,claude        # limit to selected targets
```

Sources are `~/Skills/catalog`, `~/Skills` and `~/.agents/skills` (first
occurrence wins). Solid directories already present in a target are treated as
independent installs and never overwritten; stale or wrongly-pointing symlinks
are backed up under `~/.ohmyskills/backups/` before being rebuilt;
platform-managed skills (`kymo-*`) only fill missing targets so a platform
registration is never replaced by the library copy. `ohmyskills doctor` prints
the per-target coverage.

### Check Versions

`VERSION` at the repository root is the single source of truth; `bash scripts/release.sh --check` verifies every manifest agrees with it.

---

## 📄 License

OhMySkills is open-source software licensed under the [MIT License](LICENSE).

- **Permissive & Free**: Free to use, modify, distribute, and use commercially without restriction, subject to keeping the copyright and license notice.
