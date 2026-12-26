# OhMySkills VS Code / Cursor Extension

Lightweight, zero-backend extension compatible with VS Code and Cursor (`engines.vscode >= 1.85.0`).
All rule parsing, private skill source inspection, and router compilation are delegated to the local
`ohmyskills` CLI via `execFile` (no shell interpolation, strict timeouts, abort support).

## Prerequisites

Install the `ohmyskills` CLI locally (`PATH` or `~/.local/bin/ohmyskills`), or configure
`ohmyskills.binaryPath` in workspace/user settings.

## Features

- Real-time workspace rule diagnostics (`SKILL.md`, `*.mdc`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.windsurfrules`, `.clinerules`).
- Maps all 8 built-in `ohmyskills` rule codes plus `SOURCE_LOCK_DRIFT` to VS Code `DiagnosticCollection` with line-level navigation.
- Activity Bar sidebar (`OhMySkills`) displaying Health Grade, rule count, estimated token savings, and private source/drift counts under strict CSP (`script-src-attr 'none'`).
- Commands: Refresh Rule Diagnostics, Compile Meta-Router, Inspect Private Skill Sources, Check Skill Sync Diff, Open Desktop Workbench.

## Local Build & Package

```bash
cd integrations/vscode-extension
npm ci
npm run compile
npm test
```

Or build the offline `.vsix` bundle from repository root:

```bash
bash scripts/build-vscode-ext.sh
```
