/**
 * OhMySkills - Internationalization (i18n) Engine
 * Default Language: English ('en'). Supported: 'en', 'zh'.
 * Tone: Modern, engineering-grade, concise, privacy-first developer workbench.
 */

const I18N_TRANSLATIONS = {
  en: {
    // Brand & Header
    "brand.badge": "100% Free & BSL 1.1 Licensed",
    "brand.tagline": "AI Skills & Rules Governance Workbench • Zero-Backend & 100% Private",
    "nav.features": "Features",
    "nav.demos": "Showcase & Demos",
    "nav.architecture": "Architecture",
    "nav.install": "Install CLI",
    "nav.workbench": "Online Workbench",
    "nav.desktop": "Desktop App",
    "nav.registries": "Skill Registry",
    "nav.download": "Install CLI",
    "nav.story": "Architecture",
    "nav.faq": "Architecture",
    "nav.changelog": "Changelog",
    "nav.btn_demo": "Load 10x Stack Demo",
    "nav.btn_download": "Install CLI",
    "nav.btn_open_app": "Open Online App",

    // Hero Section
    "hero.badge_private": "100% Client-Side Sandbox",
    "hero.badge_free": "Forever Free • BSL 1.1",
    "hero.badge_zero_config": "Zero Backend • 0 Data Ingress",
    "hero.title_part1": "Master Your AI Agent Skills & Rules.",
    "hero.title_gradient": "Zero Context Bloat. Zero Configuration Drift.",
    "hero.subtitle": "The ultimate governance workbench for Cursor Rules, Claude Skills, Antigravity, and Windsurf. Perform instant AST linting, quantify per-turn token waste, compile modular meta-routers, and sync bi-directionally—100% private in your browser.",
    "hero.cta_open_app": "Launch Online Workbench",
    "hero.cta_demo": "Load Production Demo (Instant Health Check)",
    "hero.cta_drag": "Drop Local Project Folder",
    "hero.terminal_title": "One-line local installation via terminal",
    "hero.copy": "Copy",
    "hero.copied": "Copied!",
    "hero.editors_bar_title": "NATIVE SPECIFICATION SUPPORT FOR LEADING AI TOOLS & EDITORS",
    "hero.editors_hint": "Hover to view auto-setup prompt • Click to launch editor & install",

    // Features Bento
    "features.kicker": "Zero-Compromise Engineering",
    "features.title": "Engineered for Context Efficiency & Deterministic Prompts",
    "features.subtitle": "Eliminate static token overhead, prevent rule collisions, and maintain a single source of truth across all AI coding assistants.",
    "features.card1_title": "100% Client-Side Privacy",
    "features.card1_desc": "Executes entirely in browser memory and local CLI. Even with network disconnected, parsing and AST linting function at full speed. Your internal code standards never touch a remote server.",
    "features.card1_badge": "Zero Telemetry • Zero Ingress • Local Files",
    "features.card2_title": "Multi-Editor Incremental Log Scanner",
    "features.card2_desc": "Sub-millisecond read-only log parser for Antigravity, Claude Code, Codex, and Cursor. Deduplicates sessions with composite keys and reconstructs invocations, intents, and skills.",
    "features.card2_badge": "Read-Only • Zero Lifecycle Intrusion • Multi-Dimensional Telemetry",
    "features.card3_title": "Dynamic Meta-Router Compiler",
    "features.card3_desc": "Stops loading dozens of monolithic rule files eagerly. Compiles entire rule trees into a single lightweight on-demand routing table, trimming context load by up to 85%.",
    "features.card3_badge": "Native exports for Cursor, Claude, Antigravity & Copilot",

    // Demos & Interactive Showcase
    "demos.kicker": "Interactive Previews",
    "demos.title": "See OhMySkills in Action",
    "demos.subtitle": "Explore how OhMySkills gives deep multi-editor visibility, slashes token waste by 94%, and unifies cross-editor rule specifications.",
    "demos.tab_analytics": "Multi-Editor Analytics",
    "demos.tab_tokens": "Token Savings & Linting",
    "demos.tab_cross": "Cross-Editor Compiling",
    "demos.analytics_title": "Multi-Editor Local Session Log Scanner & 3D Perspective Analytics",
    "demos.analytics_badge": "Generated locally via: <code class=\"text-purple-300 font-mono bg-cosmos-950 px-2 py-0.5 rounded border border-purple-900\">ohmyskills open</code>",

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
    "download.kicker": "Developer Tooling",
    "download.title": "Install OhMySkills CLI",
    "download.subtitle": "File system daemon that watches rule directories and synchronizes changes across editors in sub-milliseconds.",
    "download.mac_title": "Universal Script (macOS / Linux)",
    "download.mac_desc": "Zero-dependency static installer script. Supports macOS Apple Silicon / Intel and Linux distros.",
    "download.mac_btn": "Download Script",
    "download.linux_title": "Direct Raw Script",
    "download.linux_desc": "Direct installation via GitHub raw official repository endpoint.",
    "download.linux_btn": "Copy Install Command",
    "download.win_title": "Package Managers (In Review)",
    "download.win_desc": "Homebrew Formula and NPM global packages are currently in community review.",
    "download.win_btn": "View GitHub Releases",

    // Architecture 4-Step Pipeline (Replaces Child Story)
    "story.kicker": "Deterministic Pipeline",
    "story.title": "How OhMySkills Governs Your AI Context",
    "story.subtitle": "A structured four-stage workflow designed to maintain high prompt accuracy while slashing token overhead.",
    "story.card1_tag": "STAGE 1: AST INGESTION",
    "story.card1_title": "Zero-Ingress Local Directory Parsing",
    "story.card1_desc": "Reads .cursor/rules, .claude/skills, and markdown prompt files via the browser-native File System Access API. Parses YAML frontmatter into structured AST models completely in-memory.",
    "story.card2_tag": "STAGE 2: LINT & AUTO-FIX",
    "story.card2_title": "Token Overhead Quantification & Conflict Resolution",
    "story.card2_desc": "Calculates precise static token weights per turn. Disables eager alwaysApply flags that bloat context, detects conflicting directives, and resolves syntax anomalies in 1 click.",
    "story.card3_tag": "STAGE 3: META-ROUTING",
    "story.card3_title": "Dynamic On-Demand Prompt Compilation",
    "story.card3_desc": "Synthesizes dozens of fragmented rule files into a single high-efficiency meta-router table. AI models activate specific skills strictly when relevant code context or intent triggers match.",
    "story.card4_tag": "STAGE 4: SYNC & EXPORT",
    "story.card4_title": "Bidirectional Local Sync & Multi-Platform Bundling",
    "story.card4_desc": "Write optimizations directly back to your local disk with native file write-handles, or export standardized configuration archives for Cursor, Claude Code, Antigravity, and Copilot.",

    // Backward-compat aliases
    "faq.kicker": "Deterministic Pipeline",
    "faq.title": "How OhMySkills Governs Your AI Context",
    "faq.subtitle": "A structured four-stage workflow designed to maintain high prompt accuracy while slashing token overhead.",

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
    "footer.rights": "• Private AI Skill Hub • 100% Local Execution",
    "footer.cli": "Local CLI",
    "footer.changelog": "Changelog",
    "footer.sitemap": "Sitemap",
    "footer.github": "GitHub Open Source",

    // Alerts / Toasts
    "alert.autofix_success": "Auto-Fix Complete! Resolved {count} rule issues. Health upgraded to {grade} ({score}/100)!",
    "alert.saved_preset": "Workspace preset '{name}' saved successfully!",
    "alert.prompt_copied": "Copied instructions for '{name}' to clipboard!",
    "alert.enter_preset_name": "Enter a name for this workspace preset:"
  },

  zh: {
    // Brand & Header
    "brand.badge": "永久免费 • BSL 1.1 协议",
    "brand.tagline": "AI 编程助手技能与规则治理体系 • 0 后端极速私有",
    "nav.features": "核心特性",
    "nav.demos": "效果演示",
    "nav.architecture": "治理架构",
    "nav.install": "安装 CLI",
    "nav.workbench": "在线工作台",
    "nav.desktop": "桌面客户端",
    "nav.registries": "公共规则市场",
    "nav.download": "安装 CLI",
    "nav.story": "治理架构",
    "nav.faq": "治理架构",
    "nav.changelog": "版本演进",
    "nav.btn_demo": "装配 10x 生产演示",
    "nav.btn_download": "安装 CLI",
    "nav.btn_open_app": "在线打开工作台",

    // Hero Section
    "hero.badge_private": "100% 浏览器本地沙盒",
    "hero.badge_free": "永久免费 • BSL 1.1 协议",
    "hero.badge_zero_config": "零后端 • 零数据外发",
    "hero.title_part1": "统治你的 AI 编程助手技能与规则体系",
    "hero.title_gradient": "告别上下文膨胀，终结配置漂移",
    "hero.subtitle": "专为 Cursor Rules、Claude Skills、Antigravity 与 Windsurf 打造的全流程治理工作台。毫秒级 Frontmatter AST 诊断、每轮对话 Token 消耗量化、单点动态路由编译与原位双向同步——纯客户端内存执行，隐私 100% 安全。",
    "hero.cta_open_app": "在线打开治理工作台",
    "hero.cta_demo": "加载生产级演示栈（秒级体检）",
    "hero.cta_drag": "拖入本地项目规则目录",
    "hero.terminal_title": "终端一行命令极速安装",
    "hero.copy": "复制",
    "hero.copied": "已复制",
    "hero.editors_bar_title": "原生支持国际主流 AI 编程助手与编辑器规范",
    "hero.editors_hint": "悬停查看快捷安装提示词 • 点击一键唤起编辑器并自动执行",

    // Features Bento
    "features.kicker": "严谨工程标准",
    "features.title": "专为 Context 上下文效率与确定性 Prompt 设计",
    "features.subtitle": "消除静态 Token 负荷，阻断规则冲突，在所有 AI 助手之间建立统一的工程规范真理源。",
    "features.card1_title": "100% 客户端沙盒执行，零隐私泄露",
    "features.card1_desc": "完全在浏览器内存与本地环境运行。即使彻底拔掉网线，规则解析与 AST 诊断依然满速运转。代码规范、内部 Prompt 绝不经过任何外部服务器。",
    "features.card1_badge": "无远程数据收集 • 支持本地文件系统原生直连",
    "features.card2_title": "多端会话日志增量扫描引擎",
    "features.card2_desc": "毫秒级只读解析 Antigravity、Claude Code、Codex 与 Cursor 本地日志，复合主键幂等聚合，精准还原每一次会话触发时间戳、输入意图与关联技能。",
    "features.card2_badge": "只读解析 • 零生命周期侵入 • 历史三维透视",
    "features.card3_title": "单点动态 Meta-Router 编译器",
    "features.card3_desc": "停止在每一轮对话中静态平铺数十个规则文件。一键将规则树编译为单条轻量级按需加载路由表，节省高达 85% 上下文开销。",
    "features.card3_badge": "支持 Cursor、Claude、Antigravity 与 Copilot 规范一键切换",

    // Demos & Interactive Showcase
    "demos.kicker": "效果演示与特性速览",
    "demos.title": "告别凭空想象，亲眼见证治理成效",
    "demos.subtitle": "探索 OhMySkills 如何在本地提供多端会话透视、降低 94% 上下文浪费，并统领全生态规则真理源。",
    "demos.tab_analytics": "跨端会话调用透视",
    "demos.tab_tokens": "Token 减负与 AST 诊断",
    "demos.tab_cross": "跨编辑器一键编译",
    "demos.analytics_title": "跨平台多编辑器会话日志扫描与三维度透视分析",
    "demos.analytics_badge": "在本地安装运行后生成: <code class=\"text-purple-300 font-mono bg-cosmos-950 px-2 py-0.5 rounded border border-purple-900\">ohmyskills open</code>",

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
    "download.kicker": "开发者工具链",
    "download.title": "安装 OhMySkills 命令行工具",
    "download.subtitle": "深度集成文件系统，实时监听规则目录变动，毫秒级跨 IDE 同步。",
    "download.mac_title": "通用一键安装脚本 (macOS / Linux)",
    "download.mac_desc": "零外部依赖静态执行脚本，支持 Apple Silicon / Intel 及常见 Linux 发行版。",
    "download.mac_btn": "下载安装脚本",
    "download.linux_title": "GitHub 官方直连脚本",
    "download.linux_desc": "通过 GitHub 官方 Raw 地址直接获取最新安装脚本执行。",
    "download.linux_btn": "复制 Linux 安装命令",
    "download.win_title": "包管理器 (社区审核中)",
    "download.win_desc": "Homebrew Formula 与 NPM 全局包正处于社区提审阶段，敬请期待。",
    "download.win_btn": "访问 GitHub Releases",

    // Architecture 4-Step Pipeline
    "story.kicker": "确定性工程链路",
    "story.title": "OhMySkills 治理全流程架构",
    "story.subtitle": "严谨的四阶段工作流，在最大化提升 Prompt 精确度的同时，强力压缩 Token 开销。",
    "story.card1_tag": "阶段 1：AST 语法提取",
    "story.card1_title": "本地目录安全解析，零数据外流",
    "story.card1_desc": "利用浏览器原生 File System Access API 深度读取 .cursor/rules、.claude/skills 及 Markdown 文件，内存流式解析 Frontmatter 语法。",
    "story.card2_tag": "阶段 2：体检与自愈",
    "story.card2_title": "Token 负荷量化与冲突智能解除",
    "story.card2_desc": "计算每轮对话的静态 Token 负荷。智能剥离导致上下文膨胀的 alwaysApply 标记，排查规则同名冲突与过时指令，一键升级评级至 A+。",
    "story.card3_tag": "阶段 3：路由编译",
    "story.card3_title": "单点动态 Meta-Router 编译生成",
    "story.card3_desc": "将分散的多条长尾规则编译收敛为高密度按需调度索引表。仅当用户意图或代码文件匹配触发词时按需挂载，上下文精简 85% 以上。",
    "story.card4_tag": "阶段 4：原位写回与导出",
    "story.card4_title": "磁盘原位双向同步与多平台打包",
    "story.card4_desc": "直接通过本地文件写句柄原位保存修改，亦可一键打包符合 Cursor、Claude、Antigravity 和 Copilot 规范的标准工程压缩包。",

    // Backward-compat aliases
    "faq.kicker": "确定性工程链路",
    "faq.title": "OhMySkills 治理全流程架构",
    "faq.subtitle": "严谨的四阶段工作流，在最大化提升 Prompt 精确度的同时，强力压缩 Token 开销。",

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
    "footer.rights": "• Private AI Skill Hub • 100% Local Execution",
    "footer.cli": "Local CLI",
    "footer.changelog": "Changelog",
    "footer.sitemap": "Sitemap",
    "footer.github": "GitHub Open Source",

    // Alerts / Toasts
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

    if (this.currentLang === 'en') {
      btnEn.className = "px-2 py-0.5 rounded text-white bg-brand-600 font-bold shadow-sm transition";
      btnZh.className = "px-2 py-0.5 rounded text-slate-400 hover:text-slate-200 transition";
    } else {
      btnZh.className = "px-2 py-0.5 rounded text-white bg-brand-600 font-bold shadow-sm transition";
      btnEn.className = "px-2 py-0.5 rounded text-slate-400 hover:text-slate-200 transition";
    }

    document.documentElement.lang = this.currentLang;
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
