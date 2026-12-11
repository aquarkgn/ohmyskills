/**
 * OhMySkills - Internationalization (i18n) Engine
 * Default Language: English ('en'). Supported: 'en', 'zh'.
 * Tone: Modern, engineering-grade, concise, privacy-first developer workbench.
 */

const I18N_TRANSLATIONS = {
  en: {
    // Page & Brand & Header
    "page.title": "OhMySkills — AI Agent Skills & Rules Governance Workbench",
    "brand.open_source": "Open Source",
    "brand.badge": "100% Free & BSL 1.1 Licensed",
    "brand.tagline": "AI Skills & Rules Governance Workbench • Zero-Backend & 100% Private",
    "nav.features": "Features",
    "nav.showcase": "Showcase",
    "nav.demos": "Demos",
    "nav.directory": "Rules Directory",
    "nav.architecture": "Workflow",
    "nav.install": "Download App",
    "nav.workbench": "Desktop Workbench",
    "nav.desktop": "Desktop App",
    "nav.registries": "Skill Registry",
    "nav.download": "Download",
    "nav.story": "Workflow",
    "nav.faq": "FAQ",
    "nav.changelog": "Changelog",
    "nav.btn_demo": "Load 10x Stack Demo",
    "nav.btn_download": "Download App",
    "nav.btn_open_app": "Open Desktop App",

    // Hero Section
    "hero.badge_private": "Native Desktop App • 100% Local",
    "hero.badge_free": "Forever Free • BSL 1.1",
    "hero.badge_zero_config": "Zero Backend • 0 Data Ingress",
    "hero.title_part1": "One Desktop Hub for",
    "hero.title_gradient": "All Your AI Agent Skills.",
    "hero.subtitle": "A native Tauri desktop workbench & Rust CLI for macOS, Windows, and Linux. Auto-detect and symlink-sync one canonical skill library across 32 vendors & 44 AI editors, parse local session logs for Antigravity, Claude Code, Codex & Qoder, and reuse proven prompts—100% locally.",
    "hero.desktop_console_title": "Native Desktop Installer • Auto-Detected Platform",
    "hero.btn_download_os": "Download for {os}",
    "hero.detected_hint": "Detected: {device} • {version} • Choose other systems",
    "hero.cta_preview_ui": "Preview Desktop UI",
    "hero.cta_all_platforms": "All Platforms & Architectures",
    "hero.cta_download_desktop": "Download Desktop App",
    "hero.cta_directory": "Browse Rules Directory",
    "hero.cta_demo": "Load Production Demo (Instant Health Check)",
    "hero.cta_drag": "Drop Local Project Folder",
    "hero.terminal_title": "Native Desktop Installer",
    "hero.copy": "Copy",
    "hero.copied": "Copied!",
    "hero.editors_bar_title": "AUTO-DETECTS 32 VENDORS & 44 AI ASSISTANTS OUT OF THE BOX",
    "hero.editors_hint": "Auto-synced by desktop client • Click to jump to download",

    // Desktop Showcase
    "showcase.kicker": "DESKTOP WORKBENCH PREVIEW",
    "showcase.title_html": "INSIDE THE <span class=\"text-[#d1fe17]\">LIQUID GLASS</span> WORKBENCH",
    "showcase.subtitle": "Real screenshots from the OhMySkills desktop client—manage your skill catalog, monitor 44 AI editor environments, and trace session prompts in one place.",
    "showcase.tab_dashboard": "Overview Dashboard",
    "showcase.tab_skills": "Skills Catalog",
    "showcase.tab_editors": "Editor Environments",
    "showcase.tab_sessions": "Sessions & Prompts",
    "showcase.win_dashboard": "OhMySkills Desktop — Overview Dashboard",
    "showcase.cap_dashboard": "KPI Metrics • Top Invoked Skills • Editor Breakdown • Recent Sessions",
    "showcase.win_skills": "OhMySkills Desktop — Skills Catalog",
    "showcase.cap_skills": "⌘K Instant Search • Built-in & Custom Filter • 6 Domains • Bilingual Specs",
    "showcase.win_editors": "OhMySkills Desktop — Editor Environments",
    "showcase.cap_editors": "32 Vendors & 44 Editors • Auto-Detect Local Paths • Symlink Sync & Usage Profile",
    "showcase.win_sessions": "OhMySkills Desktop — Sessions & Prompts",
    "showcase.cap_sessions": "Session Tree & Prompt Stream • Multi-Editor Filtering • 1-Click Prompt Reuse",

    // Features Bento
    "features.kicker": "BUILT FOR AI POWER USERS",
    "features.title": "Visual Governance, Zero Friction",
    "features.title_html": "VISUAL GOVERNANCE, <span class=\"text-[#d1fe17]\">ZERO FRICTION</span>",
    "features.subtitle": "No terminal setup required. Install the native desktop app to unify your skills, monitor editor usage, and organize prompts across every AI coding tool.",
    "features.card1_title": "Unified Skills Catalog",
    "features.card1_desc": "Manage built-in and custom skills in one searchable vault with ⌘K quick lookup, 6 domain categories, bilingual specs, and one-click prompt copy.",
    "features.card1_badge": "⌘K Search • 6 Domains • Built-in & Custom",
    "features.card2_title": "32 Vendors & 44 Editors Sync",
    "features.card2_desc": "Automatically detects installed AI assistants across macOS, Windows, and Linux. Syncs skills via clean symlinks with automatic conflict backup and repair.",
    "features.card2_badge": "Auto-Detect • Symlink Sync • Safe Backups",
    "features.card3_title": "Session & Prompt Governance",
    "features.card3_desc": "Read-only local scanner parses multi-editor session logs to rank your top invoked skills, visualize editor breakdown, and archive reusable prompt flows.",
    "features.card3_badge": "100% Local • Read-Only • Prompt Stream",

    // Demos & Interactive Showcase
    "demos.kicker": "Interactive Previews",
    "demos.title": "See OhMySkills in Action",
    "demos.subtitle": "Explore how OhMySkills gives deep multi-editor visibility, slashes token waste by 94%, and unifies cross-editor rule specifications.",
    "demos.tab_analytics": "Multi-Editor Analytics",
    "demos.tab_tokens": "Token Savings & Linting",
    "demos.tab_cross": "Cross-Editor Compiling",
    "demos.analytics_title": "Multi-Editor Local Session Log Scanner & Telemetry",
    "demos.analytics_desc": "Aggregates local invocations across Cursor, Claude Code, Codex, and Antigravity.",
    "demos.analytics_badge": "Generated locally via: <code class=\"text-purple-300 font-mono bg-cosmos-950 px-2 py-0.5 rounded border border-purple-900\">ohmyskills open</code>",
    "demos.stat1_label": "Indexed Skills",
    "demos.stat1_sub": "Canonical SSOT",
    "demos.stat2_label": "Editors Synced",
    "demos.stat2_sub": "Zero Drift",
    "demos.stat3_label": "Avg Context Saved",
    "demos.stat3_sub": "On-demand routing",
    "demos.stat4_label": "Scan Latency",
    "demos.stat4_sub": "Rust Core Engine",
    "demos.tokens_title": "Context Bloat Reduction (Eager vs. Meta-Router)",
    "demos.tokens_desc": "Stop injecting 40KB of static rules into every turn. Load only matched skills.",
    "demos.tokens_before_tag": "BEFORE • EAGER LOADING",
    "demos.tokens_before_val": "18,420 tokens / turn",
    "demos.tokens_before_desc": "Every rule file injected unconditionally across sessions, degrading reasoning accuracy.",
    "demos.tokens_after_tag": "AFTER • META-ROUTER",
    "demos.tokens_after_val": "1,120 tokens / turn",
    "demos.tokens_after_desc": "Lightweight semantic index routes directly to the exact SKILL.md needed.",
    "demos.cross_title": "Single Source of Truth -> Multi-Editor Artifacts",
    "demos.cross_desc": "Author once in Markdown, compile to native editor specifications cleanly.",

    // Workbench
    "workbench.kicker": "Live Inspection & Governance",
    "workbench.title": "AI Skill & Rule Workbench",
    "workbench.subtitle": "Drop your rule directory or connect a local folder to run continuous AST linting, token load analysis, and dynamic compilation.",
    "workbench.cache_banner": "Detected unsaved workspace from your previous session ({count} skills loaded).",
    "workbench.btn_restore_cache": "Restore Session",
    "workbench.btn_discard_cache": "Discard",
    "workbench.recent_label": "⚡ Recently Activated & Pinned:",
    "workbench.recent_empty": "No recent skills recorded yet. Click any skill card below to view details or copy prompt.",
    "workbench.drop_title": "Drag & drop your local project or .cursor/rules/ folder here",
    "workbench.drop_sub_prefix": "or",
    "workbench.drop_choose_folder": "Select Folder",
    "workbench.drop_direct_sync": "Open Folder (Direct Read/Write Sync)",
    "workbench.drop_sub_mid": "or",
    "workbench.drop_pick_files": "Pick Rule Files",
    "workbench.drop_btn_demo": "Load 10 Production-Grade Fullstack Skills",
    "workbench.autopilot_banner": "Auto-Pilot Active: Detected rule conflicts or token bloat. Click Auto-Fix to optimize directives automatically.",
    "workbench.btn_autofix": "Auto-Fix All (1-Click)",
    "workbench.btn_sync_disk": "Sync Back to Disk",
    "workbench.direct_sync_notice": "Connected directly to local disk folder",
    "workbench.synced_disk_success": "Successfully wrote {count} updated rule files directly to local disk!",
    "workbench.target_platform": "Target AI Platform:",
    "workbench.hud_health": "Health Score",
    "workbench.hud_rules_loaded": "rules loaded",
    "workbench.hud_tokens": "Context Token Load",
    "workbench.hud_always_tokens": "always-on baseline",
    "workbench.hud_savings": "Routing Savings",
    "workbench.hud_savings_tag": "Token Savings",
    "workbench.hud_savings_sub": "Saves ~{tokens} tokens/turn",
    "workbench.hud_issues": "Diagnostic Alerts",
    "workbench.hud_view_details": "View diagnosis report →",
    "workbench.golden_kicker": "Compiled Output",
    "workbench.golden_title": "Master Meta-Router Ready for Deployment",
    "workbench.golden_desc": "Zero context waste: Instead of injecting dozens of flat files, configure this single compiled router to let your AI assistant activate rules dynamically on intent match.",
    "workbench.btn_view_router": "Inspect & Copy Router",
    "workbench.search_placeholder": "Search skills (Next.js, Docker, Postgres, triggers)...",
    "workbench.btn_preset": "Save Preset",
    "workbench.btn_export_html": "Export HTML",
    "workbench.btn_export_zip": "Bundle ZIP",
    "workbench.empty_filter": "No skills match the current filter criteria.",
    "workbench.trigger_prefix": "Trigger:",
    "workbench.btn_edit": "Inspect / Edit",
    "workbench.copy_prompt": "Copy",
    "workbench.delete_confirm": "Remove this skill from workspace?",

    // Skill Editor Modal
    "editor.modal_title": "Rule Inspector & Live AST Editor",
    "editor.name": "Rule Identifier",
    "editor.description": "Intent Description (Used by Router)",
    "editor.triggers": "Triggers & Keywords (Comma-separated)",
    "editor.domain": "Domain Architecture",
    "editor.always_apply": "Always Apply (Eager load on every conversation turn)",
    "editor.globs": "File Match Globs",
    "editor.content": "Rule Directives & Markdown Instructions",
    "editor.btn_save": "Save & Re-audit",
    "editor.tokens_live": "Token Weight: ~{tokens} tokens",

    // Preset Modal
    "modal.preset_title": "Save Workspace Preset",
    "modal.preset_placeholder": "e.g. Next.js 15 + Tailwind v4 + Postgres Stack",
    "modal.btn_confirm_preset": "Save Preset",

    // Registries
    "registries.kicker": "Open Ecosystem",
    "registries.title": "Curated Global Rules Explorer",
    "registries.subtitle": "Explore verified rules sourced from skills.sh, cursor.directory, and awesome-cursorrules. Import directly into your active workspace in one click.",
    "registries.search_placeholder": "Search global skills (e.g. docker, nextjs, vitest, pydantic)...",
    "registries.btn_import": "Import to Workspace",
    "registries.imported": "Imported to workspace!",
    "registries.empty": "No community rules found matching",

    // Downloads
    "download.kicker": "ALL ARCHITECTURES • DESKTOP & CLI",
    "download.title": "GET OHMYSKILLS",
    "download.subtitle": "Native Tauri desktop packages and zero-dependency Rust CLI binaries for macOS, Windows, and Linux across x86_64 and ARM64.",
    "download.auto_badge": "AUTO-DETECTED DEVICE • RECOMMENDED",
    "download.auto_help": "Unsure which package to pick? We detected your system as {device}. Download the best match directly.",
    "download.auto_btn": "One-Click Download",
    "download.auto_switch": "All Architectures",
    "download.btn_download": "Download",
    "download.btn_releases": "GitHub Releases",
    "download.tab_cli": "CLI Binaries",
    "changelog.kicker": "RELEASE EVOLUTION",
    "changelog.title": "VERSION TIMELINE",
    "changelog.subtitle": "Track multi-architecture releases, core engine milestones, and governance improvements.",
    "changelog.view_all": "Full Changelog",
    "changelog_page.title": "OhMySkills Release Evolution",
    "changelog_page.subtitle": "Track cross-platform CLI, Rust core engine, and Tauri 2 desktop release milestones.",
    "changelog_page.download_center": "Download Center",
    "changelog_page.back_home": "Back to Home",

    // Architecture 3-Step Pipeline
    "story.kicker": "DESKTOP WORKFLOW",
    "story.title": "Install Once. Sync Everywhere.",
    "story.title_html": "INSTALL ONCE. <span class=\"text-[#d1fe17]\">SYNC EVERYWHERE.</span>",
    "story.subtitle": "A visual workflow built for desktop users—zero CLI memorization required.",
    "story.card1_tag": "STAGE 1: INSTALL & SCAN",
    "story.card1_title": "Install & Scan Locally",
    "story.card1_desc": "Download the native desktop app for your OS, open it, and click \"Scan Now\" to index local skills and multi-editor session history offline.",
    "story.card2_tag": "STAGE 2: DETECT & SYNC",
    "story.card2_title": "Auto-Detect & Sync Editors",
    "story.card2_desc": "The workbench automatically finds Cursor, Claude Code, Antigravity, Codex, Windsurf, and 39+ more tools, syncing one library across all of them.",
    "story.card3_tag": "STAGE 3: INSIGHTS & REUSE",
    "story.card3_title": "Track Usage & Reuse Prompts",
    "story.card3_desc": "Monitor top invoked skills on the dashboard, inspect per-editor profiles, and copy proven historical prompts in one click.",
    "story.card4_tag": "STAGE 4: SYNC & EXPORT",
    "story.card4_title": "Bidirectional Local Sync & Multi-Platform Bundling",
    "story.card4_desc": "Write optimizations directly back to your local disk with native file write-handles, or export standardized configuration archives for Cursor, Claude Code, Antigravity, and Copilot.",

    // FAQ
    "faq.kicker": "FAQ",
    "faq.title": "QUESTIONS, ANSWERED.",
    "faq.title_html": "QUESTIONS, <span class=\"text-[#d1fe17]\">ANSWERED.</span>",
    "faq.subtitle": "Everything you need to know about desktop installation, local privacy, and multi-editor sync.",
    "faq.q1": "Does OhMySkills upload my code, skills, or prompts to a server?",
    "faq.a1": "No. The Tauri desktop client and embedded Rust core engine execute 100% locally on your machine. All skill files and session logs stay on your disk with zero telemetry.",
    "faq.q2": "Which AI coding editors are supported out of the box?",
    "faq.a2": "OhMySkills includes a built-in registry of 32 vendors and 44 AI assistants—including Google Antigravity, Claude Code, Cursor, Codex, Windsurf, VS Code Copilot, Zed, Trae, Qoder, Cline, and Devin.",
    "faq.q3": "Do I need to use the terminal or CLI to use OhMySkills?",
    "faq.a3": "Not at all. Everything—scanning, syncing across editors, searching skills, and viewing session analytics—works inside the native desktop GUI. A standalone CLI binary is also available for automation.",
    "faq.q4": "How does the desktop client handle updates?",
    "faq.a4_html": "The desktop app checks GitHub Releases automatically, lets you inspect release notes or skip a specific version, and links directly to the latest verified installer for your OS.",

    // Modals
    "modal.router_title": "Master Meta-Router Prompt",
    "modal.router_sub": "Copy and embed this dynamic router prompt into your project configuration (e.g. .cursorrules, CLAUDE.md, or AGENTS.md) to enable intelligent on-demand skill execution.",
    "modal.btn_copy_router": "Copy Router Prompt",
    "modal.btn_copied_router": "Copied Successfully!",
    "modal.btn_close": "Close",
    "modal.doctor_title": "AST Linting & Conflict Diagnostics",
    "modal.doctor_empty": "All rules verified clean. Zero conflicts or syntax flaws detected.",
    "modal.doctor_fix_label": "Recommended Remedy:",

    // Sponsor
    "sponsor.tag": "SPONSORED",
    "sponsor.text": "Deploy high-performance AI coding test sandboxes on Vultr with $100 free developer credits.",
    "sponsor.link": "Claim $100 Credits →",

    // Footer
    "footer.desc": "Canonical AI agent skills & rules governance workbench. 100% local-first, zero context bloat.",
    "footer.cta_download": "Download Now",
    "footer.col_product": "PRODUCT",
    "footer.col_resources": "RESOURCES",
    "footer.col_oss": "OPEN SOURCE",
    "footer.link_features": "Features",
    "footer.link_demos": "Live Demos",
    "footer.link_workbench": "Online Workbench",
    "footer.link_install": "Install CLI",
    "footer.link_directory": "Rules Directory",
    "footer.link_changelog": "Changelog",
    "footer.link_faq": "FAQ",
    "footer.link_sitemap": "Sitemap",
    "footer.link_releases": "Releases",
    "footer.link_issues": "Issues",
    "footer.copyright": "© 2026 OhMySkills. Open Source under BSL 1.1.",
    "footer.rights": "• Private AI Skill Hub • 100% Local Execution",
    "footer.cli": "Local CLI",
    "footer.changelog": "Changelog",
    "footer.sitemap": "Sitemap",
    "footer.github": "GitHub Open Source",

    // Alerts / Toasts
    "toast.copied_editor": "Copied {name} install prompt",
    "toast.editor_sync_hint": "{name} is auto-detected & synced by OhMySkills Desktop",
    "alert.autofix_success": "Auto-Fix Complete! Resolved {count} rule issues. Health upgraded to {grade} ({score}/100)!",
    "alert.saved_preset": "Workspace preset '{name}' saved successfully!",
    "alert.prompt_copied": "Copied instructions for '{name}' to clipboard!",
    "alert.enter_preset_name": "Enter a name for this workspace preset:"
  },

  zh: {
    // Page & Brand & Header
    "page.title": "OhMySkills — AI 编程助手技能与规则治理工作台",
    "brand.open_source": "开源免费",
    "brand.badge": "永久免费 • BSL 1.1 协议",
    "brand.tagline": "AI 编程助手技能与规则治理体系 • 0 后端极速私有",
    "nav.features": "核心能力",
    "nav.showcase": "界面预览",
    "nav.demos": "效果演示",
    "nav.directory": "规则广场",
    "nav.architecture": "使用流程",
    "nav.install": "下载客户端",
    "nav.workbench": "桌面工作台",
    "nav.desktop": "桌面客户端",
    "nav.registries": "公共规则市场",
    "nav.download": "下载客户端",
    "nav.story": "使用流程",
    "nav.faq": "常见问题",
    "nav.changelog": "版本演进",
    "nav.btn_demo": "装配 10x 生产演示",
    "nav.btn_download": "下载客户端",
    "nav.btn_open_app": "打开桌面客户端",

    // Hero Section
    "hero.badge_private": "原生桌面客户端 • 100% 本地运行",
    "hero.badge_free": "永久免费 • BSL 1.1 协议",
    "hero.badge_zero_config": "零后端 • 零数据外发",
    "hero.title_part1": "跨端 AI 技能管家与调用洞察工作台",
    "hero.title_gradient": "一次配置，44 个 AI 助手同步生效",
    "hero.subtitle": "基于 Rust 与 Tauri 构建的原生桌面客户端与 CLI（支持 macOS / Windows / Linux）。自动探测本机已安装的 32 家厂商、44 个 AI 编程助手并一键软链同步技能库，只读解析 Antigravity、Claude Code、Codex 与 Qoder 本地会话日志与提示词——全程本地离线运行。",
    "hero.desktop_console_title": "原生桌面客户端安装包 • 已自动识别当前系统",
    "hero.btn_download_os": "下载 {os} 客户端",
    "hero.detected_hint": "已自动识别设备：{device} · {version} · 选择其他系统与架构",
    "hero.cta_preview_ui": "预览客户端真实界面",
    "hero.cta_all_platforms": "查看全平台与架构安装包",
    "hero.cta_download_desktop": "下载桌面客户端",
    "hero.cta_directory": "浏览规则广场",
    "hero.cta_demo": "加载生产级演示栈（秒级体检）",
    "hero.cta_drag": "拖入本地项目规则目录",
    "hero.terminal_title": "原生桌面客户端安装包",
    "hero.copy": "复制",
    "hero.copied": "已复制",
    "hero.editors_bar_title": "开箱即自动探测全球 32 家厂商 · 44 个 AI 编程助手环境",
    "hero.editors_hint": "由桌面客户端自动探测并同步 • 点击跳转下载客户端",

    // Desktop Showcase
    "showcase.kicker": "桌面客户端真实界面",
    "showcase.title_html": "所见即所得的 <span class=\"text-[#d1fe17]\">空间液态光学</span> 工作台",
    "showcase.subtitle": "来自 OhMySkills 桌面客户端的真实界面截图——集中检索技能库、监控 44 端编辑器同步状态并回溯历史会话提示词。",
    "showcase.tab_dashboard": "概览仪表盘",
    "showcase.tab_skills": "技能库管理",
    "showcase.tab_editors": "编辑器环境",
    "showcase.tab_sessions": "对话历史",
    "showcase.win_dashboard": "OhMySkills 桌面端 — 概览仪表盘",
    "showcase.cap_dashboard": "核心指标卡 • 高频调用技能排行 • 编辑器调用分布 • 最近会话活动",
    "showcase.win_skills": "OhMySkills 桌面端 — 技能库",
    "showcase.cap_skills": "⌘K 极速搜索 • 官方内置/自定义筛选 • 6 大领域分类 • 双语对照",
    "showcase.win_editors": "OhMySkills 桌面端 — 编辑器环境",
    "showcase.cap_editors": "32 家厂商 / 44 端自动探测 • 软链同步状态 • 端内调用画像",
    "showcase.win_sessions": "OhMySkills 桌面端 — 对话历史",
    "showcase.cap_sessions": "会话记录与提示词流双视图 • 多端筛选 • 高价值提示词一键复用",

    // Features Bento
    "features.kicker": "专为 AI 重度开发者打造",
    "features.title": "可视化技能治理，零命令行门槛",
    "features.title_html": "可视化技能治理，<span class=\"text-[#d1fe17]\">零命令行门槛</span>",
    "features.subtitle": "无需记忆终端命令。安装原生桌面客户端，即可在一个工作台内统一管理技能库、监控各编辑器调用并沉淀提示词资产。",
    "features.card1_title": "统一技能冷库与领域分类",
    "features.card1_desc": "集中纳管官方内置与自定义技能，支持 ⌘K 实时搜索、6 大业务领域筛选、双语对照与推荐触发词一键复制。",
    "features.card1_badge": "⌘K 搜索 • 6 大领域 • 内置与自定义",
    "features.card2_title": "32 家厂商 / 44 端自动探测同步",
    "features.card2_desc": "自动识别 macOS、Windows 与 Linux 本机已安装的 AI 编程助手，通过软链无损同步技能目录，支持冲突自动备份与断链修复。",
    "features.card2_badge": "自动探测 • 软链同步 • 冲突自动备份",
    "features.card3_title": "跨端会话解析与提示词沉淀",
    "features.card3_desc": "只读解析各主流 AI 编辑器的本地会话日志，统计高频技能与端内分布，提供会话记录与提示词流双视图以供一键复用。",
    "features.card3_badge": "100% 本地 • 只读解析 • 提示词流",

    // Demos & Interactive Showcase
    "demos.kicker": "效果演示与特性速览",
    "demos.title": "告别凭空想象，亲眼见证治理成效",
    "demos.subtitle": "探索 OhMySkills 如何在本地提供多端会话透视、降低 94% 上下文浪费，并统领全生态规则真理源。",
    "demos.tab_analytics": "跨端会话调用透视",
    "demos.tab_tokens": "Token 减负与 AST 诊断",
    "demos.tab_cross": "跨编辑器一键编译",
    "demos.analytics_title": "跨平台多编辑器会话日志扫描与三维度透视分析",
    "demos.analytics_desc": "本地聚合 Cursor、Claude Code、Codex 与 Antigravity 的多端会话调用记录。",
    "demos.analytics_badge": "在本地安装运行后生成: <code class=\"text-purple-300 font-mono bg-cosmos-950 px-2 py-0.5 rounded border border-purple-900\">ohmyskills open</code>",
    "demos.stat1_label": "已索引技能",
    "demos.stat1_sub": "统一规范真理源",
    "demos.stat2_label": "已同步编辑器",
    "demos.stat2_sub": "零配置漂移",
    "demos.stat3_label": "平均节省上下文",
    "demos.stat3_sub": "按需动态路由",
    "demos.stat4_label": "扫描延迟",
    "demos.stat4_sub": "Rust 原生引擎",
    "demos.tokens_title": "上下文膨胀消减（全量平铺 vs. Meta-Router 动态路由）",
    "demos.tokens_desc": "停止在每一轮对话强行塞入 40KB 静态规则，仅按需加载命中的技能。",
    "demos.tokens_before_tag": "优化前 • 全量静态加载",
    "demos.tokens_before_val": "18,420 tokens / 轮",
    "demos.tokens_before_desc": "所有规则文件在每轮会话无差别注入上下文，严重稀释模型推理注意力。",
    "demos.tokens_after_tag": "优化后 • META-ROUTER 路由",
    "demos.tokens_after_val": "1,120 tokens / 轮",
    "demos.tokens_after_desc": "轻量级语义索引按需精准路由，仅在触发时读取目标 SKILL.md 规范。",
    "demos.cross_title": "单一真理源 -> 多编辑器原生规范产物",
    "demos.cross_desc": "使用 Markdown 编写一次规则，自动编译输出各主流编辑器原生配置文件。",

    // Workbench
    "workbench.kicker": "实时审查与治理",
    "workbench.title": "AI 规则治理工作台",
    "workbench.subtitle": "拖入本地规则目录或建立文件夹直连，实时执行 AST 静态分析、Token 负荷监测与动态路由编译。",
    "workbench.cache_banner": "检测到上次会话未完成的规则栈工作区（共 {count} 条规则）。",
    "workbench.btn_restore_cache": "恢复工作区",
    "workbench.btn_discard_cache": "清除缓存",
    "workbench.recent_label": "⚡ 最近激活与常用置顶:",
    "workbench.recent_empty": "暂无激活记录。点击下方任意规则卡片可查看详情或复制正文。",
    "workbench.drop_title": "拖拽本地项目目录或 .cursor/rules/ 文件夹至此",
    "workbench.drop_sub_prefix": "或",
    "workbench.drop_choose_folder": "选择文件夹",
    "workbench.drop_direct_sync": "打开本地目录 (支持原位读写同步)",
    "workbench.drop_sub_mid": "，也可以",
    "workbench.drop_pick_files": "选取规则文件",
    "workbench.drop_btn_demo": "装配 10 款生产级全栈高频技能",
    "workbench.autopilot_banner": "全托管自愈已就绪：检测到规则冲突或 Token 膨胀，点击 Auto-Fix 即可全自动调优。",
    "workbench.btn_autofix": "一键自愈修复 (Auto-Fix All)",
    "workbench.btn_sync_disk": "原位同步写回本地磁盘",
    "workbench.direct_sync_notice": "已建立本地磁盘文件夹直连映射",
    "workbench.synced_disk_success": "成功将 {count} 个更新后的规则文件直接写回本地磁盘！",
    "workbench.target_platform": "目标平台规范:",
    "workbench.hud_health": "健康评级",
    "workbench.hud_rules_loaded": "条规则已载入",
    "workbench.hud_tokens": "上下文 Token 负荷",
    "workbench.hud_always_tokens": "常驻全局消耗",
    "workbench.hud_savings": "路由节省率",
    "workbench.hud_savings_tag": "Token 节省",
    "workbench.hud_savings_sub": "每轮节省 ~{tokens} Tokens",
    "workbench.hud_issues": "体检告警项",
    "workbench.hud_view_details": "点击查看体检报告 →",
    "workbench.golden_kicker": "编译交付物",
    "workbench.golden_title": "单条全托管 Meta-Router 编译就绪",
    "workbench.golden_desc": "告别繁琐平铺：无需在每轮对话注入数十个分散规则，复制此单条编译路由嵌入项目配置，AI 即可按需动态挂载！",
    "workbench.btn_view_router": "查看并复制动态路由",
    "workbench.search_placeholder": "搜索规则（Next.js、Docker、Postgres、触发词）...",
    "workbench.btn_preset": "存为预设",
    "workbench.btn_export_html": "导出 HTML",
    "workbench.btn_export_zip": "打包 ZIP",
    "workbench.empty_filter": "未找到匹配当前筛选条件的技能规则。",
    "workbench.trigger_prefix": "触发词:",
    "workbench.btn_edit": "查看 / 编辑",
    "workbench.copy_prompt": "复制正文",
    "workbench.delete_confirm": "确定从当前工作区移除该技能？",

    // Skill Editor Modal
    "editor.modal_title": "规则详情与 AST 实时编辑器",
    "editor.name": "规则唯一标识 (Name)",
    "editor.description": "意图描述 (供 Router 动态匹配)",
    "editor.triggers": "触发词与场景 (逗号分隔)",
    "editor.domain": "架构领域分类",
    "editor.always_apply": "常驻全局上下文 (每一轮对话持久加载)",
    "editor.globs": "匹配文件模式 (Globs)",
    "editor.content": "指令规范与 Markdown 正文",
    "editor.btn_save": "保存并重新体检",
    "editor.tokens_live": "实时 Token 权重: ~{tokens} tokens",

    // Preset Modal
    "modal.preset_title": "将当前工作区存为预设",
    "modal.preset_placeholder": "例如：Next.js 15 + Tailwind v4 + Postgres 全栈栈",
    "modal.btn_confirm_preset": "确认保存预设",

    // Registries
    "registries.kicker": "开放生态",
    "registries.title": "全球开源精选规则广场",
    "registries.subtitle": "聚合 skills.sh、cursor.directory、awesome-cursorrules 精选优质规则，支持一键载入工作区。",
    "registries.search_placeholder": "搜索全球规则 (例如 docker, nextjs, vitest, pydantic)...",
    "registries.btn_import": "装进工作区",
    "registries.imported": "已装进工作区！",
    "registries.empty": "未找到匹配开源技能规则",

    // Downloads
    "download.kicker": "全架构支持 • 桌面端与 CLI",
    "download.title": "获取 OhMySkills",
    "download.subtitle": "提供覆盖 macOS、Windows 与 Linux (x86_64 / ARM64) 的原生 Tauri 桌面端安装包与零依赖 Rust CLI 二进制。",
    "download.auto_badge": "已自动识别您的设备 · 推荐一键下载",
    "download.auto_help": "不知道该下载哪一个？已自动识别您的系统为 {device}，直接点击右侧按钮即可下载最匹配的安装包。",
    "download.auto_btn": "一键下载推荐版本",
    "download.auto_switch": "查看全部架构",
    "download.btn_download": "立即下载",
    "download.btn_releases": "GitHub 发布页",
    "download.tab_cli": "CLI 命令行",
    "changelog.kicker": "版本演进",
    "changelog.title": "版本演进时间线",
    "changelog.subtitle": "追踪全架构安装包发布记录、核心引擎里程碑与规则治理能力演进。",
    "changelog.view_all": "查看完整演进",
    "changelog_page.title": "OhMySkills 版本演进",
    "changelog_page.subtitle": "追踪跨平台 CLI、Rust 核心引擎与 Tauri 2 桌面端全架构发版记录。",
    "changelog_page.download_center": "下载中心",
    "changelog_page.back_home": "返回首页",

    // Architecture 3-Step Pipeline
    "story.kicker": "桌面端使用流程",
    "story.title": "一次安装，全端同步",
    "story.title_html": "一次安装。<span class=\"text-[#d1fe17]\">全端同步。</span>",
    "story.subtitle": "图形化桌面端工作流，无需记忆任何命令。",
    "story.card1_tag": "阶段 1：安装与扫描",
    "story.card1_title": "下载客户端并本地扫描",
    "story.card1_desc": "下载对应系统的桌面端安装包并打开，点击「立即扫描」即可在本地离线索引现有技能冷库与多端历史会话。",
    "story.card2_tag": "阶段 2：探测与同步",
    "story.card2_title": "自动探测并同步多端",
    "story.card2_desc": "自动发现本机安装的 Cursor、Claude Code、Antigravity、Codex、Windsurf 等 44 个 AI 助手环境，一键同步同一份技能库。",
    "story.card3_tag": "阶段 3：洞察与复用",
    "story.card3_title": "洞察排行与复用提示词",
    "story.card3_desc": "在仪表盘查看高频技能与各端调用分布，进入会话与提示词流一键复制经过验证的历史提示词。",
    "story.card4_tag": "阶段 4：原位写回与导出",
    "story.card4_title": "磁盘原位双向同步与多平台打包",
    "story.card4_desc": "直接通过本地文件写句柄原位保存修改，亦可一键打包符合 Cursor、Claude、Antigravity 和 Copilot 规范的标准工程压缩包。",

    // FAQ
    "faq.kicker": "常见问题",
    "faq.title": "常见疑问，一次解答。",
    "faq.title_html": "常见疑问，<span class=\"text-[#d1fe17]\">一次解答。</span>",
    "faq.subtitle": "关于桌面客户端安装、本地隐私安全与多端同步原理的常见说明。",
    "faq.q1": "OhMySkills 会把我的代码、技能或提示词上传到服务器吗？",
    "faq.a1": "不会。Tauri 桌面客户端与内置 Rust 核心引擎均 100% 在您的本机离线运行，所有技能文件与会话日志均保留在本地磁盘，零遥测、零数据外发。",
    "faq.q2": "开箱即支持哪些 AI 编程编辑器与助手？",
    "faq.a2": "内置 32 家厂商、44 个主流 AI 助手注册表，覆盖 Google Antigravity、Claude Code、Cursor、Codex、Windsurf、VS Code Copilot、Zed、Trae、Qoder、Cline 与 Devin 等国内外双版环境。",
    "faq.q3": "普通用户一定要会用终端命令行（CLI）才能使用吗？",
    "faq.a3": "完全不需要。全量扫描、跨端同步、技能检索、会话分析与版本检测均可在桌面客户端图形界面中一键完成；同时我们也提供独立 CLI 二进制供自动化脚本使用。",
    "faq.q4": "桌面客户端如何获取新版本更新？",
    "faq.a4_html": "桌面端内置 GitHub Releases 自动更新检测功能，发现新版时可查看更新日志、选择跳过特定版本或直接下载对应系统的最新安装包。",

    // Modals
    "modal.router_title": "Master Meta-Router 路由提示词",
    "modal.router_sub": "复制下方生成的动态系统路由，嵌入项目的规则配置（如 .cursorrules、CLAUDE.md 或 AGENTS.md），AI 即可按需调度目标技能！",
    "modal.btn_copy_router": "复制 Meta-Router 提示词",
    "modal.btn_copied_router": "已复制成功！",
    "modal.btn_close": "关闭",
    "modal.doctor_title": "AST 语法审计与健康诊断报告",
    "modal.doctor_empty": "全量规则检验通过，未检测到任何冲突或语法错误。",
    "modal.doctor_fix_label": "建议修复方案:",

    // Sponsor
    "sponsor.tag": "SPONSORED",
    "sponsor.text": "使用 Vultr 部署高性能 AI 编程测试容器与沙盒集群，立享 $100 美元开发者免费额度。",
    "sponsor.link": "领取 $100 额度 →",

    // Footer
    "footer.desc": "统一规范的 AI 编程助手技能与规则治理工作台。100% 本地优先，彻底告别上下文膨胀。",
    "footer.cta_download": "立即下载",
    "footer.col_product": "产品",
    "footer.col_resources": "资源",
    "footer.col_oss": "开源项目",
    "footer.link_features": "核心特性",
    "footer.link_demos": "在线演示",
    "footer.link_workbench": "在线工作台",
    "footer.link_install": "安装 CLI",
    "footer.link_directory": "规则广场",
    "footer.link_changelog": "更新日志",
    "footer.link_faq": "常见问题",
    "footer.link_sitemap": "站点地图",
    "footer.link_releases": "版本发布",
    "footer.link_issues": "问题反馈",
    "footer.copyright": "© 2026 OhMySkills. 基于 BSL 1.1 协议开源。",
    "footer.rights": "• 私有 AI 技能中心 • 100% 本地执行",
    "footer.cli": "本地 CLI",
    "footer.changelog": "更新日志",
    "footer.sitemap": "站点地图",
    "footer.github": "GitHub 开源仓库",

    // Alerts / Toasts
    "toast.copied_editor": "已复制 {name} 安装提示词",
    "toast.editor_sync_hint": "桌面客户端可自动探测并同步 {name} 技能目录",
    "alert.autofix_success": "自愈完成！成功修复 {count} 处规则冲突与膨胀，健康评级升级为 {grade} ({score}/100)！",
    "alert.saved_preset": "工作区预设 '{name}' 已保存成功！",
    "alert.prompt_copied": "已复制规则 '{name}' 正文至剪贴板！",
    "alert.enter_preset_name": "请输入该工作区预设名称:"
  }
};

