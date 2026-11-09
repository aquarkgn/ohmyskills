/**
 * OhMySkills - International AI Editor & Client Fingerprints
 * Provides signature configuration paths, authentic official vector logos, and built-in skill registries.
 */

const EDITORS_REGISTRY = {
  cursor: {
    id: "cursor",
    name: "Cursor",
    badge: "Cursor IDE",
    color: "#818cf8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L2 7.5L12 13L22 7.5L12 2Z" fill="#818cf8"/><path d="M2 7.5V16.5L12 22V13L2 7.5Z" fill="#6366f1"/><path d="M12 13V22L22 16.5V7.5L12 13Z" fill="#4f46e5"/></svg>`,
    configPaths: [".cursor/rules/*.mdc", ".cursorrules", ".cursor/mcp.json", ".cursor/commands/"],
    builtinTools: ["Cursor Rules (.mdc)", "Slash Commands (.cursor/commands)", "MCP Integration", "Agent Terminal"],
    format: "mdc",
    description: "The AI-first Code Editor built on VS Code fork with deep codebase indexing."
  },
  claude: {
    id: "claude",
    name: "Claude Code / Desktop",
    badge: "Anthropic Claude",
    color: "#d97706",
    logoSvg: `<svg viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4 inline-block align-middle text-[#d97706]" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M13.827 3.504a1 1 0 00-1.654 0l-2.45 3.92-4.43-1.37a1 1 0 00-1.22 1.116l.872 4.545-4.103 2.13a1 1 0 000 1.764l4.103 2.13-.872 4.545a1 1 0 001.22 1.116l4.43-1.37 2.45 3.92a1 1 0 001.654 0l2.45-3.92 4.43 1.37a1 1 0 001.22-1.116l-.872-4.545 4.103-2.13a1 1 0 000-1.764l-4.103-2.13.872-4.545a1 1 0 00-1.22-1.116l-4.43 1.37-2.45-3.92z"/></svg>`,
    configPaths: ["CLAUDE.md", ".claude/skills/", "~/.claude/skills/", "claude_desktop_config.json"],
    builtinTools: ["Agent Skills (SKILL.md)", "Subagent Workflows", "Claude MCP", "Memory Loop"],
    format: "skill_md",
    description: "Anthropic's frontier coding agent with native tool execution and skill discovery."
  },
  vscode: {
    id: "vscode",
    name: "VS Code / Copilot",
    badge: "VS Code",
    color: "#38bdf8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M17.5 2.5L6.8 11.2L2.5 7.8L0.8 8.8L5.2 13.2L0.8 17.6L2.5 18.6L6.8 15.2L17.5 23.9L23.2 21.1V5.3L17.5 2.5ZM17.5 7.9V18.5L8.7 13.2L17.5 7.9Z" fill="#38bdf8"/></svg>`,
    configPaths: [".github/copilot-instructions.md", ".vscode/settings.json", ".vscode/tasks.json"],
    builtinTools: ["Copilot Instructions", "Custom Prompt Templates", "Workspace Agents", "Tasks API"],
    format: "markdown",
    description: "Microsoft's flagship editor with GitHub Copilot Workspace and instruction files."
  },
  windsurf: {
    id: "windsurf",
    name: "Windsurf",
    badge: "Codeium Windsurf",
    color: "#2dd4bf",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M3.5 14.5C5.5 9 10 5.5 16 5.5C18.5 5.5 20.5 6.5 22 8C20 9.5 17.5 10.5 14.5 10.5C9.5 10.5 6 13 3.5 14.5Z" fill="#2dd4bf"/><path d="M2 18.5C4 13 8.5 9.5 14.5 9.5C17 9.5 19 10.5 20.5 12C18.5 13.5 16 14.5 13 14.5C8 14.5 4.5 17 2 18.5Z" fill="#14b8a6" opacity="0.85"/></svg>`,
    configPaths: [".windsurf/rules/", ".codeium/windsurf/", ".windsurfrules"],
    builtinTools: ["Cascade Flows", "Windsurf Rules", "Codebase Memories", "Context Indexer"],
    format: "markdown",
    description: "Codeium's agentic IDE featuring Cascade multi-file workflows and real-time flows."
  },
  antigravity: {
    id: "antigravity",
    name: "Google Antigravity",
    badge: "Google Antigravity",
    color: "#a855f7",
    logoSvg: `<svg viewBox="0 0 24 24" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/></svg>`,
    configPaths: ["AGENTS.md", ".gemini/config/skills/", ".gemini/antigravity/builtin/skills/"],
    builtinTools: ["Agent Skills (SKILL.md)", "Custom MCP Servers", "Subagent Workflows", "Sidecars"],
    format: "skill_md",
    description: "Google DeepMind's agentic coding platform with multi-agent orchestration and skills."
  },
  codex: {
    id: "codex",
    name: "OpenAI Codex",
    badge: "OpenAI Codex",
    color: "#06b6d4",
    logoSvg: `<svg viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4 inline-block align-middle text-[#06b6d4]" xmlns="http://www.w3.org/2000/svg"><path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 8.79a4.485 4.485 0 0 1 2.366-1.973V12.7a.766.766 0 0 0 .388.677l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 8.79zm16.597 3.855l-5.833-3.387L15.124 8.1a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.688a.79.79 0 0 0-.412-.663zm2.01-3.023l-.141-.085-4.773-2.782a.776.776 0 0 0-.785 0L9.409 10.12V7.793a.08.08 0 0 1 .033-.061l4.839-2.791a4.5 4.5 0 0 1 6.67 4.93zM8.306 13.064l2.39-1.38 2.39 1.38v2.76l-2.39 1.38-2.39-1.38z"/></svg>`,
    configPaths: ["~/.codex/sessions/", ".codex/skills/"],
    builtinTools: ["Codex Skills", "CLI Terminal", "Agent Execution"],
    format: "skill_md",
    description: "OpenAI's frontier coding agent with session memory and skill execution."
  },
  qoder: {
    id: "qoder",
    name: "Qoder CN",
    badge: "Qoder CN",
    color: "#10b981",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="5" stroke="#10b981" stroke-width="2.2"/><path d="M8 12C8 9.79086 9.79086 8 12 8C14.2091 8 16 9.79086 16 12C16 14.2091 14.2091 16 12 16C9.79086 16 8 14.2091 8 12Z" stroke="#10b981" stroke-width="2"/><path d="M14.5 14.5L18 18" stroke="#34d399" stroke-width="2.5" stroke-linecap="round"/><circle cx="12" cy="12" r="1.5" fill="#34d399"/></svg>`,
    configPaths: ["~/.qoder-cn/skill-usage.json", ".qoder/"],
    builtinTools: ["Qoder Skills", "Task Planner", "IDE Workspace"],
    format: "json",
    description: "Enterprise AI coding assistant with local skill indexing and task execution."
  },
  cline: {
    id: "cline",
    name: "Cline / Roo Code",
    badge: "Cline / Roo",
    color: "#f97316",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="18" height="16" rx="3" stroke="#f97316" stroke-width="2"/><circle cx="8" cy="10" r="1.5" fill="#f97316"/><circle cx="16" cy="10" r="1.5" fill="#f97316"/><path d="M8 15H16" stroke="#f97316" stroke-width="2" stroke-linecap="round"/></svg>`,
    configPaths: [".clinerules", ".roomodes", "cline_mcp_settings.json"],
    builtinTools: ["Cline Rules", "Custom Modes", "STDIO MCP Servers", "Browser Sandbox"],
    format: "markdown",
    description: "Autonomous open-source coding agents running in VS Code with terminal execution."
  },
  mcp: {
    id: "mcp",
    name: "Model Context Protocol",
    badge: "MCP Tooling",
    color: "#10b981",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M7 10L12 15L17 10" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3V15" stroke="#10b981" stroke-width="2" stroke-linecap="round"/><rect x="4" y="17" width="16" height="4" rx="2" fill="#10b981" opacity="0.3"/></svg>`,
    configPaths: ["mcp.json", ".cursor/mcp.json", "claude_desktop_config.json"],
    builtinTools: ["STDIO Servers", "SSE Transports", "Tool Calling AST", "Prompt Resources"],
    format: "json",
    description: "The universal open standard connecting AI models to external tools and data sources."
  }
};

/**
 * Return official editor brand SVG with custom class applied
 */
function getEditorLogoSvg(editorId, className = "w-4 h-4") {
  const norm = (editorId || "").toLowerCase();
  const reg = EDITORS_REGISTRY[norm];
  if (!reg || !reg.logoSvg) {
    return `<svg viewBox="0 0 24 24" fill="none" class="${className} inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9" stroke="#94a3b8" stroke-width="2"/><path d="M12 8V16M8 12H16" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  // Replace default w-4 h-4 with custom className if needed
  return reg.logoSvg.replace(/class="[^"]*"/, `class="${className} inline-block align-middle"`);
}

/**
 * Standard Native Built-in Skills Catalog per Editor
 * Scanned from ~/.gemini/antigravity/builtin/skills/ and verified agent capabilities.
 */
const EDITORS_BUILTIN_SKILLS = {
  antigravity: [
    {
      name: "agy-customizations",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Comprehensive guide and reference for the Antigravity Customization System. Explains loading priority, discovery mechanisms, and how to create skills, rules, plugins, hooks, and MCP servers.",
      description_zh: "Google Antigravity 自定义系统权威指南。说明技能、规则、插件与 MCP 服务的加载优先级、发现机制与开发规范。",
      triggers: ["customizations", "rules", "skills", "hooks", "antigravity plugins"],
      prompts: [
        { title: "自定义规范查询", prompt: "请帮我查阅 Antigravity 的 skills 与 rules 目录加载优先级和编写规范" },
        { title: "开发新技能", prompt: "指导我如何为 Antigravity 创建一个全新的标准化技能规范目录" }
      ]
    },
    {
      name: "antigravity_guide",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Comprehensive guide, quick reference, and sitemap for Google Antigravity (AGY), including the Antigravity CLI, IDE, Python SDK, slash commands, keybindings, and sidecars.",
      description_zh: "Google Antigravity (AGY) 官方全景指南、快捷键与侧边栏手册，覆盖 CLI 工具、IDE 架构与 Slash 命令全景图。",
      triggers: ["antigravity guide", "agy cli", "slash commands", "antigravity 2.0"],
      prompts: [
        { title: "平台特性检索", prompt: "介绍 Antigravity 2.0 的核心能力与常用快捷命令" },
        { title: "Sidecar 配置", prompt: "如何配置与启用 Antigravity 的专用侧边栏工具" }
      ]
    },
    {
      name: "automation",
      domain: "efficiency",
      domain_name: "办公效能与图表",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Interactive guide to design and create scheduled background automations. Triggers background recurring cron jobs and one-shot timers.",
      description_zh: "交互式后台自动化定时任务设计器，支持创建周期性 cron 定时作业与单次闹钟提醒。",
      triggers: ["automation", "cron", "schedule", "background task"],
      prompts: [
        { title: "创建定时汇总", prompt: "设计一个每天早上 9 点自动分析会话记录并汇总的自动化任务" }
      ]
    },
    {
      name: "generative_ui",
      domain: "platform",
      domain_name: "企业平台与服务",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Render rich interactive HTML widgets inline in chat or as standalone artifacts for diagrams, visualizations, and interactive walkthroughs.",
      description_zh: "在会话或独立产物中渲染富交互式 HTML 部件、图表可视化与内嵌控制器。",
      triggers: ["generative ui", "interactive widget", "html artifact", "diagram visual"],
      prompts: [
        { title: "生成交互图表", prompt: "使用 generative_ui 为我生成一个交互式技能调用统计分布看板" }
      ]
    },
    {
      name: "migrate-workflows",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Automatically migrate legacy workflows to modern skills across global and workspace configurations, safely archiving old workflows.",
      description_zh: "自动化将历史遗留工作流规范迁移至现代 SKILL.md 技能格式，并安全归档旧文件。",
      triggers: ["migrate workflows", "legacy workflows", "convert skill"],
      prompts: [
        { title: "迁移工作流", prompt: "扫描当前工作区中的 legacy workflows 并自动迁移为现代标准技能" }
      ]
    },
    {
      name: "permissioned-github",
      domain: "platform",
      domain_name: "企业平台与服务",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Secure GitHub integration with granular repo permissions and credential boundaries.",
      description_zh: "面向企业与个人的 GitHub 安全访问代理，管理仓库权限边界与操作凭证。",
      triggers: ["permissioned github", "repo access", "github token boundary"],
      prompts: [
        { title: "检查仓库权限", prompt: "核验当前 Antigravity 针对 GitHub 仓库的读写权限边界" }
      ]
    },
    {
      name: "plugin",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Manage and create plugins — namespaced bundles of skills, agents, rules, MCP servers, and hooks that install and enable as a single unit.",
      description_zh: "管理与打包 Antigravity 插件，将技能、智能体、规则与 MCP 服务命名空间化聚合分发。",
      triggers: ["plugin", "install plugin", "bundle skills", "create plugin"],
      prompts: [
        { title: "查看已装插件", prompt: "列出当前 Antigravity 环境已启用的全部插件包与功能" }
      ]
    },
    {
      name: "run-workflow",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Execute standardized multi-step agentic workflows with strict checkpoint tracking.",
      description_zh: "执行标准化多步骤智能体工作流，具备严格的状态检查点跟踪与回退机制。",
      triggers: ["run workflow", "step workflow", "execute workflow"],
      prompts: [
        { title: "运行工作流", prompt: "按指定步骤执行多智能体协作代码评审工作流" }
      ]
    },
    {
      name: "ui-plugin-navigation",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Discover UI plugin panels relevant to the current task and surface a one-click pill in chat to toggle them in the side pane.",
      description_zh: "智能发现与当前任务相关的 UI 插件面板，并在会话中提供一键展开切换胶囊按钮。",
      triggers: ["ui plugin", "side panel", "toggle pane"],
      prompts: [
        { title: "唤起侧边栏", prompt: "帮我唤起当前环境与 Android 开发相关的调试面板" }
      ]
    },
    {
      name: "chrome-devtools",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Chrome DevTools via MCP for efficient debugging, troubleshooting, and browser automation.",
      description_zh: "官方 Chrome DevTools MCP 工具，提供实时网络抓包、DOM 审查与页面调试自动化。",
      triggers: ["chrome devtools", "debug browser", "network inspect", "console errors"],
      prompts: [
        { title: "网页抓包分析", prompt: "使用 chrome-devtools 捕获当前页面加载的所有网络请求与报错" }
      ]
    },
    {
      name: "modern-web-guidance",
      domain: "gstack",
      domain_name: "研发质量工作流",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Search engine for modern web development best practices (HTML5, Tailwind, Modern CSS, Web APIs).",
      description_zh: "现代 Web 前端最佳实践检索指南，覆盖语义化 HTML、现代 CSS 规范与客户端 API。",
      triggers: ["modern web", "css guidelines", "web api best practices"],
      prompts: [
        { title: "前端标准查询", prompt: "查询现代 Web 规范中 Popover API 与 Dialog 的推荐无障碍用法" }
      ]
    },
    {
      name: "gemini-api-dev",
      domain: "platform",
      domain_name: "企业平台与服务",
      skill_type: "builtin",
      editor: "antigravity",
      description_en: "Official Google GenAI SDK integration for text, vision, streaming, function calling, and multimodal generation.",
      description_zh: "官方 Google GenAI SDK 开发指引，支持多模态生成、流式对话、工具调用与 Agent 编排。",
      triggers: ["gemini api", "google genai sdk", "function calling", "gemini live"],
      prompts: [
        { title: "调用 Gemini API", prompt: "编写一段使用 google-genai 最新 SDK 执行流式结构化输出的示例代码" }
      ]
    }
  ],
  claude: [
    {
      name: "agent-executor",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "claude",
      description_en: "Anthropic Claude autonomous terminal command execution and feedback loop controller.",
      description_zh: "Anthropic Claude 终端自主命令执行与反馈循环控制器，提供受控的持久化会话交互。",
      triggers: ["claude execute", "bash command", "terminal tool"],
      prompts: [
        { title: "执行环境自检", prompt: "在 Claude 终端中执行系统资源与依赖版本检查" }
      ]
    },
    {
      name: "mcp-connector",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "claude",
      description_en: "Native Model Context Protocol client for Claude Desktop and Claude Code CLI.",
      description_zh: "Claude 原生 MCP (Model Context Protocol) 挂载器，直连本地与远程服务工具。",
      triggers: ["mcp connector", "claude mcp", "claude_desktop_config"],
      prompts: [
        { title: "检查 MCP 服务", prompt: "核对 Claude Code 当前加载的 MCP Server 连接状态与暴露工具" }
      ]
    },
    {
      name: "skill-discovery",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "claude",
      description_en: "Automatic discovery and dynamic routing for .claude/skills/ and CLAUDE.md directives.",
      description_zh: "Claude 项目级技能与指令文件动态扫描器，依据意图实时自动匹配并装载指令。",
      triggers: ["claude skills", "claude.md", "discover skills"],
      prompts: [
        { title: "扫描项目规范", prompt: "扫描当前工程下的 CLAUDE.md 并分析匹配适用的技能规范" }
      ]
    },
    {
      name: "memory-loop",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "claude",
      description_en: "Incremental context compression and persistent cross-session memory manager.",
      description_zh: "Claude 上下文增量压缩与跨会话持久化记忆管理器，消除长对话重复 Token 消耗。",
      triggers: ["memory loop", "context compress", "claude memory"],
      prompts: [
        { title: "记忆回溯与提炼", prompt: "从上一轮长会话中提取关键架构决策并存入持久化上下文" }
      ]
    }
  ],
  codex: [
    {
      name: "codex-shell",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "codex",
      description_en: "OpenAI Codex sandboxed command execution and filesystem patcher.",
      description_zh: "OpenAI Codex 沙箱化命令行执行器与文件系统精准 Patch 工具。",
      triggers: ["codex shell", "codex cli", "isolated execution"],
      prompts: [
        { title: "运行沙箱测试", prompt: "在 Codex 隔离环境中运行本次代码改动的目标单测用例" }
      ]
    },
    {
      name: "session-context",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "codex",
      description_en: "Stateful session indexer managing rollout JSONL logs and conversation turns.",
      description_zh: "Codex 多轮会话状态管理与增量日志持久化引擎，按会话回溯关键决策步骤。",
      triggers: ["codex session", "rollout logs", "session index"],
      prompts: [
        { title: "会话状态分析", prompt: "解析最近一笔 Codex rollout 会话日志并列出关键工具调用" }
      ]
    },
    {
      name: "ast-patcher",
      domain: "gstack",
      domain_name: "研发质量工作流",
      skill_type: "builtin",
      editor: "codex",
      description_en: "Structural AST diff generator producing targeted, minimal-context code modifications.",
      description_zh: "基于代码抽象语法树的结构化差异分析器，产生最小上下文占用的精准代码补丁。",
      triggers: ["ast patcher", "code diff", "targeted modification"],
      prompts: [
        { title: "生成最小补丁", prompt: "针对当前函数的逻辑缺陷生成不带冗余格式变动的精准补丁" }
      ]
    }
  ],
  qoder: [
    {
      name: "qoder-planner",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "qoder",
      description_en: "Enterprise task decomposition and atomic implementation planner for Qoder CN.",
      description_zh: "Qoder CN 企业级工程任务原子化拆解器，制定细粒度实施计划与验收检查点。",
      triggers: ["qoder planner", "task decomposition", "planning"],
      prompts: [
        { title: "拆解工程任务", prompt: "使用 qoder-planner 为该功能制定包含物理代码锚点的详细实施计划" }
      ]
    },
    {
      name: "workspace-agent",
      domain: "governance",
      domain_name: "治理与开发底座",
      skill_type: "builtin",
      editor: "qoder",
      description_en: "Multi-file workspace context orchestrator with local project memory indexing.",
      description_zh: "工作区多文件智能编排器，深度索引本地项目结构并提供上下文协同分析。",
      triggers: ["workspace agent", "qoder workspace", "multi-file index"],
      prompts: [
        { title: "工作区全景分析", prompt: "对当前项目的工作区拓扑进行全景分析并定位核心配置项" }
      ]
    },
    {
      name: "knowledge-base",
      domain: "platform",
      domain_name: "企业平台与服务",
      skill_type: "builtin",
      editor: "qoder",
      description_en: "Enterprise private knowledge base connector for security standards and code policies.",
      description_zh: "企业私有知识库直连引擎，自动化检索内部安全开发规范与最佳架构案例。",
      triggers: ["knowledge base", "enterprise rules", "private knowledge"],
      prompts: [
        { title: "匹配企业规范", prompt: "检索企业内部针对敏感凭证存储与接口鉴权的最新安全标准" }
      ]
    }
  ]
};

/**
 * Detect which editor or tooling ecosystem a given file or path belongs to
 */
function detectEditorForPath(filePath, filename = "") {
  const p = (filePath || filename || "").toLowerCase();

  if (p.includes(".cursor") || p.endsWith(".mdc") || p.includes(".cursorrules")) return EDITORS_REGISTRY.cursor;
  if (p.includes("claude") || p === "claude.md") return EDITORS_REGISTRY.claude;
  if (p.includes(".github/copilot") || p.includes(".vscode")) return EDITORS_REGISTRY.vscode;
  if (p.includes("windsurf")) return EDITORS_REGISTRY.windsurf;
  if (p.includes("antigravity") || p.includes(".gemini") || p === "agents.md") return EDITORS_REGISTRY.antigravity;
  if (p.includes("cline") || p.includes("roomodes")) return EDITORS_REGISTRY.cline;
  if (p.includes("mcp.json") || p.includes("mcp_settings")) return EDITORS_REGISTRY.mcp;
  if (p.includes("codex")) return EDITORS_REGISTRY.codex;
  if (p.includes("qoder")) return EDITORS_REGISTRY.qoder;

  return null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EDITORS_REGISTRY, EDITORS_BUILTIN_SKILLS, getEditorLogoSvg, detectEditorForPath };
}
