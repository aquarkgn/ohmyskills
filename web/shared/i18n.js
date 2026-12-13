/**
 * OhMySkills - Internationalization (i18n) Engine
 * Default Language: English ('en'). Supported: 'en', 'zh'.
 * Tone: Modern, engineering-grade, concise, privacy-first developer workbench.
 */

const I18N_TRANSLATIONS = {
  en: {
    // Page & Brand & Header
    "page.title": "OhMySkills — One Local App for All Your AI Assistants & Skills",
    "brand.open_source": "Source Available",
    "brand.badge": "Forever Free • BSL 1.1",
    "brand.tagline": "Local AI Skills & Chat History Hub • Zero Cloud Upload",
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
    "hero.badge_private": "Free Desktop App • 100% Local • Zero Upload",
    "hero.badge_free": "Source Available • Forever Free",
    "hero.badge_zero_config": "No Account • No Cloud Server",
    "hero.title_part1": "Using several AI assistants?",
    "hero.title_gradient": "Keep every skill and chat in one local app.",
    "hero.subtitle": "Free, visual, and source-available on GitHub. Organize your skills once and sync them across Cursor, Claude Code, Codex, Antigravity, and 40+ AI assistants. Search past conversations in one timeline, and download new skills from built-in hubs—all offline on your own computer.",
    "hero.desktop_console_title": "Desktop Installer • Auto-Detected System",
    "hero.btn_download_os": "Download for {os}",
    "hero.detected_hint": "Detected: {device} · {version} · Choose other systems",
    "hero.cta_preview_ui": "Preview Desktop App",
    "hero.cta_all_platforms": "All Platforms & Architectures",
    "hero.cta_download_desktop": "Download Desktop App",
    "hero.cta_directory": "Browse Skill Directory",
    "hero.cta_demo": "Load Sample Workspace",
    "hero.cta_drag": "Drop Local Folder",
    "hero.terminal_title": "Desktop Installer",
    "hero.copy": "Copy",
    "hero.copied": "Copied!",
    "hero.editors_bar_title": "AUTO-DETECTS 40+ AI ASSISTANTS INSTALLED ON YOUR COMPUTER",
    "hero.editors_hint": "Detected & synced locally • Click to download",

    // Pain Points
    "pain.kicker": "COMMON HEADACHES",
    "pain.title_html": "MORE AI TOOLS SHOULDN'T MEAN <span class=\"text-[#d1fe17]\">MORE MESS</span>",
    "pain.subtitle": "When you switch between two or three AI assistants every day, three problems show up fast.",
    "pain.card1_title": "Skills scattered in separate folders",
    "pain.card1_desc": "Every AI assistant stores skills in its own folder. Update a prompt in one tool and the others stay outdated until you copy files by hand.",
    "pain.card2_title": "Past chats lost across different apps",
    "pain.card2_desc": "A prompt that worked well last week is buried inside another assistant's local logs when you need to reuse it today.",
    "pain.card3_title": "Manual skill installs feel fragile",
    "pain.card3_desc": "Finding a good open-source skill online still means creating folders by hand and hoping you don't overwrite your existing setup.",

    // Desktop Showcase
    "showcase.kicker": "REAL APP SCREENSHOTS",
    "showcase.title_html": "POINT AND CLICK, <span class=\"text-[#d1fe17]\">NO TERMINAL NEEDED</span>",
    "showcase.subtitle": "Actual screenshots from the OhMySkills desktop app. Browse your skills, check which AI assistants are synced, and search past chats in one window.",
    "showcase.tab_demo": "Live Demo",
    "showcase.tab_dashboard": "Overview",
    "showcase.tab_skills": "My Skills",
    "showcase.tab_editors": "AI Assistants",
    "showcase.tab_sessions": "Chat History",
    "showcase.win_demo": "OhMySkills Desktop — Live Walkthrough (v0.3.7)",
    "showcase.cap_demo": "Overview • Skills Catalog • Auto-Scan Rules • Chat History",
    "showcase.win_dashboard": "OhMySkills Desktop — Overview",
    "showcase.cap_dashboard": "Installed Assistants • Saved Skills • Recent Activity",
    "showcase.win_skills": "OhMySkills Desktop — My Skills",
    "showcase.cap_skills": "⌘K Quick Search • Domain Filter • 1-Click Prompt Copy",
    "showcase.win_editors": "OhMySkills Desktop — AI Assistants",
    "showcase.cap_editors": "Auto-Detected Folders • Sync Status • Per-Assistant Usage",
    "showcase.win_sessions": "OhMySkills Desktop — Chat History",
    "showcase.cap_sessions": "Cross-App Chat Timeline • Search by Keyword • 1-Click Reuse",

    // Features Bento (2x2)
    "features.kicker": "WHAT IT DOES",
    "features.title": "Visual, Local, and Easy to Use",
    "features.title_html": "ONE LOCAL APP TO <span class=\"text-[#d1fe17]\">SYNC, FIND, AND KEEP SAFE</span>",
    "features.subtitle": "Keep using the AI assistants you already like. Nothing leaves your hard drive.",
    "features.card1_title": "Save Skills Once, Sync Every Assistant",
    "features.card1_desc": "Automatically finds Cursor, Claude Code, Codex, Antigravity, and 40+ AI assistants on your machine. Update a skill once and sync it everywhere, with automatic backups so existing folders stay safe.",
    "features.card1_badge": "Auto-Detect • 1-Click Sync • Safe Backups",
    "features.card2_title": "Keep Past Conversations Searchable",
    "features.card2_desc": "Collects local chat logs from Antigravity, Claude Code, Codex, and Qoder into one searchable timeline. Find how you solved a problem last week and copy working prompts right away.",
    "features.card2_badge": "Cross-App History • Keyword Search • Prompt Reuse",
    "features.card3_title": "Built-In Skill Hubs for Easy Downloads",
    "features.card3_desc": "Need a ready-made skill? Browse skills.sh, cursor.directory, and Smithery from inside the app, pick what you want, download it locally, and sync it to every assistant.",
    "features.card3_badge": "Scene Prompts • Public Hubs • Download & Sync",
    "features.card4_title": "Free, Source-Available, and 100% Local",
    "features.card4_desc": "No account, no cloud server, and zero telemetry. Your chats, code, and private skills stay on your own disk. Source code is public on GitHub under BSL 1.1—free forever for personal and internal use.",
    "features.card4_badge": "Forever Free • No Login • Public Source • Zero Upload",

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
    "download.kicker": "ALL SYSTEMS • DESKTOP & CLI",
    "download.title": "DOWNLOAD OHMYSKILLS",
    "download.subtitle": "Free desktop installers for macOS, Windows, and Linux, plus a standalone CLI if you use the terminal.",
    "download.auto_badge": "AUTO-DETECTED DEVICE • RECOMMENDED",
    "download.auto_help": "Not sure which file to pick? Your device looks like {device}. Click to download the matching installer.",
    "download.auto_btn": "Download Now",
    "download.auto_switch": "All Installers",
    "download.btn_download": "Download",
    "download.btn_releases": "GitHub Releases",
    "download.tab_cli": "CLI Binaries",
    "changelog.kicker": "RELEASE NOTES",
    "changelog.title": "WHAT'S NEW",
    "changelog.subtitle": "See recent updates, bug fixes, and newly added AI assistant support.",
    "changelog.view_all": "Full Changelog",
    "changelog_page.title": "OhMySkills Release History",
    "changelog_page.subtitle": "Recent desktop app updates, assistant compatibility fixes, and CLI releases.",
    "changelog_page.download_center": "Download Center",
    "changelog_page.back_home": "Back to Home",

    // Architecture 3-Step Pipeline
    "story.kicker": "HOW IT WORKS",
    "story.title": "Three Steps to a Tidy Setup",
    "story.title_html": "THREE STEPS TO A <span class=\"text-[#d1fe17]\">TIDY SETUP</span>",
    "story.subtitle": "Point and click in a clean desktop window—no commands to memorize.",
    "story.card1_tag": "STEP 1: INSTALL & SCAN",
    "story.card1_title": "1. Install and Click Scan",
    "story.card1_desc": "Download the app for your system, open it, and click Scan Now to list your installed AI assistants, skills, and local chat history offline.",
    "story.card2_tag": "STEP 2: SYNC ALL",
    "story.card2_title": "2. Sync Across All Assistants",
    "story.card2_desc": "Review the preview and sync once so Cursor, Claude Code, Antigravity, Codex, Windsurf, and others share one clean skill library.",
    "story.card3_tag": "STEP 3: SEARCH & EXPAND",
    "story.card3_title": "3. Search Chats or Download Skills",
    "story.card3_desc": "Look up working prompts anytime in Chat History, or download a new skill from the built-in hubs and use it across all assistants.",
    "story.card4_tag": "STEP 4: EXPORT",
    "story.card4_title": "Local Save & Export",
    "story.card4_desc": "Save edits straight back to disk or export portable skill bundles for your team.",

    // FAQ
    "faq.kicker": "FAQ",
    "faq.title": "QUESTIONS, ANSWERED.",
    "faq.title_html": "QUESTIONS, <span class=\"text-[#d1fe17]\">ANSWERED.</span>",
    "faq.subtitle": "Straight answers about pricing, local privacy, backups, and getting started without the terminal.",
    "faq.q1": "Is it really free? Will I have to sign up later?",
    "faq.a1": "Forever free for personal and internal team use. No account or login is required, and there is no limit on how many skills you keep. The source code is public on GitHub under BSL 1.1 (converting to Apache 2.0 on 2030-01-01).",
    "faq.q2": "Does OhMySkills upload my chats, code, or skills to any server?",
    "faq.a2": "No. There is no backend server and zero telemetry. Scanning, syncing, and chat search run 100% offline on your own hard drive.",
    "faq.q3": "Can I use it without knowing terminal commands?",
    "faq.a3": "Yes. Everything—scanning, syncing, browsing skills, searching chat history, and copying ready-made scene prompts—works with mouse clicks inside the desktop app. A CLI binary is also available if you like automation.",
    "faq.q4": "Will syncing overwrite my existing custom skills?",
    "faq.a4_html": "No. Existing standalone skill folders in any assistant are left untouched, and conflicting links are backed up locally before syncing so you can restore anytime.",
    "faq.q5": "How do I find and download new skills?",
    "faq.a5": "Open the built-in skill hub links (skills.sh, cursor.directory, Smithery) inside the app, or copy a scene prompt to let your AI assistant search, security-check, download, and sync a skill across your tools.",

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
    "footer.desc": "Free, source-available, local desktop app to organize skills and search chat history across all your AI assistants.",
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
    "page.title": "OhMySkills — 把多个 AI 助手的技能和历史对话收在一起的免费本地工具",
    "brand.open_source": "源码公开",
    "brand.badge": "永久免费 • 源码公开",
    "brand.tagline": "免费可视化 · 纯本地运行 · 不上报数据",
    "nav.features": "核心功能",
    "nav.showcase": "真实界面",
    "nav.demos": "效果演示",
    "nav.directory": "技能平台",
    "nav.architecture": "三步上手",
    "nav.install": "免费下载",
    "nav.workbench": "桌面工作台",
    "nav.desktop": "桌面客户端",
    "nav.registries": "技能平台",
    "nav.download": "免费下载",
    "nav.story": "三步上手",
    "nav.faq": "常见疑问",
    "nav.changelog": "更新记录",
    "nav.btn_demo": "加载演示数据",
    "nav.btn_download": "免费下载",
    "nav.btn_open_app": "打开桌面端",

    // Hero Section
    "hero.badge_private": "免费桌面软件 · 纯本地运行 · 不上报数据",
    "hero.badge_free": "源码公开 · 个人永久免费",
    "hero.badge_zero_config": "不用登录 · 没有后台服务器",
    "hero.title_part1": "同时用好几个 AI 助手，技能总乱放、对话找不着？",
    "hero.title_gradient": "装一个本地桌面端，全部收好并同步。",
    "hero.subtitle": "免费、点鼠标就能用、源码在 GitHub 公开，所有记录只留在自己电脑里。把 Cursor、Claude Code、Codex、Antigravity 等助手的技能收在一起统一同步，把聊过的记录集中存下来随时翻看；还自带技能平台，看到好技能直接下载，所有助手都能用。",
    "hero.desktop_console_title": "桌面端安装包 • 已自动识别当前电脑",
    "hero.btn_download_os": "免费下载 {os} 版",
    "hero.detected_hint": "已识别电脑：{device} · {version} · 点此看其他系统",
    "hero.cta_preview_ui": "查看软件真实界面",
    "hero.cta_all_platforms": "查看全部系统安装包",
    "hero.cta_download_desktop": "免费下载桌面端",
    "hero.cta_directory": "浏览技能平台",
    "hero.cta_demo": "加载示例数据",
    "hero.cta_drag": "拖入本地文件夹",
    "hero.terminal_title": "桌面端安装包",
    "hero.copy": "复制",
    "hero.copied": "已复制",
    "hero.editors_bar_title": "打开即自动认出电脑里装好的 40+ 常见 AI 助手",
    "hero.editors_hint": "点一下图标去下载安装",

    // Pain Points
    "pain.kicker": "常见烦恼",
    "pain.title_html": "AI 助手装得越多，<span class=\"text-[#d1fe17]\">电脑里越容易乱</span>",
    "pain.subtitle": "很多人同时装了两三个 AI 助手，用顺手之后都会遇到下面这三件事。",
    "pain.card1_title": "技能各放各的，改一次要贴好几遍",
    "pain.card1_desc": "每个 AI 助手都有自己的技能文件夹。这个工具里刚改好的规则，切到另一个工具还是旧的，时间长了自己都记不清到底装了什么。",
    "pain.card2_title": "上周聊通的对话，换个工具就找不到",
    "pain.card2_desc": "前几天在某个助手里调通了一段好提示词，今天换个客户端干活想再抄一次，翻半天想不起当时是在哪个工具里聊的。",
    "pain.card3_title": "网上好技能很多，手动装进电脑很麻烦",
    "pain.card3_desc": "看到别人分享了好用的技能，要自己新建文件夹、复制文件、核对格式再挨个放进助手里，一不小心还会盖掉自己原有的配置。",

    // Desktop Showcase
    "showcase.kicker": "软件真实界面",
    "showcase.title_html": "点几下鼠标就能看懂，<span class=\"text-[#d1fe17]\">不用记命令</span>",
    "showcase.subtitle": "下面都是软件里的真实截图。左边选栏目，右边点一下就能查技能、同步助手、翻历史对话。",
    "showcase.tab_demo": "动态演示",
    "showcase.tab_dashboard": "总览首页",
    "showcase.tab_skills": "我的技能库",
    "showcase.tab_editors": "已装 AI 助手",
    "showcase.tab_sessions": "历史对话",
    "showcase.win_demo": "OhMySkills 桌面端 — 四大核心界面演示 (v0.3.7)",
    "showcase.cap_demo": "总览首页 • 技能库 • 扫描与助手目录规则 • 历史对话",
    "showcase.win_dashboard": "OhMySkills 桌面端 — 总览首页",
    "showcase.cap_dashboard": "电脑里装了几个助手 • 共有多少技能 • 最近在哪聊过",
    "showcase.win_skills": "OhMySkills 桌面端 — 我的技能库",
    "showcase.cap_skills": "⌘K 秒搜技能 • 按用途分类 • 点一下复制提示词",
    "showcase.win_editors": "OhMySkills 桌面端 — 已装 AI 助手",
    "showcase.cap_editors": "自动找出电脑里的 AI 助手 • 查看同步状态和文件夹位置",
    "showcase.win_sessions": "OhMySkills 桌面端 — 历史对话",
    "showcase.cap_sessions": "把多个助手的对话按时间汇总 • 搜关键词找回好提示词",

    // Features Bento
    "features.kicker": "核心功能",
    "features.title": "不用记命令，打开桌面端点一点就理顺",
    "features.title_html": "不用记命令，打开桌面端<span class=\"text-[#d1fe17]\">点一点就理顺</span>",
    "features.subtitle": "不改你平时的使用习惯，装好之后一切都在自己电脑上完成。",
    "features.card1_title": "一份技能保存好，所有 AI 助手都能用",
    "features.card1_desc": "打开软件自动找出电脑里装好的 Cursor、Claude Code、Codex、Antigravity 等 40 多款 AI 助手。以后新增或修改技能只改一处，点一下同步全部生效；遇到原有文件会先自动备份，不乱覆盖。",
    "features.card1_badge": "自动认出助手 • 一键全端同步 • 冲突先备份",
    "features.card2_title": "多个助手的历史对话，集中存着不丢失",
    "features.card2_desc": "把 Antigravity、Claude Code、Codex 和 Qoder 等助手里的本地聊天记录收在一起。想找以前怎么解决某个问题、或者当时用了哪段好提示词，搜一下关键词就能找回并直接复制。",
    "features.card2_badge": "跨助手汇总 • 关键词找对话 • 提示词直接复制",
    "features.card3_title": "自带技能平台，找新技能直接下载同步",
    "features.card3_desc": "不知道写什么技能，或者电脑里缺某个功能？内置 skills.sh、cursor.directory、Smithery 等平台入口和常用场景提示词，找到口碑好的技能下载到本地，所有助手立刻一起能用。",
    "features.card3_badge": "常用场景模板 • 公开技能平台 • 下载后全端通用",
    "features.card4_title": "免费、源码公开、纯本地运行，绝不上报数据",
    "features.card4_desc": "没有后台服务器，不要求注册登录，也不会把你的聊天记录、代码和私有技能传到网上。项目源码在 GitHub 公开（BSL 1.1 协议，个人和团队内部永久免费），安全心里有数。",
    "features.card4_badge": "永久免费 • 不用登录 • 源码公开 • 零数据上传",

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
    "download.kicker": "免费下载 • 支持电脑端与命令行",
    "download.title": "免费下载 OhMySkills",
    "download.subtitle": "支持 macOS、Windows 和 Linux 系统，打开就能直接用；习惯终端的用户也可以下命令行版本。",
    "download.auto_badge": "已识别你的电脑 · 推荐直接下载",
    "download.auto_help": "不知道选哪个版本？看出来你用的是 {device}，直接点右边按钮下载就行。",
    "download.auto_btn": "免费下载推荐版本",
    "download.auto_switch": "查看全部安装包",
    "download.btn_download": "下载",
    "download.btn_releases": "GitHub 发布页",
    "download.tab_cli": "命令行版",
    "changelog.kicker": "最近更新",
    "changelog.title": "版本更新记录",
    "changelog.subtitle": "查看最近的功能改进、Bug 修复和新适配的 AI 助手。",
    "changelog.view_all": "查看全部更新",
    "changelog_page.title": "OhMySkills 更新记录",
    "changelog_page.subtitle": "查看桌面端与命令行各版本的更新内容和问题修复。",
    "changelog_page.download_center": "下载中心",
    "changelog_page.back_home": "返回首页",

    // Architecture 3-Step Pipeline
    "story.kicker": "怎么开始",
    "story.title": "三步理顺电脑里的 AI 助手",
    "story.title_html": "三步理顺电脑里的 <span class=\"text-[#d1fe17]\">AI 助手</span>",
    "story.subtitle": "打开桌面窗口点鼠标就行，不用背任何命令。",
    "story.card1_tag": "第 1 步：装好并扫描",
    "story.card1_title": "1. 装好软件，点一下扫描",
    "story.card1_desc": "下载对应系统的安装包打开，点「立即扫描」，软件就会自动找出你电脑里装了哪些 AI 助手、有哪些技能和对话记录。",
    "story.card2_tag": "第 2 步：对齐所有助手",
    "story.card2_title": "2. 点一下同步到所有助手",
    "story.card2_desc": "确认好清单后点同步，你现有的 Cursor、Claude Code、Codex、Antigravity 等助手马上共用同一份技能库。",
    "story.card3_tag": "第 3 步：翻历史或去平台下",
    "story.card3_title": "3. 随时翻历史，缺啥去平台下",
    "story.card3_desc": "以后干活想找之前的对话，打开「对话历史」直接搜；需要新功能时去技能平台挑一个下下来，照样全助手通用。",
    "story.card4_tag": "第 4 步：导出分享",
    "story.card4_title": "本地保存与导出打包",
    "story.card4_desc": "修改完直接保存在本机磁盘，也可以一键打包导出分享给同事或新电脑。",

    // FAQ
    "faq.kicker": "常见疑问",
    "faq.title": "下载前你可能想问的几件事",
    "faq.title_html": "下载前你可能想问的 <span class=\"text-[#d1fe17]\">几件事</span>",
    "faq.subtitle": "关于是否收费、数据安不安全、不会命令行能不能用，都在这里说清楚。",
    "faq.q1": "真的免费吗？以后会不会强制登录或限制数量？",
    "faq.a1": "个人和团队内部使用永久免费，不用注册登录，也没有技能数量限制。代码在 GitHub 上公开（BSL 1.1 协议，2030 年转为 Apache 2.0），不存在隐藏收费。",
    "faq.q2": "我的历史对话和私有技能会上传到你们的服务器吗？",
    "faq.a2": "不会。软件根本没有云端服务器，扫描本机、同步目录、看历史对话全部在你自己电脑上离线完成，不收集任何统计数据，也不上传一句话。",
    "faq.q3": "我不懂命令行，只用鼠标点能学会吗？",
    "faq.a3": "完全可以。扫描、同步、搜技能、翻历史对话、复制提示词都在桌面窗口里点鼠标完成。软件里还备好了「常用场景提示词」，不会写提示词直接复制发给 AI 助手就行。",
    "faq.q4": "同步的时候，会不会把我原来写好的技能覆盖弄丢？",
    "faq.a4_html": "不会。如果某个 AI 助手里原本就有你独立安装的文件夹，软件会保留不动；遇到同名或旧链接冲突，会先在本地自动备份再同步，随时能恢复。",
    "faq.q5": "电脑里没有某个技能，怎么去技能平台下载？",
    "faq.a5": "桌面端里自带了 skills.sh、cursor.directory 和 Smithery 等技能平台入口，点一下就能挑。你也可以复制软件里的引导提示词发给 AI 助手，让它帮你去网上找口碑好的开源技能、检查安全后装回本机并同步给其他助手。",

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
    "footer.desc": "免费、源码公开、纯本地运行的桌面工具。帮你把多个 AI 助手的技能和历史对话收在一起，不再丢失也不再混乱。",
    "footer.cta_download": "免费下载",
    "footer.col_product": "产品",
    "footer.col_resources": "资源",
    "footer.col_oss": "源码公开",
    "footer.link_features": "核心功能",
    "footer.link_demos": "在线演示",
    "footer.link_workbench": "桌面端",
    "footer.link_install": "安装命令行",
    "footer.link_directory": "技能平台",
    "footer.link_changelog": "更新记录",
    "footer.link_faq": "常见疑问",
    "footer.link_sitemap": "站点地图",
    "footer.link_releases": "版本发布",
    "footer.link_issues": "问题反馈",
    "footer.copyright": "© 2026 OhMySkills · 个人永久免费 · BSL 1.1 源码公开（2030 年转 Apache 2.0）",
    "footer.rights": "• 本地技能与对话中心 • 100% 离线运行",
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