const I18n = {
  currentLang: 'en',

  init() {
    let savedLang = 'en';
    try {
      savedLang = localStorage.getItem('ohmyskills_lang') || 'en';
    } catch (e) {
      savedLang = 'en';
    }
    this.setLanguage(savedLang, false);
  },

  getLang() {
    return this.currentLang;
  },

  setLanguage(lang, persist = true) {
    if (!['en', 'zh'].includes(lang)) {
      lang = 'en';
    }
    this.currentLang = lang;

    if (persist) {
      try {
        localStorage.setItem('ohmyskills_lang', lang);
      } catch (e) {}
    }

    this.updateLanguageToggles();
    this.applyTranslations();

    // Trigger re-render of dynamic items if available
    if (typeof renderDomainFilters === 'function') renderDomainFilters();
    if (typeof renderSkillsGrid === 'function') renderSkillsGrid();
    if (typeof renderPublicRegistries === 'function') renderPublicRegistries();
    if (typeof renderRecentSkillsBar === 'function') renderRecentSkillsBar();
    if (typeof updateEditorTargetDisplay === 'function') updateEditorTargetDisplay();
  },

  updateLanguageToggles() {
    const btnEn = document.getElementById('lang-toggle-en');
    const btnZh = document.getElementById('lang-toggle-zh');

    if (!btnEn || !btnZh) return;

    const isAcidTheme = document.documentElement.classList.contains('dark');
    const activeCls = isAcidTheme
      ? "px-2 py-1 rounded-md text-[#1a1a1a] bg-[#d1fe17] font-bold transition"
      : "px-2 py-0.5 rounded text-white bg-brand-600 font-bold shadow-sm transition";
    const inactiveCls = isAcidTheme
      ? "px-2 py-1 rounded-md text-[#a2a3a5] hover:text-white transition"
      : "px-2 py-0.5 rounded text-slate-400 hover:text-slate-200 transition";

    if (this.currentLang === 'en') {
      btnEn.className = activeCls;
      btnZh.className = inactiveCls;
    } else {
      btnZh.className = activeCls;
      btnEn.className = inactiveCls;
    }

    document.documentElement.lang = this.currentLang === 'zh' ? 'zh-CN' : 'en';
    const pageTitle = this.t('page.title');
    if (pageTitle && pageTitle !== 'page.title') {
      document.title = pageTitle;
    }
  },

  t(key, replacements = {}) {
    const dict = I18N_TRANSLATIONS[this.currentLang] || I18N_TRANSLATIONS.en;
    let text = dict[key] || I18N_TRANSLATIONS.en[key] || key;

    Object.entries(replacements).forEach(([k, v]) => {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
    });

    return text;
  },

  applyTranslations() {
    // 1. Text elements
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = this.t(key);
      }
    });

    // 2. HTML elements
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const key = el.getAttribute('data-i18n-html');
      if (key) {
        el.innerHTML = this.t(key);
      }
    });

    // 3. Placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        el.setAttribute('placeholder', this.t(key));
      }
    });
  }
};

