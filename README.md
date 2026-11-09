# OhMySkills ⚡

> **The Oh-My-Zsh for your AI Agent Skills & Cursor Rules.**  
> Zero-backend, 100% private. Audit, organize, and compile your `.cursor/rules/`, Claude Skills, Antigravity, and Copilot prompts into lean on-demand routers in seconds.

[![License: BSL 1.1](https://img.shields.io/badge/License-BSL%201.1-amber.svg)](LICENSE)
[![Zero Backend](https://img.shields.io/badge/Zero--Backend-100%25%20Client--Side-green.svg)](https://github.com/aquarkgn/ohmyskills)
[![Privacy First](https://img.shields.io/badge/Privacy-100%25%20Local-indigo.svg)](https://github.com/aquarkgn/ohmyskills)

---

## 🌟 Why OhMySkills?

As AI coding workflows evolve from simple prompts to dozens of `.cursor/rules/*.mdc`, `SKILL.md`, and custom instructions, developers hit a critical bottleneck:

1. **Context Window Pollution**: Loading 30+ static rules on every turn wastes 3,000 ~ 6,000 tokens per message, slows down model responses, and increases hallucinations.
2. **Rules Collision & Drift**: Outdated or conflicting directives confuse the LLM (e.g. one rule dictates Next.js Pages router, while another dictates App router).
3. **Forgotten Capabilities**: Developers collect dozens of great skills but forget they exist or don't know the exact trigger phrases to activate them.

**OhMySkills** is the browser-based, client-side workbench that transforms chaotic rules into an organized, high-performance modular ecosystem.

---

## 🚀 Key Features

- **🛡️ 100% Client-Side Privacy**: Built with browser-native File System Access API. Your proprietary code standards and sensitive prompts never leave your machine.
- **🩺 Skill Doctor & Token Linter**: Scans your rule directory in milliseconds. Identifies syntax flaws, broken links, duplicate identifiers, and quantifies your per-turn token waste with an actionable health grade (A~F).
- **🔀 Multi-Platform Meta-Router Compiler**: Compiles 50+ monolithic rules into 1 lightweight dynamic router prompt tailored for **Cursor** (`.cursor/rules/*.mdc`), **Claude Code** (`CLAUDE.md`), **Antigravity / Windsurf** (`AGENTS.md`), and **GitHub Copilot** (`copilot-instructions.md`).
- **📝 In-Place AST Inspector & Live Editor**: Inspect full prompt instructions, edit frontmatter properties (globs, triggers, alwaysApply) with live token estimation, and re-audit on the fly.
- **🔄 Direct Local Disk Sync**: Connect directly to your local project folder via native directory write handles to persist Auto-Fix optimizations back to disk without manual ZIP re-extraction.
- **📦 Universal ZIP & Standalone HTML Export**: Download standardized bundle archives or export a self-contained portable HTML dashboard to share across your engineering team.

---

## 🛠️ Quick Start

### One-Line Terminal Install

```bash
curl -fsSL https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.sh | bash
```

### Local Workbench Preview

No Node.js or `npm install` needed! Pure static assets:

```bash
cd /Users/mac/Project/OhMySkills
python3 -m http.server 39090
# Open http://localhost:39090 in your browser
```

---

## 📄 License & Commercial Terms

OhMySkills is licensed under the [Business Source License 1.1 (BSL 1.1)](LICENSE).

- **100% Free for Personal & Internal Use**: Free forever for individual developers, research, and internal engineering within organizations.
- **Non-Compete Boundary**: You may not offer OhMySkills or derivative works as a hosted commercial SaaS or competitive managed cloud service to third parties.
- **Open Conversion**: Automatically converts to Apache License 2.0 on 2030-01-01.
