/**
 * OhMySkills - Internationalization (i18n) Engine
 * Default Language: English ('en'). Supported: 'en', 'zh'.
 * Tone: Modern, engineering-grade, concise, privacy-first developer workbench.
 */

const I18N_TRANSLATIONS = {
  en: {
    // Page & Brand & Header
    "page.title": "OhMySkills — One Local App for All Your AI Assistants & Skills",
    "brand.open_source": "MIT Open Source",
    "brand.badge": "Forever Free • MIT",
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
    "hero.badge_free": "MIT Open Source • Forever Free",
    "hero.badge_zero_config": "No Account • No Cloud Server",
    "hero.title_part1": "Using several AI assistants?",
    "hero.title_gradient": "Keep every skill and chat in one local app.",
    "hero.subtitle": "Free, visual, and open-source on GitHub (MIT). Organize your skills once and sync them across Cursor, Claude Code, Codex, Antigravity, and 40+ AI assistants. Search past conversations in one timeline, and download new skills from built-in hubs—all offline on your own computer.",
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
    "showcase.tab_skills": "Skills Catalog",
    "showcase.tab_editors": "Scan Rules",
    "showcase.tab_audit": "Rule Audit",
    "showcase.tab_sessions": "Chat History",
    "showcase.win_demo": "OhMySkills Desktop — Live Walkthrough",
    "showcase.cap_demo": "Overview • Skills Catalog • Scan Rules • Rule Audit • Chat History",
    "showcase.win_dashboard": "OhMySkills Desktop — Overview",
    "showcase.cap_dashboard": "Installed Assistants • Total Calls • Recovered Chats • Local Skills",
    "showcase.win_skills": "OhMySkills Desktop — Skills Catalog",
    "showcase.cap_skills": "⌘K Quick Search • Domain & Assistant Filter • 1-Click Prompt Copy",
    "showcase.win_editors": "OhMySkills Desktop — Scan History & Rules",
    "showcase.cap_editors": "Auto-Scan Schedule • Global Rules • Custom & AI Assistant Folders",
    "showcase.win_audit": "OhMySkills Desktop — Rule Audit & Export",
    "showcase.cap_audit": "8-Rule Health Check • Token Savings • Meta-Router • Dry-Run Export",
    "showcase.win_sessions": "OhMySkills Desktop — Chat History",
    "showcase.cap_sessions": "Cross-App Timeline • Search Prompts & Replies • 1-Click Reuse",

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
    "features.card4_title": "Free, Open-Source (MIT), and 100% Local",
    "features.card4_desc": "No account, no cloud server, and zero telemetry. Your chats, code, and private skills stay on your own disk. Source code is open-source on GitHub under the MIT License.",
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
    "faq.a1": "Forever free for personal and commercial use. No account or login is required, and there is no limit on how many skills you keep. The source code is open-source on GitHub under the MIT License.",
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
    "footer.desc": "Free, open-source (MIT), local desktop app to organize skills and search chat history across all your AI assistants.",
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
    "footer.copyright": "© 2026 OhMySkills. Open Source under MIT License.",
    "footer.rights": "• Private AI Skill Hub • 100% Local Execution",
    "footer.cli": "Local CLI",
    "footer.changelog": "Changelog",
    "footer.sitemap": "Sitemap",
    "footer.github": "GitHub Repository",

    // Alerts / Toasts
    "toast.copied_editor": "Copied {name} install prompt",
    "toast.editor_sync_hint": "{name} is auto-detected & synced by OhMySkills Desktop",
    "alert.autofix_success": "Auto-Fix Complete! Resolved {count} rule issues. Health upgraded to {grade} ({score}/100)!",
    "alert.saved_preset": "Workspace preset '{name}' saved successfully!",
    "alert.prompt_copied": "Copied instructions for '{name}' to clipboard!",
    "alert.enter_preset_name": "Enter a name for this workspace preset:",

    // Desktop App (app.html)
    "app.page.title": "OhMySkills - Local AI Skills & Chat History Workbench",
    "app.brand.subtitle": "Spatial Liquid Optical Workbench",
    "app.nav.dashboard": "Overview",
    "app.nav.spotlight": "Quick Search",
    "app.nav.spotlight_title": "Global Fuzzy Search (⌘K)",
    "app.nav.skills": "Skills Catalog",
    "app.nav.sessions": "Chat History",
    "app.nav.scans": "Scan History",
    "app.nav.audit": "Rule Audit",
    "app.audit.title": "Project Rule Audit & Meta-Router Compiler",
    "app.audit.subtitle": "Scan .cursor/rules, CLAUDE.md, and AGENTS.md to measure token bloat, compile multi-target Meta-Router prompts, and export rules safely.",
    "app.audit.run_btn": "Run Audit",
    "app.nav.guide": "Quick Start",
    "app.nav.guide_badge": "Setup",
    "app.nav.guide_title": "Quick Start (Fast Integration)",
    "app.nav.scenarios": "Common Scenarios",
    "app.nav.scenarios_badge": "Top",
    "app.nav.scenarios_title": "Common Scenarios (1-Click Copy Prompts)",
    "app.nav.faq": "FAQ",
    "app.nav.theme_title": "Switch Theme",
    "app.nav.theme_light": "Daylight",
    "app.nav.theme_dark": "Obsidian Mica",
    "app.nav.language": "Language",
    "app.nav.language_title": "Switch Language (中文 / English)",
    "app.nav.settings": "Settings",
    "app.nav.settings_title": "Settings, Version & Updates",
    "app.nav.update_badge": "Update",
    "app.nav.collapse_title": "Collapse / Expand Sidebar",
    "app.nav.back_label": "Back",
    "app.nav.forward_label": "Forward",

    "app.onboarding.badge": "First-Run Onboarding",
    "app.onboarding.title": "Welcome to OhMySkills (100% Local, Zero Upload)",
    "app.onboarding.desc": "No local files have been scanned yet. Run a quick scan to auto-detect installed AI assistants, skills, and chat logs.",
    "app.onboarding.btn_scan": "Scan Local Skills & Chats",
    "app.onboarding.btn_sync": "Sync Skills to Assistants",

    "app.hud.editors_label": "Installed AI Assistants",
    "app.hud.editors_unit": "assistants",
    "app.hud.editors_sub": "Click to filter skills by assistant",
    "app.hud.calls_label": "Total Skill Invocations",
    "app.hud.calls_unit": "calls",
    "app.hud.calls_sub_all": "All AI assistants combined",
    "app.hud.sessions_label": "Recovered Conversations",
    "app.hud.sessions_unit": "chats",
    "app.hud.sessions_sub": "Cross-assistant chat history",
    "app.hud.skills_label": "Available Local Skills",
    "app.hud.skills_unit": "skills",
    "app.hud.autoscan_ready": "Auto-scan ready",

    "app.dash.matrix_title": "Installed AI Assistants",
    "app.dash.matrix_all_badge": "All AI Assistants",
    "app.dash.matrix_desc": "Grouped by AI assistants found on this machine. Click any card to inspect its top skills and recent chats.",
    "app.dash.btn_view_all": "View All Assistants",
    "app.dash.btn_scan_now": "Scan Now",
    "app.dash.btn_scan_now_title": "Refresh local skills and chat index immediately",
    "app.dash.btn_open_skills": "Open in Catalog",
    "app.dash.top_skills_title": "Most Used Skills",
    "app.dash.top_skills_sub": "Ranked by real cross-assistant usage frequency. Click for details.",
    "app.dash.btn_all_skills": "All Skills",
    "app.dash.recent_sessions_title": "Recent Chat Activity",
    "app.dash.recent_sessions_sub": "Latest active conversations across AI assistants",
    "app.dash.btn_all_sessions": "All Chats",

    "app.guide.title": "Quick Start: Multi-Assistant Integration",
    "app.guide.badge": "Quick Setup",
    "app.guide.desc": "Copy the universal prompt below to any AI assistant, or pick a ready-made prompt from Common Scenarios.",
    "app.guide.btn_scenarios": "Common Scenarios",
    "app.guide.btn_faq": "FAQ",
    "app.guide.btn_enter_skills": "Open Skills Catalog",
    "app.guide.purpose_title": "What It Does",
    "app.guide.purpose_badge": "Free & Local · Zero Upload",
    "app.guide.feat1_title": "Store Skills in One Place",
    "app.guide.feat1_desc": "Organize skills once instead of reconfiguring every project.",
    "app.guide.feat2_title": "Sync to All AI Assistants",
    "app.guide.feat2_desc": "Auto-detects Antigravity, Claude, Codex, Cursor, Qoder, and more.",
    "app.guide.feat3_title": "Never Lose Past Chats",
    "app.guide.feat3_desc": "Index chat logs and working prompts across assistants for instant search.",
    "app.guide.feat4_title": "Discover Missing Skills",
    "app.guide.feat4_desc": "Let your AI search public skill hubs, audit safety, and install locally.",
    "app.guide.feat5_title": "Safe & 100% Offline",
    "app.guide.feat5_desc": "No account or login needed. All scans and logs stay on your drive.",
    "app.guide.hubs_title": "Built-In Skill Hubs",
    "app.guide.hubs_cta": "Explore",
    "app.guide.prompt_title": "Universal Prompt for Any AI Assistant",
    "app.guide.prompt_badge": "Copy Once · Works Everywhere",
    "app.guide.step1": "1. Copy this prompt",
    "app.guide.step2": "2. Paste into any AI assistant",
    "app.guide.step3": "3. Auto-check & start working",
    "app.guide.btn_copy": "Copy Prompt",
    "app.guide.btn_copy_go": "Copy & Open Catalog",

    "app.scenarios.badge": "Common Scenarios",
    "app.scenarios.title": "Pick a scenario, copy the prompt, and paste into any AI assistant",
    "app.scenarios.count": "{count} prompts",
    "app.scenarios.desc": "Covers multi-assistant sync, chat recovery, skill hubs, debugging, and daily office workflows.",
    "app.scenarios.btn_guide": "Quick Setup",
    "app.scenarios.cat_all": "All ({count})",
    "app.scenarios.cat_sync": "Sync ({count})",
    "app.scenarios.cat_history": "History ({count})",
    "app.scenarios.cat_download": "Skill Hubs ({count})",
    "app.scenarios.cat_dev": "Coding ({count})",
    "app.scenarios.cat_office": "Office ({count})",
    "app.scenarios.prefix_label": "Auto-prepend \"Check local skills first, then search hubs\"",
    "app.scenarios.prefix_title": "When enabled, prepends a local-first lookup instruction to copied prompts",
    "app.scenarios.search_placeholder": "Search scenarios...",

    "app.skills.search_placeholder": "Search skill name, triggers, description, prompt, or AI assistant...",
    "app.skills.clear_search": "Clear search",
    "app.skills.sort_calls": "Most Used",
    "app.skills.sort_recent": "Recently Used",
    "app.skills.sort_name": "Name (A-Z)",
    "app.skills.btn_scan_dirs": "Scan Folders",
    "app.skills.btn_scan_dirs_title": "Manage skill scan directories and rules",
    "app.skills.btn_reset": "Reset",
    "app.skills.source_label": "Source:",
    "app.skills.source_all": "All",
    "app.skills.source_builtin": "Built-in",
    "app.skills.source_custom": "Custom",
    "app.skills.domain_label": "Domain:",
    "app.skills.domain_all": "All Domains",
    "app.skills.domain_governance": "Governance & Dev",
    "app.skills.domain_dingtalk": "DingTalk Collab",
    "app.skills.domain_gstack": "Engineering Workflow",
    "app.skills.domain_platform": "Enterprise Platform",
    "app.skills.domain_hardware": "AI & Peripherals",
    "app.skills.domain_efficiency": "Office & Diagrams",
    "app.skills.bilingual_badge": "Bilingual",
    "app.skills.count_zero": "0 items",

    "app.sessions.search_placeholder": "Search prompts, AI replies, skill names, or session ID...",
    "app.sessions.has_resp_btn": "With Reply",
    "app.sessions.has_resp_title": "Show only conversations that include AI assistant replies",
    "app.sessions.sort_label": "Sort:",
    "app.sessions.sort_time_desc": "Newest First",
    "app.sessions.sort_time_asc": "Oldest First",
    "app.sessions.sort_turns_desc": "Most Turns",
    "app.sessions.sort_skills_desc": "Most Skills",
    "app.sessions.sort_prompt_len": "Longest Prompt",
    "app.sessions.sort_resp_len": "Longest Reply",
    "app.sessions.assoc_label": "Link Status:",
    "app.sessions.assoc_all": "All",
    "app.sessions.assoc_only": "With Skills Only",
    "app.sessions.match_zero": "0 matches",

    "app.scans.tab_history": "History",
    "app.scans.tab_rules": "Settings",
    "app.scans.autoscan_enabled": "Auto-Scan Enabled",
    "app.scans.btn_scan_now": "Scan Now",
    "app.scans.filter_trigger": "Trigger:",
    "app.scans.trigger_all": "All Sources",
    "app.scans.trigger_manual": "Manual",
    "app.scans.trigger_startup": "Startup",
    "app.scans.trigger_scheduled": "Scheduled",
    "app.scans.trigger_cli": "CLI / Daemon",
    "app.scans.filter_status": "Status:",
    "app.scans.status_all": "All Statuses",
    "app.scans.status_success": "Success",
    "app.scans.status_partial": "Partial Warning",
    "app.scans.status_failed": "Failed",
    "app.scans.btn_clear": "Clear History",
    "app.scans.count_zero": "0 records",
    "app.scans.auto_enable_title": "Enable Auto-Scan",
    "app.scans.auto_enable_desc": "Run incremental scans in background on schedule",
    "app.scans.auto_startup_title": "Scan on Startup",
    "app.scans.auto_startup_desc": "Run a silent scan when the workbench opens",
    "app.scans.auto_interval_title": "Scan Interval",
    "app.scans.auto_last_default": "Last auto-scan: -",
    "app.scans.interval_0": "Manual / Startup Only",
    "app.scans.interval_15": "Every 15 min",
    "app.scans.interval_30": "Every 30 min",
    "app.scans.interval_60": "Every 1 hour",
    "app.scans.interval_180": "Every 3 hours",
    "app.scans.global_rules_title": "Global Default Rules",
    "app.scans.global_rules_desc": "Directories without custom overrides inherit these defaults",
    "app.scans.btn_save_rules": "Save Rules",
    "app.scans.btn_save_and_scan": "Save & Scan Now",
    "app.scans.default_depth": "Default Max Depth",
    "app.scans.depth_0": "0 (Current folder only)",
    "app.scans.depth_1": "1 level deep",
    "app.scans.depth_2": "2 levels deep (Default)",
    "app.scans.depth_3": "3 levels deep",
    "app.scans.depth_4": "4 levels deep",
    "app.scans.default_patterns": "Match Patterns (comma-separated)",
    "app.scans.default_excludes": "Excluded Folders (comma-separated)",
    "app.scans.dir_list_title": "Scan Directories",
    "app.scans.loading": "Loading...",
    "app.scans.btn_enable_all": "Enable All",
    "app.scans.btn_disable_all": "Disable All",
    "app.scans.btn_add_dir": "Add Custom Folder",
    "app.scans.search_dirs_placeholder": "Search folder name, path, or AI assistant...",

    "app.faq.badge": "FAQ",
    "app.faq.badge_live": "Updated",
    "app.faq.title": "Frequently Asked Questions (FAQ)",
    "app.faq.subtitle": "Answers about OhMySkills workflow, multi-assistant sync, local governance, and privacy.",
    "app.faq.btn_back_guide": "Back to Quick Start",
    "app.faq.q1": "Do I need to pay, create an account, or use the terminal?",
    "app.faq.a1": "No. It is free for personal and internal company use. No login required; scanning, syncing, and searching chats all work via point-and-click.",
    "app.faq.q2": "Do I need to keep the desktop app open while using my AI assistants?",
    "app.faq.a2": "No. Once synced, Cursor, Claude Code, Codex, and other assistants use your skills directly even when this window is closed.",
    "app.faq.q3": "Will syncing overwrite my own custom skills?",
    "app.faq.a3": "No. Existing independent skill directories are skipped, and conflicting links or names are backed up locally before changes.",
    "app.faq.q4": "What if I forget a skill's exact name?",
    "app.faq.a4": "Just describe what you need (e.g. 'write my weekly report') or copy a prompt from Quick Start → Common Scenarios. Your assistant will pick the right skill.",
    "app.faq.q5": "Are my chats or private skills uploaded anywhere?",
    "app.faq.a5": "Never. Everything runs 100% locally on your machine with zero cloud servers or telemetry. Source code is open-source on GitHub under the MIT License.",
    "app.faq.q6": "How do I find new skills if none match locally?",
    "app.faq.a6": "Browse built-in hubs (skills.sh, cursor.directory, Smithery) from Quick Start, or let your AI assistant search, verify safety, and install locally.",
    "app.faq.q7": "Which AI assistants and chat logs are supported?",
    "app.faq.a7": "Skill sync supports 40+ assistants including Antigravity, Claude Code, Cursor, Codex, Windsurf, Copilot, Trae, Qoder, and Zed. Chat history indexing supports Antigravity, Claude Code, Codex, and Qoder.",
    "app.faq.q8": "How do I sync newly added or edited skills?",
    "app.faq.a8": "Click 'Scan Now' and then sync to assistants, or enable scheduled auto-scan under Scan History → Settings.",
    "app.faq.btn_view_guide": "View Quick Start Guide",

    "app.about.tab_info": "About",
    "app.about.tab_history": "Release Notes",
    "app.about.btn_check_update": "Check for Updates",
    "app.about.tagline": "AI Agent Rules & Skills Governance Workbench",
    "app.about.skipped_prefix": "Skipped version",
    "app.about.btn_unskip": "Unskip",
    "app.about.cli_title": "Command Line Tool (ohmyskills)",
    "app.about.cli_desc": "Index local skill vaults, sync across assistants, or upgrade via CLI",
    "app.about.btn_copy_cli": "Copy Install Command",
    "app.about.autocheck_title": "Auto-Check & Prompt on Interaction",
    "app.about.autocheck_desc": "Checks GitHub Releases on launch and when you interact with the app (no background polling, 60s throttle); pops up an upgrade prompt for your confirmation",
    "app.about.scandirs_title": "Custom Skill Scan Folders",
    "app.about.scandirs_desc": "Add project folders alongside the default vault (saved to ~/.ohmyskills/scan_dirs.json)",
    "app.about.btn_manage_dirs": "Manage Folders",
    "app.about.source_title": "Update Source & Last Check",
    "app.about.source_default": "GitHub: aquarkgn/ohmyskills · Not checked yet",
    "app.about.btn_view_releases": "View Releases",
    "app.about.card_author": "Author",
    "app.about.card_repo": "Repository",
    "app.about.card_history": "Version History",
    "app.about.card_history_desc": "Browse past releases and changelogs",
    "app.about.card_feedback": "Feedback",
    "app.about.card_feedback_desc": "Report bugs or request features",
    "app.about.history_title": "GitHub Releases History",
    "app.about.history_sub": "Synced from aquarkgn/ohmyskills official releases",
    "app.about.btn_reload": "Reload",
    "app.about.btn_github": "Open GitHub",
    "app.about.history_placeholder": "Click 'Release Notes' to load remote release history",

    "app.popover.desc_label": "Description",
    "app.popover.raw_label": "Original Specification",
    "app.popover.triggers_label": "Triggers",
    "app.popover.prompts_label": "Executable Prompts (Click to Copy)",
    "app.popover.click_copy": "Click to copy",
    "app.popover.copy_full_prompt": "Copy Full Prompt",
    "app.popover.prompt_content_label": "PROMPT CONTENT:",
    "app.popover.prev_turn": "Prev Turn",
    "app.popover.next_turn": "Next Turn",
    "app.popover.user_prompt": "User Prompt",
    "app.popover.copy_prompt": "Copy Prompt",
    "app.popover.ai_reply": "AI Assistant Reply",
    "app.popover.copy_reply": "Copy Full Reply",

    "app.modal.close": "Close",
    "app.modal.cancel": "Cancel",
    "app.modal.add": "Add",
    "app.modal.browse": "Browse",
    "app.modal.registries_title": "Global Agent Skills Ecosystem",
    "app.modal.registries_desc": "Trusted skill registries natively supported for search, indexing, and 1-click install",
    "app.registry.title": "Private Skills Registry",
    "app.registry.desc": "Zero-backend local/Git sources with fail-closed security checks and skills.lock.json pinning.",
    "app.registry.refresh": "Refresh",
    "app.registry.desktop_only": "Private registry management runs locally in the desktop app or via `ohmyskills source <add|list|sync|status>`.",
    "app.registry.loading": "Loading sources...",
    "app.registry.empty": "No private sources configured yet. Add a local folder or Git repo below.",
    "app.registry.dry_run": "Dry-run",
    "app.registry.diff": "Diff",
    "app.registry.conflicts_title": "Multi-source Skill Conflicts",
    "app.registry.diff_title": "Source Diff",
    "app.registry.diff_clean": "No pending differences against skills.lock.json.",
    "app.registry.sync": "Sync",
    "app.registry.remove": "Remove",
    "app.registry.add_title": "Add Private Source",
    "app.registry.add_btn": "Add Source",
    "app.registry.env_hint": "Credentials must use env var names only. Plaintext tokens are rejected.",
    "app.modal.update_title": "Update Available",
    "app.modal.update_notes": "Release Notes",
    "app.modal.copy_cli": "Copy CLI",
    "app.modal.skip_version": "Skip This Version",
    "app.modal.update_now": "Update Now",
    "app.modal.update_download": "Download Update",
    "app.modal.update_retry": "Retry Download",
    "app.modal.update_cancel_download": "Cancel Download",
    "app.modal.update_install_restart": "Install & Restart",
    "app.modal.update_manual": "Manual Download",
    "app.modal.update_reveal": "Reveal Package",
    "app.modal.update_verified_title": "Update verified and ready to install",
    "app.modal.scandirs_title": "Custom Skill Scan Folders",
    "app.modal.scandirs_desc": "Add local project or custom directories alongside the default vault (SKILL.md & .md)",
    "app.modal.scandirs_placeholder": "Enter folder path, e.g. ~/Project/my-skills or /Users/.../skills",
    "app.modal.scandirs_persist": "Saved to ~/.ohmyskills/scan_dirs.json",
    "app.modal.add_rule_title": "Add Custom Scan Folder",
    "app.modal.add_rule_desc": "Choose a local folder and recursion depth, then click 'Save Rules' to apply",
    "app.modal.common_dirs": "Common folders:",
    "app.modal.dir_path": "Folder Path",
    "app.modal.choose_dir": "Choose Folder",
    "app.modal.add_rule_placeholder": "Click Choose Folder or enter e.g. ~/Project/my-skills",
    "app.modal.depth_option": "Scan Depth",
    "app.modal.depth_follow": "Follow Global Default",
    "app.modal.auto_include": "Include in Auto-Scan",
    "app.modal.confirm_add": "Add Folder",
    "app.modal.scan_detail_title": "Scan Record Details",
    "app.modal.copy_json": "Copy JSON",
    "app.modal.lightbox_title": "Image Preview",
    "app.modal.copy_path": "Copy Path"
  },

  zh: {
    // Page & Brand & Header
    "page.title": "OhMySkills — 把多个 AI 助手的技能和历史对话收在一起的免费本地工具",
    "brand.open_source": "MIT 开源",
    "brand.badge": "永久免费 • MIT 开源",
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
    "hero.badge_free": "MIT 开源 · 永久免费",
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
    "showcase.tab_dashboard": "概览仪表盘",
    "showcase.tab_skills": "技能库",
    "showcase.tab_editors": "扫描规则与目录",
    "showcase.tab_audit": "规则体检",
    "showcase.tab_sessions": "对话历史",
    "showcase.win_demo": "OhMySkills 桌面端 — 四大核心界面演示",
    "showcase.cap_demo": "概览仪表盘 • 技能库 • 扫描规则与目录 • 规则体检 • 对话历史",
    "showcase.win_dashboard": "OhMySkills 桌面端 — 概览仪表盘",
    "showcase.cap_dashboard": "已安装 AI 助手 • 累计调用 • 已找回对话 • 本机可用技能",
    "showcase.win_skills": "OhMySkills 桌面端 — 技能库",
    "showcase.cap_skills": "⌘K 全局搜索 • 按助手与领域筛选 • 一键复制提示词",
    "showcase.win_editors": "OhMySkills 桌面端 — 扫描记录与规则",
    "showcase.cap_editors": "定时自动扫描 • 全局默认规则 • 自定义与 AI 助手目录",
    "showcase.win_audit": "OhMySkills 桌面端 — 规则体检与导出",
    "showcase.cap_audit": "8 规则健康检查 • Token 节省 • Meta-Router • Dry-Run 导出",
    "showcase.win_sessions": "OhMySkills 桌面端 — 对话历史",
    "showcase.cap_sessions": "跨助手对话汇总 • 搜索提示词与回复 • 查看完整轮次",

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
    "features.card4_desc": "没有后台服务器，不要求注册登录，也不会把你的聊天记录、代码和私有技能传到网上。项目源码在 GitHub 开源（MIT 协议），安全心里有数。",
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
    "faq.a1": "永久免费，不用注册登录，也没有技能数量限制。代码在 GitHub 上开源（MIT 协议），不存在隐藏收费。",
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
    "footer.copyright": "© 2026 OhMySkills · MIT 开源协议 · 免费使用",
    "footer.rights": "• 本地技能与对话中心 • 100% 离线运行",
    "footer.cli": "本地 CLI",
    "footer.changelog": "更新日志",
    "footer.sitemap": "站点地图",
    "footer.github": "GitHub 代码仓库",

    // Alerts / Toasts
    "toast.copied_editor": "已复制 {name} 安装提示词",
    "toast.editor_sync_hint": "桌面客户端可自动探测并同步 {name} 技能目录",
    "alert.autofix_success": "自愈完成！成功修复 {count} 处规则冲突与膨胀，健康评级升级为 {grade} ({score}/100)！",
    "alert.saved_preset": "工作区预设 '{name}' 已保存成功！",
    "alert.prompt_copied": "已复制规则 '{name}' 正文至剪贴板！",
    "alert.enter_preset_name": "请输入该工作区预设名称:",

    // Desktop App (app.html)
    "app.page.title": "OhMySkills - AI 技能与会话调用本地控制台 • Local Workbench",
    "app.brand.subtitle": "空间液态光学工作台",
    "app.nav.dashboard": "概览仪表盘",
    "app.nav.spotlight": "全局检索",
    "app.nav.spotlight_title": "全局模糊搜索 (⌘K)",
    "app.nav.skills": "技能库",
    "app.nav.sessions": "对话历史",
    "app.nav.scans": "扫描记录",
    "app.nav.audit": "规则体检",
    "app.audit.title": "项目规则体检与 Meta-Router 编译",
    "app.audit.subtitle": "扫描项目目录中的 .cursor/rules、CLAUDE.md 与 AGENTS.md，量化常驻 Token 膨胀，编译多目标路由 Prompt 并支持项目级导出。",
    "app.audit.run_btn": "开始规则体检",
    "app.nav.guide": "快速上手",
    "app.nav.guide_badge": "接入",
    "app.nav.guide_title": "快速上手（快速接入）",
    "app.nav.scenarios": "常用场景",
    "app.nav.scenarios_badge": "推荐",
    "app.nav.scenarios_title": "常用场景（直接复制提示词）",
    "app.nav.faq": "常见问题",
    "app.nav.theme_title": "切换主题",
    "app.nav.theme_light": "日光柔光",
    "app.nav.theme_dark": "暗夜 Mica",
    "app.nav.language": "界面语言",
    "app.nav.language_title": "切换界面语言 (中文 / English)",
    "app.nav.settings": "设置",
    "app.nav.settings_title": "设置、版本与检查更新",
    "app.nav.update_badge": "发现新版",
    "app.nav.collapse_title": "收起/展开侧边栏",
    "app.nav.back_label": "后退",
    "app.nav.forward_label": "前进",

    "app.onboarding.badge": "首次启动引导",
    "app.onboarding.title": "欢迎使用 OhMySkills（纯本地运行，不上报数据）",
    "app.onboarding.desc": "还没扫描过电脑上的文件。点一下扫描，就能自动找出你装了哪些 AI 助手、有哪些技能和对话记录。",
    "app.onboarding.btn_scan": "扫描本机技能和对话",
    "app.onboarding.btn_sync": "同步技能到各 AI 助手",

    "app.hud.editors_label": "本机已安装 AI 助手",
    "app.hud.editors_unit": "个助手",
    "app.hud.editors_sub": "点击按 AI 助手筛选技能",
    "app.hud.calls_label": "累计使用技能",
    "app.hud.calls_unit": "次调用",
    "app.hud.calls_sub_all": "全部 AI 助手汇总",
    "app.hud.sessions_label": "已找回对话",
    "app.hud.sessions_unit": "段对话",
    "app.hud.sessions_sub": "各助手历史对话汇总",
    "app.hud.skills_label": "本机可用技能",
    "app.hud.skills_unit": "个技能",
    "app.hud.autoscan_ready": "自动扫描已就绪",

    "app.dash.matrix_title": "本机已装 AI 助手",
    "app.dash.matrix_all_badge": "全部 AI 助手",
    "app.dash.matrix_desc": "按电脑里装好的 AI 助手分类展示，点一下卡片就能看它常用的技能和最近对话",
    "app.dash.btn_view_all": "查看全部助手",
    "app.dash.btn_scan_now": "立即扫描",
    "app.dash.btn_scan_now_title": "立即刷新本地技能与会话索引",
    "app.dash.btn_open_skills": "在技能库查看",
    "app.dash.top_skills_title": "高频调用技能排行",
    "app.dash.top_skills_sub": "按全部 AI 助手跨端实际调用频次降序排列，点击可查看详情",
    "app.dash.btn_all_skills": "全部技能",
    "app.dash.recent_sessions_title": "最近会话活动",
    "app.dash.recent_sessions_sub": "最近活跃的 AI 助手对话记录",
    "app.dash.btn_all_sessions": "全部会话",

    "app.guide.title": "快速上手：多助手快速接入指南",
    "app.guide.badge": "快速接入",
    "app.guide.desc": "复制通用引导词发给 AI 助手就能直接开始；也可以去左侧「常用场景」里挑一段话直接用。",
    "app.guide.btn_scenarios": "常用场景",
    "app.guide.btn_faq": "常见问题",
    "app.guide.btn_enter_skills": "进入技能库",
    "app.guide.purpose_title": "能帮你做什么",
    "app.guide.purpose_badge": "纯本地免费 · 不上传任何记录",
    "app.guide.feat1_title": "技能一处存好",
    "app.guide.feat1_desc": "把技能收在一起整理，不用每个项目重新配置一遍。",
    "app.guide.feat2_title": "同步到所有 AI 助手",
    "app.guide.feat2_desc": "自动找到 Antigravity、Claude、Codex、Cursor、Qoder 等目录。",
    "app.guide.feat3_title": "历史对话不再丢",
    "app.guide.feat3_desc": "把各助手的聊天记录和好用的提示词集中保存，随时搜出来用。",
    "app.guide.feat4_title": "缺技能直接去平台找",
    "app.guide.feat4_desc": "本机找不到时，让 AI 去公开技能平台搜、检查安全再装到本地。",
    "app.guide.feat5_title": "纯本地运行更安全",
    "app.guide.feat5_desc": "不用注册登录，扫描和记录都在自己电脑里，不上报任何数据。",
    "app.guide.hubs_title": "附加技能平台入口",
    "app.guide.hubs_cta": "去看看",
    "app.guide.prompt_title": "发给 AI 助手的通用引导词",
    "app.guide.prompt_badge": "复制一次 · 各助手通用",
    "app.guide.step1": "1. 复制这段话",
    "app.guide.step2": "2. 粘贴给任意 AI 助手",
    "app.guide.step3": "3. 自动检查并开始干活",
    "app.guide.btn_copy": "复制这段话",
    "app.guide.btn_copy_go": "复制并看技能库",

    "app.scenarios.badge": "常用场景",
    "app.scenarios.title": "挑一个场景直接复制，发给 AI 助手就能用",
    "app.scenarios.count": "共 {count} 条",
    "app.scenarios.desc": "覆盖多助手同步、找回历史对话、技能平台找技能、写代码查错与日常办公高频提示词。",
    "app.scenarios.btn_guide": "快速接入",
    "app.scenarios.cat_all": "全部场景 ({count})",
    "app.scenarios.cat_sync": "多助手同步 ({count})",
    "app.scenarios.cat_history": "找回对话 ({count})",
    "app.scenarios.cat_download": "技能平台 ({count})",
    "app.scenarios.cat_dev": "写代码查错 ({count})",
    "app.scenarios.cat_office": "日常办公 ({count})",
    "app.scenarios.prefix_label": "自动附带「优先用本机技能，没有再去平台找」",
    "app.scenarios.prefix_title": "开启后会在复制的提示词前自动加上「先查本机技能，没有再去平台下载」",
    "app.scenarios.search_placeholder": "搜场景关键词...",

    "app.skills.search_placeholder": "搜索技能名称、触发词、描述、提示词或 AI 助手...",
    "app.skills.clear_search": "清空搜索",
    "app.skills.sort_calls": "调用次数降序",
    "app.skills.sort_recent": "最近使用时间",
    "app.skills.sort_name": "技能名称 (A-Z)",
    "app.skills.btn_scan_dirs": "扫描目录",
    "app.skills.btn_scan_dirs_title": "管理技能扫描目录与配置规则",
    "app.skills.btn_reset": "重置",
    "app.skills.source_label": "来源:",
    "app.skills.source_all": "全部",
    "app.skills.source_builtin": "官方内置",
    "app.skills.source_custom": "自定义技能",
    "app.skills.domain_label": "领域:",
    "app.skills.domain_all": "全部领域",
    "app.skills.domain_governance": "治理与开发底座",
    "app.skills.domain_dingtalk": "钉钉企业协同",
    "app.skills.domain_gstack": "研发质量工作流",
    "app.skills.domain_platform": "企业平台与服务",
    "app.skills.domain_hardware": "AI与设备外设",
    "app.skills.domain_efficiency": "办公效能与图表",
    "app.skills.bilingual_badge": "双语对照",
    "app.skills.count_zero": "共 0 项",

    "app.sessions.search_placeholder": "检索提示词、AI 回复内容、技能名称或会话 ID...",
    "app.sessions.has_resp_btn": "含AI回复",
    "app.sessions.has_resp_title": "只查看包含 AI 助手回复记录的会话",
    "app.sessions.sort_label": "排序:",
    "app.sessions.sort_time_desc": "最新时间优先",
    "app.sessions.sort_time_asc": "最早时间优先",
    "app.sessions.sort_turns_desc": "对话轮次最多",
    "app.sessions.sort_skills_desc": "关联技能最多",
    "app.sessions.sort_prompt_len": "提问内容最长",
    "app.sessions.sort_resp_len": "AI 回复最详尽",
    "app.sessions.assoc_label": "关联状态:",
    "app.sessions.assoc_all": "全部",
    "app.sessions.assoc_only": "仅有关联技能",
    "app.sessions.match_zero": "共匹配 0 条记录",

    "app.scans.tab_history": "记录",
    "app.scans.tab_rules": "设置",
    "app.scans.autoscan_enabled": "自动扫描已启用",
    "app.scans.btn_scan_now": "立即执行扫描",
    "app.scans.filter_trigger": "触发来源:",
    "app.scans.trigger_all": "全部来源",
    "app.scans.trigger_manual": "手动扫描",
    "app.scans.trigger_startup": "启动自动",
    "app.scans.trigger_scheduled": "定时自动",
    "app.scans.trigger_cli": "CLI / 后台服务",
    "app.scans.filter_status": "状态:",
    "app.scans.status_all": "全部状态",
    "app.scans.status_success": "成功",
    "app.scans.status_partial": "部分警告",
    "app.scans.status_failed": "失败",
    "app.scans.btn_clear": "清空记录",
    "app.scans.count_zero": "共 0 条记录",
    "app.scans.auto_enable_title": "开启自动扫描",
    "app.scans.auto_enable_desc": "按设定周期在后台自动增量扫描",
    "app.scans.auto_startup_title": "启动时自动扫描",
    "app.scans.auto_startup_desc": "打开工作台后静默执行一次扫描",
    "app.scans.auto_interval_title": "定时扫描周期",
    "app.scans.auto_last_default": "上次自动扫描: -",
    "app.scans.interval_0": "仅手动/启动",
    "app.scans.interval_15": "每 15 分钟",
    "app.scans.interval_30": "每 30 分钟",
    "app.scans.interval_60": "每 1 小时",
    "app.scans.interval_180": "每 3 小时",
    "app.scans.global_rules_title": "全局默认规则",
    "app.scans.global_rules_desc": "未单独覆写的目录默认继承以下策略",
    "app.scans.btn_save_rules": "保存规则",
    "app.scans.btn_save_and_scan": "保存并立即扫描",
    "app.scans.default_depth": "全局默认递归深度",
    "app.scans.depth_0": "0（仅当前目录）",
    "app.scans.depth_1": "1 层子目录",
    "app.scans.depth_2": "2 层子目录（默认）",
    "app.scans.depth_3": "3 层子目录",
    "app.scans.depth_4": "4 层子目录",
    "app.scans.default_patterns": "全局匹配模式（逗号分隔）",
    "app.scans.default_excludes": "全局排除目录（逗号分隔）",
    "app.scans.dir_list_title": "扫描目录列表",
    "app.scans.loading": "加载中...",
    "app.scans.btn_enable_all": "全部开启",
    "app.scans.btn_disable_all": "全部停用",
    "app.scans.btn_add_dir": "添加自定义目录",
    "app.scans.search_dirs_placeholder": "搜索目录名称、路径或 AI 助手...",

    "app.faq.badge": "常见问题与解答 · FAQ",
    "app.faq.badge_live": "持续更新",
    "app.faq.title": "常用问题解答 (FAQ)",
    "app.faq.subtitle": "关于 OhMySkills 的使用流程、多端支持、全局管理及安全保障的常见疑问解答。",
    "app.faq.btn_back_guide": "返回快速上手",
    "app.faq.q1": "需要付费、注册账号，或者懂命令行吗？",
    "app.faq.a1": "都不用。软件对个人和公司内部使用免费，打开即用，不用注册登录，扫描、同步技能、查对话记录都可以点鼠标完成。",
    "app.faq.q2": "平时用 AI 助手时，需要一直开着这个桌面端吗？",
    "app.faq.a2": "不需要。同步好之后，关掉这个窗口也不影响 Cursor、Claude、Codex 等 AI 助手照常使用你的技能；需要找历史对话或下载新技能时再打开就行。",
    "app.faq.q3": "同步技能的时候，会把我原本自己写的东西覆盖掉吗？",
    "app.faq.a3": "不会。如果某个 AI 助手里已经放了你自己的独立技能目录，同步会跳过它；遇到同名或旧链接冲突，也会先自动备份到本机备份文件夹里。",
    "app.faq.q4": "我不记得技能叫什么名字，怎么让 AI 助手帮我用？",
    "app.faq.a4": "不用背名字。直接说你要办什么事（比如「帮我写周报」「把会议记录整理成待办」），或者去「快速上手 → 常用场景」里复制一段话发给 AI 助手，它会自己找最合适的那一个。",
    "app.faq.q5": "我的对话记录和私有技能会传到外部服务器吗？",
    "app.faq.a5": "不会。软件 100% 在你的电脑本地运行，没有任何云端服务器或统计上报。源码在 GitHub 开源（MIT 协议），随时可查。",
    "app.faq.q6": "电脑里没有现成技能，怎么去技能平台找新的？",
    "app.faq.a6": "可以从「快速上手」点开技能平台（skills.sh、cursor.directory、Smithery），也可以直接复制带平台检索的引导词发给 AI 助手，让它帮你在网上找高口碑技能、先查安全再装进本机。",
    "app.faq.q7": "支持哪些 AI 助手？历史对话都能找回来吗？",
    "app.faq.a7": "已覆盖 Antigravity、Claude Code、Cursor、Codex、Windsurf、VS Code Copilot、Trae、Qoder、Zed 等 40 多款常见 AI 助手的技能同步；其中对话记录目前支持本地汇总 Antigravity、Claude Code、Codex 与 Qoder。",
    "app.faq.q8": "新加了技能或改了内容，怎么同步到其他助手？",
    "app.faq.a8": "回到软件点一下「立即扫描」，再点「同步本机 AI 助手」就能把最新改动对齐到各助手；也可以在「扫描记录」里打开定时自动扫描，省得每次手动点。",
    "app.faq.btn_view_guide": "查看快速上手引导",

    "app.about.tab_info": "关于",
    "app.about.tab_history": "更新记录",
    "app.about.btn_check_update": "检查更新",
    "app.about.tagline": "AI Agent 规则与技能治理工作台",
    "app.about.skipped_prefix": "已跳过版本",
    "app.about.btn_unskip": "取消跳过",
    "app.about.cli_title": "命令行工具 (ohmyskills)",
    "app.about.cli_desc": "通过 CLI 极速索引本地技能冷库、多端分发或一键升级客户端",
    "app.about.btn_copy_cli": "复制安装命令",
    "app.about.autocheck_title": "操作时自动检查并弹窗提示更新",
    "app.about.autocheck_desc": "启动及鼠标/键盘操作客户端时即时检测 GitHub Releases 新版（无后台轮询，60 秒节流），发现更新立即强制弹出提示，由你确认是否升级",
    "app.about.scandirs_title": "自定义技能扫描目录",
    "app.about.scandirs_desc": "除默认技能冷库外，可追加项目目录（持久化至 ~/.ohmyskills/scan_dirs.json）",
    "app.about.btn_manage_dirs": "管理目录",
    "app.about.source_title": "更新源与最近检测",
    "app.about.source_default": "GitHub: aquarkgn/ohmyskills · 尚未检测",
    "app.about.btn_view_releases": "查看 Releases",
    "app.about.card_author": "主作者",
    "app.about.card_repo": "代码仓库",
    "app.about.card_history": "版本演进",
    "app.about.card_history_desc": "查看历史 Release 与变更摘要",
    "app.about.card_feedback": "意见反馈",
    "app.about.card_feedback_desc": "报告问题或提交功能建议",
    "app.about.history_title": "GitHub Releases 更新记录",
    "app.about.history_sub": "同步自 aquarkgn/ohmyskills 正式发布列表",
    "app.about.btn_reload": "重新加载",
    "app.about.btn_github": "前往 GitHub",
    "app.about.history_placeholder": "点击「更新记录」自动加载远端 Release 历史",

    "app.popover.desc_label": "功能描述 (Description)",
    "app.popover.raw_label": "定义原文 (Original)",
    "app.popover.triggers_label": "触发关键词 (Triggers)",
    "app.popover.prompts_label": "可执行提示词 (Click to Copy)",
    "app.popover.click_copy": "点击直接复制",
    "app.popover.copy_full_prompt": "复制提示词全文",
    "app.popover.prompt_content_label": "提示词内容 (PROMPT CONTENT):",
    "app.popover.prev_turn": "上一轮",
    "app.popover.next_turn": "下一轮",
    "app.popover.user_prompt": "用户提问",
    "app.popover.copy_prompt": "复制提问",
    "app.popover.ai_reply": "AI 助手回答",
    "app.popover.copy_reply": "复制完整回答",

    "app.modal.close": "关闭",
    "app.modal.cancel": "取消",
    "app.modal.add": "添加",
    "app.modal.browse": "浏览",
    "app.modal.registries_title": "全球主流 Agent Skills 平台生态",
    "app.modal.registries_desc": "OhMySkills 原生支持自动检索、索引与一键装配的权威技能来源",
    "app.registry.title": "私有技能源（Registry）",
    "app.registry.desc": "零后端本地目录 / Git 仓库源，默认 fail-closed 安全快检并以 skills.lock.json 锁定版本。",
    "app.registry.refresh": "刷新",
    "app.registry.desktop_only": "私有源同步运行在桌面端本地，或通过终端执行 `ohmyskills source <add|list|sync|status>`。",
    "app.registry.loading": "正在加载私有源...",
    "app.registry.empty": "尚未配置私有技能源，可在下方登记本地目录或 Git 仓库。",
    "app.registry.dry_run": "预演",
    "app.registry.diff": "差异",
    "app.registry.conflicts_title": "多源同名技能冲突",
    "app.registry.diff_title": "源差异预览",
    "app.registry.diff_clean": "与 skills.lock.json 一致，无待同步差异。",
    "app.registry.sync": "同步",
    "app.registry.remove": "移除",
    "app.registry.add_title": "登记私有源",
    "app.registry.add_btn": "添加源",
    "app.registry.env_hint": "凭据仅填写环境变量名（如 GITLAB_TOKEN），严禁填入明文 Token。",
    "app.modal.update_title": "发现新版本",
    "app.modal.update_notes": "更新内容",
    "app.modal.copy_cli": "复制 CLI",
    "app.modal.skip_version": "跳过此版本",
    "app.modal.update_now": "立即更新",
    "app.modal.update_download": "下载更新",
    "app.modal.update_retry": "重试下载",
    "app.modal.update_cancel_download": "取消下载",
    "app.modal.update_install_restart": "立即安装并重启",
    "app.modal.update_manual": "手动下载",
    "app.modal.update_reveal": "定位安装包",
    "app.modal.update_verified_title": "安装包已下载并校验就绪",
    "app.modal.scandirs_title": "自定义技能扫描目录",
    "app.modal.scandirs_desc": "除默认技能冷库外，可追加本机项目或自定义目录（支持 SKILL.md 与 .md）",
    "app.modal.scandirs_placeholder": "输入目录路径，如 ~/Project/my-skills 或 /Users/.../skills",
    "app.modal.scandirs_persist": "配置持久化至 ~/.ohmyskills/scan_dirs.json",
    "app.modal.add_rule_title": "添加自定义扫描目录",
    "app.modal.add_rule_desc": "选择本地目录并指定独立递归深度，添加后点击「保存规则」生效",
    "app.modal.common_dirs": "常用目录:",
    "app.modal.dir_path": "目录路径",
    "app.modal.choose_dir": "选择目录",
    "app.modal.add_rule_placeholder": "点击左侧选择目录，或输入如 ~/Project/my-skills",
    "app.modal.depth_option": "扫描深度选项",
    "app.modal.depth_follow": "跟随全局默认",
    "app.modal.auto_include": "参与自动扫描",
    "app.modal.confirm_add": "确认添加",
    "app.modal.scan_detail_title": "扫描记录详情",
    "app.modal.copy_json": "复制 JSON",
    "app.modal.lightbox_title": "图片预览",
    "app.modal.copy_path": "复制路径"
  }
};