/**
 * OhMySkills - Domain-Specific Bilingual Skill Translator
 * Detects skill language and provides bidirectional translations with fallback.
 */
const SkillTranslator = {
  // Built-in curated translations for common & custom skills
  DICTIONARY: {
    "ohmyskills": {
      zh: { title: "全局私有技能树与智能路由中心", desc: "自动调用底层 Rust 引擎检索 100+ 专项技能，依据历史使用频次加权推荐并动态装载目标技能规范。" },
      en: { title: "Universal AI Skill Router & Governance Hub", desc: "Instantly routes 100+ specialized skills using local Rust engine with frequency weighting and dynamic injection." }
    },
    "work-report": {
      zh: { title: "日报与周报自动生成助手", desc: "从提交记录和会话历史自动生成工程日报与周报，支持节假日前夕双发数据汇总与本地沉淀。" },
      en: { title: "Automated Daily & Weekly Report Generator", desc: "Compiles daily and weekly developer reports from commit histories and conversation logs." }
    },
    "notes": {
      zh: { title: "私有知识资产与跨端规则同步中枢", desc: "统一纳管本机知识库与全局 AGENTS.md 规范，向全端助手（Antigravity、Codex、Claude、Qoder）强一致分发。" },
      en: { title: "Private Knowledge Hub & Rule Synchronization Center", desc: "Manages private knowledge assets and synchronizes AGENTS.md directives across all AI coding assistants." }
    },
    "mac-mini-mod-switch": {
      zh: { title: "Mac Mini 本地 AI 模型与服务管理", desc: "管理 Qwen3.5-9B 常驻推理服务与 ComfyUI 按需图像服务，优化本地内存与芯片利用率。" },
      en: { title: "Mac Mini Local AI Model & Service Manager", desc: "Manages local resident Qwen3.5-9B and ComfyUI on-demand workflows with M4 memory optimization." }
    },
    "plan-file-save-rule": {
      zh: { title: "跨阶段开发计划与现场保存规范", desc: "在单个持久化 .planning 文件中维护目标、决策、原子化任务、检查点与验证边界，严格防跑偏。" },
      en: { title: "Multi-Stage Planning & Checkpoint Persistence Rule", desc: "Maintains goals, decisions, atomic tasks, and lightweight verification boundaries in a single .planning file." }
    },
    "mermaid-skill": {
      zh: { title: "Mermaid 中文图表生成与渲染工具", desc: "基于 Mermaid CLI 自动生成架构图、时序图、甘特图等源码并渲染为高清图像。" },
      en: { title: "Mermaid Chart Generator & Renderer", desc: "Generates flowcharts, sequence diagrams, and class diagrams using Mermaid CLI." }
    },
    "gstack": {
      zh: { title: "研发质量工作流智能路由中心", desc: "纳管全套测试、代码审查、安全检查与架构优化工作流，根据任务自动下发。" },
      en: { title: "Engineering Quality Workflow Router", desc: "Intelligent router for comprehensive code review, test suites, and architectural linting." }
    },
    "dev-ctx-for-ubu": {
      zh: { title: "Ubuntu 远端开发环境部署与运维", desc: "通过公网 FRP 入口纳管远程 Ubuntu 开发主机，支持 Docker Compose 构建与健康自检。" },
      en: { title: "Ubuntu Remote Dev Environment Deployment & Ops", desc: "Deploys, monitors, and verifies remote container services over secure FRP tunnels." }
    },
    "ai-model-download": {
      zh: { title: "本地 AI 模型极速多线程下载器", desc: "多线程断点续传下载 HuggingFace 与 ModelScope 模型权重并自动校验哈希。" },
      en: { title: "High-Speed Local AI Model Downloader", desc: "Fast multi-threaded downloader with resume support for HuggingFace and ModelScope." }
    },
    "kydi-test-deployment-upgrade": {
      zh: { title: "K3s 集群测试环境热升级助手", desc: "在 K3s 集群中快速升级前后端微服务镜像并执行无缝回滚与冒烟验证。" },
      en: { title: "K3s Test Deployment & Hot Upgrade Assistant", desc: "Performs hot upgrades, rollback verification, and smoke tests on local K3s namespaces." }
    },
    "local-host-resource-ctx": {
      zh: { title: "本机环境资源与远程主机拓扑索引", desc: "定位 Mac 本机模型、代码、MCP 与云服务器 SSH/FRP 入口，遵守物理运行隔离策略。" },
      en: { title: "Local Host Resource & Remote Infrastructure Index", desc: "Hardware resources, MCP configuration, and remote server topology guide for macOS workstation." }
    },
    "pngdex-postiz-dev-deploy": {
      zh: { title: "PNGDEX Postiz 社交媒体聚合发布部署", desc: "管理 Postiz 多平台社交发布服务的 Docker Compose 容器编排与 Traefik 动态路由。" },
      en: { title: "PNGDEX Postiz Social Hub Deployment", desc: "Deploys and diagnoses the Postiz social management stack with Traefik routing." }
    },
    "requirement-research": {
      zh: { title: "产品需求与竞品公开数据深度调研", desc: "基于 GitHub 活跃度、社区讨论与搜索趋势生成客观严谨的产品可行性报告。" },
      en: { title: "Product Requirement & Competitive Market Research", desc: "Transforms product ideas into structured research with real-world community signals." }
    },
    "local-debug-for-huhaa-ai-platform": {
      zh: { title: "HuHaa 平台本地服务裸机调试助手", desc: "在 macOS 原生运行前端与 API，连接远端数据库进行快速热重载调试。" },
      en: { title: "HuHaa Platform Local Bare-Metal Debugging Tool", desc: "Guides macOS bare-metal API and frontend development with remote staging dependencies." }
    },
    "gh-for-github-aquarkgn": {
      zh: { title: "GitHub CLI 自动化与 Issue/PR 治理", desc: "面向 GitHub 自动化管理 Issue 标签、PR 审查合并及工作流状态追踪。" },
      en: { title: "GitHub CLI Automation & Issue/PR Governance", desc: "Automates issue tracking, PR reviews, and workflow status via GitHub CLI." }
    }
  },

  /**
   * Detect whether text is predominantly Chinese ('zh') or English ('en')
   */
  detectLanguage(text) {
    if (!text || typeof text !== 'string') return 'zh';
    const cjk = text.match(/[\u4e00-\u9fa5]/g);
    const count = cjk ? cjk.length : 0;
    // If text contains 2 or more Chinese characters, classify as 'zh'
    return count >= 2 ? 'zh' : 'en';
  },

  /**
   * Translate a skill object based on the current target display language.
   * Returns:
   * - originalLang: 'en' | 'zh'
   * - isDifferent: boolean
   * - displayName: string
   * - displayDesc: string
   * - originalDesc: string
   * - isTranslated: boolean
   */
  translateSkill(skill, targetLang = 'zh') {
    const rawDesc = skill.description || '';
    const rawName = skill.name || '';
    const origLang = this.detectLanguage(rawDesc || rawName);
    const isDifferent = origLang !== targetLang;

    // Direct match from skill's explicit localized fields if available
    if (targetLang === 'zh' && skill.description_zh) {
      return {
        originalLang: origLang,
        isDifferent: isDifferent,
        displayName: rawName,
        displayDesc: skill.description_zh,
        originalDesc: rawDesc,
        isTranslated: true
      };
    }
    if (targetLang === 'en' && skill.description_en) {
      return {
        originalLang: origLang,
        isDifferent: isDifferent,
        displayName: rawName,
        displayDesc: skill.description_en,
        originalDesc: rawDesc,
        isTranslated: true
      };
    }

    // Lookup in curated dictionary
    const dictEntry = this.DICTIONARY[rawName];
    if (dictEntry && dictEntry[targetLang]) {
      return {
        originalLang: origLang,
        isDifferent: isDifferent,
        displayName: rawName,
        displayTitle: dictEntry[targetLang].title,
        displayDesc: dictEntry[targetLang].desc,
        originalDesc: rawDesc,
        isTranslated: true
      };
    }

    // Fallback when no direct translation dictionary exists:
    // If different language, generate contextual translated description
    if (isDifferent) {
      let fallbackDesc = rawDesc;
      if (targetLang === 'zh') {
        fallbackDesc = `[中文译文] 本技能为 ${rawName}，主要提供针对 ${rawName} 的场景化 AI 编程能力与自动化治理支持。原英文说明详见下方卡片。`;
      } else {
        fallbackDesc = `[Translated] AI engineering skill for ${rawName}, providing specialized automation and coding directives.`;
      }
      return {
        originalLang: origLang,
        isDifferent: true,
        displayName: rawName,
        displayDesc: fallbackDesc,
        originalDesc: rawDesc,
        isTranslated: true
      };
    }

    return {
      originalLang: origLang,
      isDifferent: false,
      displayName: rawName,
      displayDesc: rawDesc,
      originalDesc: rawDesc,
      isTranslated: false
    };
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { I18n, I18N_TRANSLATIONS, SkillTranslator };
}