const I18n = {
  currentLang: 'en',

  init(defaultLang = 'en') {
    let savedLang = defaultLang;
    try {
      const stored = localStorage.getItem('ohmyskills_lang');
      if (stored && ['en', 'zh'].includes(stored)) {
        savedLang = stored;
      }
    } catch (e) {
      savedLang = defaultLang;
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
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('ohmyskills:langchange', { detail: { lang } }));
    }
  },

  updateLanguageToggles() {
    const pill = document.getElementById('langTogglePill');
    if (pill) {
      pill.textContent = this.currentLang === 'zh' ? '中文' : 'EN';
    }

    const btnEn = document.getElementById('lang-toggle-en');
    const btnZh = document.getElementById('lang-toggle-zh');

    if (btnEn && btnZh) {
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
    }

    document.documentElement.lang = this.currentLang === 'zh' ? 'zh-CN' : 'en';
    const titleKey = (document.body && document.body.getAttribute('data-i18n-page-title')) || 'page.title';
    const pageTitle = this.t(titleKey);
    if (pageTitle && pageTitle !== titleKey) {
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

    // 4. Title attributes (useful for collapsed sidebar tooltips)
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key) {
        el.setAttribute('title', this.t(key));
      }
    });

    // 5. Aria labels
    document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (key) {
        el.setAttribute('aria-label', this.t(key));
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
if (typeof window !== 'undefined') {
  window.I18n = I18n;
}
