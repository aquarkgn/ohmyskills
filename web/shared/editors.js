/**
 * OhMySkills - International AI Editor & Client Fingerprints
 * Provides signature configuration paths, authentic official vector logos, and built-in skill registries.
 */

const EDITORS_REGISTRY = {
  // 1. 中转站 (API Relay / Key Hub)
  relay: {
    id: "relay",
    aliases: ["api-hub", "apihub", "openai-relay", "one-api", "new-api"],
    name: "中转站",
    badge: "API 中转站",
    color: "#ef4444",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="3" width="20" height="18" rx="4" fill="#991b1b" stroke="#ef4444" stroke-width="1.5"/><path d="M7 8V16M7 12H11M11 8V16" stroke="#fca5a5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 8V16M18 8L14 12L18 16" stroke="#fca5a5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    configPaths: ["~/.openai/relay.json", "env:OPENAI_BASE_URL", "config/api-keys.env"],
    builtinTools: ["多模型上游聚合", "额度计费管控", "高可用容灾切换", "统一鉴权中继"],
    format: "json",
    description: "企业级多模型聚合中转服务与 API Key 凭证网关。"
  },
  // 2. Claude (Anthropic Claude Desktop & Code)
  claude: {
    id: "claude",
    aliases: ["claude-code", "claude-desktop"],
    name: "Claude",
    badge: "Anthropic Claude",
    color: "#d97706",
    logoSvg: `<svg viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4 inline-block align-middle text-[#d97706]" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M13.827 3.504a1 1 0 00-1.654 0l-2.45 3.92-4.43-1.37a1 1 0 00-1.22 1.116l.872 4.545-4.103 2.13a1 1 0 000 1.764l4.103 2.13-.872 4.545a1 1 0 001.22 1.116l4.43-1.37 2.45 3.92a1 1 0 001.654 0l2.45-3.92 4.43 1.37a1 1 0 001.22-1.116l-.872-4.545 4.103-2.13a1 1 0 000-1.764l-4.103-2.13.872-4.545a1 1 0 00-1.22-1.116l-4.43 1.37-2.45-3.92z"/></svg>`,
    configPaths: ["CLAUDE.md", ".claude/skills/", "~/.claude/skills/", "claude_desktop_config.json"],
    builtinTools: ["Agent Skills (SKILL.md)", "Subagent Workflows", "Claude MCP", "Memory Loop"],
    format: "skill_md",
    description: "Anthropic 前沿编码智能体，具备自省思考循环与规范级技能执行。"
  },
  // 3. Codex (OpenAI Codex / CLI)
  codex: {
    id: "codex",
    aliases: ["openai-codex", "codex-cli"],
    name: "Codex",
    badge: "OpenAI Codex",
    color: "#06b6d4",
    logoSvg: `<svg viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4 inline-block align-middle text-[#06b6d4]" xmlns="http://www.w3.org/2000/svg"><path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 8.79a4.485 4.485 0 0 1 2.366-1.973V12.7a.766.766 0 0 0 .388.677l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 8.79zm16.597 3.855l-5.833-3.387L15.124 8.1a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.688a.79.79 0 0 0-.412-.663zm2.01-3.023l-.141-.085-4.773-2.782a.776.776 0 0 0-.785 0L9.409 10.12V7.793a.08.08 0 0 1 .033-.061l4.839-2.791a4.5 4.5 0 0 1 6.67 4.93zM8.306 13.064l2.39-1.38 2.39 1.38v2.76l-2.39 1.38-2.39-1.38z"/></svg>`,
    configPaths: ["~/.codex/sessions/", ".codex/skills/"],
    builtinTools: ["Codex Skills", "CLI Terminal", "Agent Execution"],
    format: "skill_md",
    description: "OpenAI 官方通用代码智能体，支持沙盒环境与多会话恢复执行。"
  },
  // 4. Antigravity (Google Antigravity CLI / Runner)
  antigravity: {
    id: "antigravity",
    aliases: ["agy", "google-antigravity"],
    name: "Antigravity",
    badge: "Google Antigravity",
    color: "#a855f7",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="20" height="20" rx="5" fill="#0f172a" stroke="#334155" stroke-width="1.2"/><path d="M12 4.5L18.5 15.5H5.5L12 4.5Z" stroke="#38bdf8" stroke-width="2" stroke-linejoin="round"/><path d="M12 8L16 15H8L12 8Z" fill="#38bdf8" opacity="0.4"/><path d="M12 11.5L14 15H10L12 11.5Z" fill="#38bdf8"/></svg>`,
    configPaths: ["AGENTS.md", ".gemini/config/skills/", ".gemini/antigravity/builtin/skills/"],
    builtinTools: ["Agent Skills (SKILL.md)", "Custom MCP Servers", "Subagent Workflows", "Sidecars"],
    format: "skill_md",
    description: "Google DeepMind 核心智能体环境，原生支持多智能体协同与复杂任务自驱。"
  },
  // 5. Antigravity IDE (Antigravity 独立 IDE 桌面端)
  antigravity_ide: {
    id: "antigravity_ide",
    aliases: ["antigravity-ide", "agy-ide"],
    name: "Antigravity IDE",
    badge: "Antigravity IDE",
    color: "#818cf8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="20" height="20" rx="5" fill="#1e1b4b" stroke="#6366f1" stroke-width="1.2"/><path d="M12 4L19 16H5L12 4Z" stroke="#818cf8" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.5" fill="#c7d2fe"/><path d="M5 19H19" stroke="#6366f1" stroke-width="2" stroke-linecap="round"/></svg>`,
    configPaths: ["~/.antigravity-ide/workspaces/", ".antigravity/ide.json"],
    builtinTools: ["IDE Workspace", "Dual Agent Panel", "Visual Terminal", "Code Lens"],
    format: "skill_md",
    description: "专为 Antigravity 设计的下一代全场景 AI 原生集成开发环境。"
  },
  // 6. Zed (Zed Editor)
  zed: {
    id: "zed",
    aliases: ["zed-editor", "zed-industries"],
    name: "Zed",
    badge: "Zed Editor",
    color: "#e2e8f0",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#18181b" stroke="#52525b" stroke-width="1.5"/><path d="M7 7.5H17L7 16.5H17" stroke="#fafafa" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    configPaths: ["~/.config/zed/settings.json", ".zed/tasks.json", ".zed/rules/"],
    builtinTools: ["Zed Assistant", "Multi-model Buffer", "GPUI GPU Acceleration", "Slash Commands"],
    format: "json",
    description: "高性能 GPU 渲染 Rust 架构编辑器，拥有极速响应与内嵌智能助手。"
  },
  // 7. GitHub Copilot
  copilot: {
    id: "copilot",
    aliases: ["github-copilot", "github_copilot", "copilot-workspace"],
    name: "GitHub Copilot",
    badge: "GitHub Copilot",
    color: "#a855f7",
    logoSvg: `<svg viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4 inline-block align-middle text-[#a855f7]" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>`,
    configPaths: [".github/copilot-instructions.md", ".github/workflows/"],
    builtinTools: ["Copilot Chat", "Copilot Workspace", "Code Completion", "Agent Mode"],
    format: "markdown",
    description: "GitHub 官方深度集成的代码生成与工作区智能助手。"
  },
  // 8. Devin (Cognition Devin)
  devin: {
    id: "devin",
    aliases: ["cognition-devin", "devin-ai"],
    name: "Devin",
    badge: "Cognition Devin",
    color: "#38bdf8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="18" height="18" rx="5" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/><circle cx="8.5" cy="12" r="2.5" fill="#38bdf8"/><circle cx="15.5" cy="12" r="2.5" fill="#38bdf8"/></svg>`,
    configPaths: [".devin/playbooks/", ".devin/instructions.md"],
    builtinTools: ["Autonomous Shell", "Browser Execution", "Code Editor", "Playbooks API"],
    format: "markdown",
    description: "全球首个完全自主 AI 软件工程师，具备独立终端与浏览器探索执行能力。"
  },
  // 9. Kiro (Kiro Editor)
  kiro: {
    id: "kiro",
    aliases: ["kiro-editor", "kiro-ai"],
    name: "Kiro",
    badge: "Kiro Editor",
    color: "#e2e8f0",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#18181b" stroke="#3f3f46" stroke-width="1.2"/><path d="M7 16V10C7 7.23858 9.23858 5 12 5C14.7614 5 17 7.23858 17 10V16L14.5 14.5L12 16L9.5 14.5L7 16Z" fill="#fafafa"/><circle cx="10" cy="10" r="1.2" fill="#18181b"/><circle cx="14" cy="10" r="1.2" fill="#18181b"/></svg>`,
    configPaths: [".kiro/settings.json", ".kiro/rules.md"],
    builtinTools: ["Ghost Assistant", "Inline Refactor", "Workspace Indexing"],
    format: "markdown",
    description: "轻灵极简的高效 AI 编码编辑器，以幽灵般轻量无感介入代码编辑。"
  },
  // 10. Cursor (Cursor IDE)
  cursor: {
    id: "cursor",
    aliases: ["cursor-ide", "anysphere-cursor"],
    name: "Cursor",
    badge: "Cursor IDE",
    color: "#818cf8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L2 7.5L12 13L22 7.5L12 2Z" fill="#818cf8"/><path d="M2 7.5V16.5L12 22V13L2 7.5Z" fill="#6366f1"/><path d="M12 13V22L22 16.5V7.5L12 13Z" fill="#4f46e5"/></svg>`,
    configPaths: [".cursor/rules/*.mdc", ".cursorrules", ".cursor/mcp.json", ".cursor/commands/"],
    builtinTools: ["Cursor Rules (.mdc)", "Slash Commands (.cursor/commands)", "MCP Integration", "Agent Terminal"],
    format: "mdc",
    description: "基于 VS Code 深度定制的 AI 原生编辑器，支持代码库深度向量索引与 .mdc 规则。"
  },
  // 11. Grok CLI (xAI Grok)
  "grok-cli": {
    id: "grok-cli",
    aliases: ["grok","grok_cli","xai-grok"],
    name: "Grok CLI",
    badge: "xAI Grok CLI",
    color: "#06b6d4",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9" stroke="#06b6d4" stroke-width="2"/><path d="M8 16L16 8M16 8H10M16 8V14" stroke="#22d3ee" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    configPaths: ["~/.grok/config.toml", ".grok/context/"],
    builtinTools: ["Real-time Search", "Terminal Shell", "xAI Engine"],
    format: "toml",
    description: "xAI 打造的无拘束、具备实时网络感知与深度系统指令执行的 CLI 工具。"
  },
  // 12. CodeBuddy (CodeBuddy AI)
  codebuddy: {
    id: "codebuddy",
    aliases: ["code-buddy"],
    name: "CodeBuddy",
    badge: "CodeBuddy",
    color: "#6366f1",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#312e81" stroke="#6366f1" stroke-width="1.2"/><path d="M7 11C7 8.23858 9.23858 6 12 6C14.7614 6 17 8.23858 17 11V14C17 16.2091 15.2091 18 13 18H11C8.79086 18 7 16.2091 7 14V11Z" fill="#a5b4fc"/><path d="M5 12C5 10.5 6 9.5 7 9.5V14.5C6 14.5 5 13.5 5 12ZM19 12C19 10.5 18 9.5 17 9.5V14.5C18 14.5 19 13.5 19 12Z" fill="#818cf8"/><circle cx="10" cy="12" r="1.2" fill="#1e1b4b"/><circle cx="14" cy="12" r="1.2" fill="#1e1b4b"/></svg>`,
    configPaths: [".codebuddy/rules.json", ".codebuddy/prompts/"],
    builtinTools: ["Buddy Chat", "Code Reviewer", "Workflow Pipelines"],
    format: "json",
    description: "面向全流程工程团队的结对编程 AI 助手，提供自动化代码评审与协同建议。"
  },
  // 13. CodeBuddy CN (CodeBuddy 国内腾讯版)
  "codebuddy-cn": {
    id: "codebuddy-cn",
    aliases: ["codebuddy_cn","tencent-codebuddy"],
    name: "CodeBuddy CN",
    badge: "CodeBuddy CN",
    color: "#818cf8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#1e1b4b" stroke="#818cf8" stroke-width="1.5"/><path d="M7 11C7 8.23858 9.23858 6 12 6C14.7614 6 17 8.23858 17 11V14C17 16.2091 15.2091 18 13 18H11C8.79086 18 7 16.2091 7 14V11Z" fill="#c7d2fe"/><circle cx="10" cy="12" r="1.2" fill="#312e81"/><circle cx="14" cy="12" r="1.2" fill="#312e81"/><rect x="15" y="3" width="6" height="4" rx="1.5" fill="#ef4444"/><text x="18" y="6" font-size="3" fill="#ffffff" font-weight="bold" text-anchor="middle">CN</text></svg>`,
    configPaths: ["~/.codebuddy-cn/config.json", ".codebuddy/"],
    builtinTools: ["企业级代码库索引", "国内专网合规", "腾讯云 DevOps 联动"],
    format: "json",
    description: "CodeBuddy 国内本土化版本，严格遵循数据安全与企业专网部署规范。"
  },
  // 14. WorkBuddy (WorkBuddy AI)
  workbuddy: {
    id: "workbuddy",
    aliases: ["work-buddy"],
    name: "WorkBuddy",
    badge: "WorkBuddy",
    color: "#10b981",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#064e3b" stroke="#10b981" stroke-width="1.2"/><path d="M7 9C7 7.5 8.5 6 12 6C15.5 6 17 7.5 17 9V15C17 17 15 18 12 18C9 18 7 17 7 15V9Z" fill="#34d399"/><circle cx="10" cy="11" r="1.5" fill="#022c22"/><circle cx="14" cy="11" r="1.5" fill="#022c22"/><path d="M10 14.5C10.5 15.2 11.2 15.5 12 15.5C12.8 15.5 13.5 15.2 14 14.5" stroke="#022c22" stroke-width="1.2" stroke-linecap="round"/></svg>`,
    configPaths: [".workbuddy/tasks.json", ".workbuddy/skills/"],
    builtinTools: ["Work Agent", "Daily Planner", "Team Collab"],
    format: "json",
    description: "聚焦企业办公与研发流程一体化的智能协同伙伴与日程助手。"
  },
  // 15. Qoder (Qoder AI / Qoder CN)
  qoder: {
    id: "qoder",
    aliases: ["qoder-global", "qoder-ai"],
    name: "Qoder",
    badge: "Qoder",
    color: "#10b981",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#062e24" stroke="#10b981" stroke-width="1.5"/><circle cx="12" cy="11" r="4.5" stroke="#34d399" stroke-width="2.2"/><path d="M14.5 14.5L18 18" stroke="#34d399" stroke-width="2.6" stroke-linecap="round"/></svg>`,
    configPaths: ["~/.qoder-cn/skill-usage.json", ".qoder/skills.json", ".qoder/"],
    builtinTools: ["Qoder Skills", "Task Planner", "IDE Workspace"],
    format: "json",
    description: "企业级 AI 编码助手，全面纳管本地技能调用、上下文检索与自动化任务拆解。"
  },
  // 16. ZCode (ZCode Editor)
  zcode: {
    id: "zcode",
    aliases: ["z-code"],
    name: "ZCode",
    badge: "ZCode",
    color: "#94a3b8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#09090b" stroke="#71717a" stroke-width="1.5"/><path d="M8 8H16L8 16H16" stroke="#ffffff" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter"/></svg>`,
    configPaths: [".zcode/config.json", ".zcode/rules/"],
    builtinTools: ["ZCode Terminal", "Fast Completion", "Workspace AST"],
    format: "json",
    description: "专为极致精简开发设计的极速代码编辑器与命令行辅助套件。"
  },
  // 17. Trae (ByteDance Trae)
  trae: {
    id: "trae",
    aliases: ["bytedance-trae", "trae-ai"],
    name: "Trae",
    badge: "ByteDance Trae",
    color: "#10b981",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#064e3b" stroke="#10b981" stroke-width="1.2"/><rect x="6.5" y="6.5" width="11" height="11" rx="2" stroke="#34d399" stroke-width="2"/><circle cx="10" cy="12" r="1.2" fill="#34d399"/><circle cx="14" cy="12" r="1.2" fill="#34d399"/></svg>`,
    configPaths: [".trae/rules/", ".trae/skills/", "~/.trae/"],
    builtinTools: ["Trae Builder", "Trae Agent", "ByteDance Ecosystem"],
    format: "markdown",
    description: "字节跳动出品的自适应 AI 原生集成开发环境，搭载 Builder 与 Agent 双模式。"
  },
  // 18. TRAE SOLO (Trae Solo)
  "trae-solo": {
    id: "trae-solo",
    aliases: ["trae_solo","solo-trae"],
    name: "TRAE SOLO",
    badge: "TRAE SOLO",
    color: "#14b8a6",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#134e4a" stroke="#14b8a6" stroke-width="1.2"/><rect x="6.5" y="6.5" width="11" height="11" rx="2" stroke="#2dd4bf" stroke-width="2"/><path d="M10 10H14M10 14H14" stroke="#2dd4bf" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    configPaths: [".trae/solo.json", "~/.trae-solo/"],
    builtinTools: ["Solo Agent", "Direct Code Generation", "Local Sandbox"],
    format: "markdown",
    description: "Trae 独立单机极客版本，专注于无干扰极速智能全栈自驱开发。"
  },
  // 19. Trae CN (字节跳动 Trae 国内版)
  "trae-cn": {
    id: "trae-cn",
    aliases: ["trae_cn","bytedance-trae-cn"],
    name: "Trae CN",
    badge: "Trae CN",
    color: "#059669",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#064e3b" stroke="#059669" stroke-width="1.5"/><rect x="6.5" y="6.5" width="11" height="11" rx="2" stroke="#34d399" stroke-width="2"/><rect x="14.5" y="3.5" width="6" height="4" rx="1.5" fill="#ef4444"/><text x="17.5" y="6.5" font-size="3" fill="#ffffff" font-weight="bold" text-anchor="middle">CN</text></svg>`,
    configPaths: ["~/.trae-cn/config.json", ".trae-cn/"],
    builtinTools: ["国内模型直连", "飞书体系联动", "火山引擎底层加速"],
    format: "markdown",
    description: "Trae 国内特制版，深度集成火山方舟大模型生态与飞书团队协同。"
  },
  // 20. TRAE SOLO CN (Trae Solo 国内版)
  "trae-solo-cn": {
    id: "trae-solo-cn",
    aliases: ["trae_solo_cn"],
    name: "TRAE SOLO CN",
    badge: "TRAE SOLO CN",
    color: "#0d9488",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#134e4a" stroke="#0d9488" stroke-width="1.5"/><rect x="6.5" y="6.5" width="11" height="11" rx="2" stroke="#2dd4bf" stroke-width="2"/><rect x="14.5" y="3.5" width="6" height="4" rx="1.5" fill="#ef4444"/><text x="17.5" y="6.5" font-size="2.8" fill="#ffffff" font-weight="bold" text-anchor="middle">CN</text></svg>`,
    configPaths: ["~/.trae-solo-cn/config.json", ".trae-solo/"],
    builtinTools: ["本地极速推理", "国内低延迟专线", "独立工作空间"],
    format: "markdown",
    description: "Trae Solo 国内版，免配置快速直连国内最优算力，独立纯粹极简编码。"
  },
  // 辅助生态兼容
  vscode: {
    id: "vscode",
    aliases: ["code", "visual-studio-code"],
    name: "VS Code",
    badge: "VS Code",
    color: "#38bdf8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M17.5 2.5L6.8 11.2L2.5 7.8L0.8 8.8L5.2 13.2L0.8 17.6L2.5 18.6L6.8 15.2L17.5 23.9L23.2 21.1V5.3L17.5 2.5ZM17.5 7.9V18.5L8.7 13.2L17.5 7.9Z" fill="#38bdf8"/></svg>`,
    configPaths: [".github/copilot-instructions.md", ".vscode/settings.json"],
    builtinTools: ["VS Code Extensions", "Workspace Tasks"],
    format: "markdown",
    description: "微软旗舰跨平台源码编辑器。"
  },
  windsurf: {
    id: "windsurf",
    aliases: ["codeium-windsurf"],
    name: "Windsurf",
    badge: "Windsurf",
    color: "#2dd4bf",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M3.5 14.5C5.5 9 10 5.5 16 5.5C18.5 5.5 20.5 6.5 22 8C20 9.5 17.5 10.5 14.5 10.5C9.5 10.5 6 13 3.5 14.5Z" fill="#2dd4bf"/><path d="M2 18.5C4 13 8.5 9.5 14.5 9.5C17 9.5 19 10.5 20.5 12C18.5 13.5 16 14.5 13 14.5C8 14.5 4.5 17 2 18.5Z" fill="#14b8a6" opacity="0.85"/></svg>`,
    configPaths: [".windsurf/rules/", ".windsurfrules"],
    builtinTools: ["Cascade Flows", "Windsurf Rules"],
    format: "markdown",
    description: "Codeium 打造的 Cascade 智能 IDE。"
  },
  cline: {
    id: "cline",
    aliases: ["roo-code", "roomodes"],
    name: "Cline / Roo Code",
    badge: "Cline / Roo",
    color: "#f97316",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="18" height="16" rx="3" stroke="#f97316" stroke-width="2"/><circle cx="8" cy="10" r="1.5" fill="#f97316"/><circle cx="16" cy="10" r="1.5" fill="#f97316"/><path d="M8 15H16" stroke="#f97316" stroke-width="2" stroke-linecap="round"/></svg>`,
    configPaths: [".clinerules", ".roomodes"],
    builtinTools: ["Cline Modes", "MCP Tools"],
    format: "markdown",
    description: "开源自主智能体插件。"
  },
  mcp: {
    id: "mcp",
    aliases: ["model-context-protocol"],
    name: "MCP Tooling",
    badge: "MCP",
    color: "#10b981",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><path d="M7 10L12 15L17 10" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 3V15" stroke="#10b981" stroke-width="2" stroke-linecap="round"/><rect x="4" y="17" width="16" height="4" rx="2" fill="#10b981" opacity="0.3"/></svg>`,
    configPaths: ["mcp.json", ".cursor/mcp.json"],
    builtinTools: ["STDIO Servers", "SSE Transports"],
    format: "json",
    description: "开放模型上下文协议。"
  },
  // 25. DeepSeek Harness
  deepseek: {
    id: "deepseek",
    aliases: ["deepseek-harness", "agents"],
    name: "DeepSeek Harness",
    badge: "DeepSeek",
    color: "#3b82f6",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9" stroke="#3b82f6" stroke-width="2"/><path d="M8 12H16M12 8V16" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/></svg>`,
    configPaths: ["~/.agents/skills/"],
    builtinTools: ["Agent Skills", "CLI Execution"],
    format: "skill_md",
    description: "DeepSeek 智能体执行环境。"
  },
  // 26. OpenCode
  opencode: {
    id: "opencode",
    aliases: ["open-code"],
    name: "OpenCode",
    badge: "OpenCode CLI",
    color: "#10b981",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="18" height="16" rx="3" stroke="#10b981" stroke-width="2"/><path d="M8 9L11 12L8 15M13 15H16" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    configPaths: ["~/.config/opencode/skills/", "~/.opencode/skills/"],
    builtinTools: ["OpenCode Skills", "TUI Agent"],
    format: "skill_md",
    description: "开源终端 AI 编程智能体。"
  },
  // 27. Doubao
  doubao: {
    id: "doubao",
    aliases: ["doubao-desktop"],
    name: "Doubao",
    badge: "字节豆包",
    color: "#38bdf8",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9" stroke="#38bdf8" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#38bdf8"/></svg>`,
    configPaths: ["~/.doubao/skills/"],
    builtinTools: ["Desktop Skills"],
    format: "skill_md",
    description: "字节跳动豆包桌面端技能环境。"
  },
  // 28. QwenWorkCN
  qwenworkcn: {
    id: "qwenworkcn",
    aliases: ["qwen-work-cn"],
    name: "QwenWorkCN",
    badge: "千问办公",
    color: "#6366f1",
    logoSvg: `<svg viewBox="0 0 24 24" fill="none" class="w-4 h-4 inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="3" width="18" height="18" rx="4" stroke="#6366f1" stroke-width="2"/><path d="M8 12H16" stroke="#818cf8" stroke-width="2" stroke-linecap="round"/></svg>`,
    configPaths: ["~/.qwenworkcn/skills/"],
    builtinTools: ["Workspace Skills"],
    format: "skill_md",
    description: "阿里千问办公桌面端技能环境。"
  }
,
  "gemini-cli": {
    id: "gemini-cli",
    aliases: ["gemini_cli","gemini"],
    name: "Gemini CLI",
    name_zh: "Gemini CLI",
    name_en: "Gemini CLI",
    vendor: "Google",
    region: "global",
    badge: "Google",
    color: "#38bdf8",
    configPaths: ["~/.gemini/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "Google Gemini CLI 全局技能"
  },
  "qoder-cn": {
    id: "qoder-cn",
    aliases: ["qoder_cn"],
    name: "Qoder CN",
    name_zh: "Qoder 国内版",
    name_en: "Qoder CN",
    vendor: "Alibaba",
    region: "cn",
    badge: "Alibaba",
    color: "#38bdf8",
    configPaths: ["~/.qoder-cn/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "Qoder CN 全局技能"
  },
  lingma: {
    id: "lingma",
    aliases: ["tongyi-lingma"],
    name: "通义灵码",
    name_zh: "通义灵码",
    name_en: "Tongyi Lingma",
    vendor: "Alibaba",
    region: "cn",
    badge: "Alibaba",
    color: "#38bdf8",
    configPaths: ["~/.lingma/rules.md"],
    builtinTools: [],
    format: "rule_file",
    description: "通义灵码规则文件"
  },
  "amazon-q": {
    id: "amazon-q",
    aliases: ["amazon_q","amazonq","aws-q"],
    name: "Amazon Q",
    name_zh: "Amazon Q",
    name_en: "Amazon Q",
    vendor: "Amazon",
    region: "global",
    badge: "Amazon",
    color: "#38bdf8",
    configPaths: ["~/.aws/amazonq/rules/ohmyskills.md"],
    builtinTools: [],
    format: "rule_file",
    description: "Amazon Q 全局规则"
  },
  junie: {
    id: "junie",
    aliases: ["jetbrains-junie","jetbrains-ai"],
    name: "JetBrains Junie",
    name_zh: "JetBrains Junie",
    name_en: "JetBrains Junie",
    vendor: "JetBrains",
    region: "global",
    badge: "JetBrains",
    color: "#38bdf8",
    configPaths: ["~/.junie/guidelines.md"],
    builtinTools: [],
    format: "rule_file",
    description: "JetBrains Junie 规则"
  },
  "kimi-cli": {
    id: "kimi-cli",
    aliases: ["kimi_cli","kimi"],
    name: "Kimi CLI",
    name_zh: "Kimi CLI",
    name_en: "Kimi CLI",
    vendor: "Moonshot AI",
    region: "cn",
    badge: "Moonshot AI",
    color: "#38bdf8",
    configPaths: ["~/.kimi/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "Moonshot Kimi CLI 全局技能"
  },
  comate: {
    id: "comate",
    aliases: ["baidu-comate"],
    name: "文心快码 Comate",
    name_zh: "文心快码 Comate",
    name_en: "Baidu Comate",
    vendor: "Baidu",
    region: "cn",
    badge: "Baidu",
    color: "#38bdf8",
    configPaths: ["~/.comate/rules.md"],
    builtinTools: [],
    format: "rule_file",
    description: "百度文心快码规则"
  },
  codegeex: {
    id: "codegeex",
    aliases: ["glm-coding","zhipu"],
    name: "CodeGeeX",
    name_zh: "智谱 CodeGeeX",
    name_en: "CodeGeeX",
    vendor: "Zhipu AI",
    region: "cn",
    badge: "Zhipu AI",
    color: "#38bdf8",
    configPaths: ["~/.codegeex/rules.md"],
    builtinTools: [],
    format: "rule_file",
    description: "智谱 CodeGeeX 规则"
  },
  codearts: {
    id: "codearts",
    aliases: ["huawei-codearts"],
    name: "CodeArts Snap",
    name_zh: "华为 CodeArts Snap",
    name_en: "CodeArts Snap",
    vendor: "Huawei",
    region: "cn",
    badge: "Huawei",
    color: "#38bdf8",
    configPaths: ["~/.codearts/rules.md"],
    builtinTools: [],
    format: "rule_file",
    description: "华为 CodeArts 规则"
  },
  minimax: {
    id: "minimax",
    aliases: ["minimax-agent"],
    name: "MiniMax Agent",
    name_zh: "MiniMax Agent",
    name_en: "MiniMax Agent",
    vendor: "MiniMax",
    region: "cn",
    badge: "MiniMax",
    color: "#38bdf8",
    configPaths: ["~/.minimax/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "MiniMax Agent 全局技能"
  },
  amp: {
    id: "amp",
    aliases: ["sourcegraph-amp","cody"],
    name: "Amp / Cody",
    name_zh: "Amp / Cody",
    name_en: "Amp / Cody",
    vendor: "Sourcegraph",
    region: "global",
    badge: "Sourcegraph",
    color: "#38bdf8",
    configPaths: ["~/.config/amp/skills","~/.amp/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "Sourcegraph Amp 全局技能"
  },
  augment: {
    id: "augment",
    aliases: ["augment-code"],
    name: "Augment",
    name_zh: "Augment",
    name_en: "Augment",
    vendor: "Augment Code",
    region: "global",
    badge: "Augment Code",
    color: "#38bdf8",
    configPaths: ["~/.augment/rules.md"],
    builtinTools: [],
    format: "rule_file",
    description: "Augment Code 全局规则"
  },
  warp: {
    id: "warp",
    aliases: ["warp-terminal"],
    name: "Warp AI",
    name_zh: "Warp AI",
    name_en: "Warp AI",
    vendor: "Warp",
    region: "global",
    badge: "Warp",
    color: "#38bdf8",
    configPaths: ["~/.warp/rules.md"],
    builtinTools: [],
    format: "rule_file",
    description: "Warp Drive 全局规则"
  },
  factory: {
    id: "factory",
    aliases: ["factory-droid"],
    name: "Factory Droid",
    name_zh: "Factory Droid",
    name_en: "Factory Droid",
    vendor: "Factory",
    region: "global",
    badge: "Factory",
    color: "#38bdf8",
    configPaths: ["~/.factory/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "Factory Droid 全局技能"
  },
  tabnine: {
    id: "tabnine",
    aliases: ["tabnine-enterprise"],
    name: "Tabnine",
    name_zh: "Tabnine",
    name_en: "Tabnine",
    vendor: "Tabnine",
    region: "global",
    badge: "Tabnine",
    color: "#38bdf8",
    configPaths: ["~/.tabnine/rules.md"],
    builtinTools: [],
    format: "project_export",
    description: "Tabnine 项目级规则导出"
  },
  replit: {
    id: "replit",
    aliases: ["replit-agent"],
    name: "Replit Agent",
    name_zh: "Replit Agent",
    name_en: "Replit Agent",
    vendor: "Replit",
    region: "global",
    badge: "Replit",
    color: "#38bdf8",
    configPaths: ["replit.md"],
    builtinTools: [],
    format: "project_export",
    description: "云端 IDE（项目级 replit.md 导出）"
  },
  bolt: {
    id: "bolt",
    aliases: ["bolt-new","stackblitz"],
    name: "Bolt.new",
    name_zh: "Bolt.new",
    name_en: "Bolt.new",
    vendor: "StackBlitz",
    region: "global",
    badge: "StackBlitz",
    color: "#38bdf8",
    configPaths: [".bolt/prompt.md"],
    builtinTools: [],
    format: "project_export",
    description: "Web IDE（项目级 .bolt/prompt.md 导出）"
  },
  v0: {
    id: "v0",
    aliases: ["vercel-v0"],
    name: "v0",
    name_zh: "v0",
    name_en: "v0",
    vendor: "Vercel",
    region: "global",
    badge: "Vercel",
    color: "#38bdf8",
    configPaths: [".v0/instructions.md"],
    builtinTools: [],
    format: "project_export",
    description: "Web/CLI（项目级 .v0/instructions.md 导出）"
  },
  marscode: {
    id: "marscode",
    aliases: ["doubao-marscode","marscode-ide"],
    name: "豆包 MarsCode",
    name_zh: "豆包 MarsCode",
    name_en: "MarsCode",
    vendor: "ByteDance",
    region: "cn",
    badge: "ByteDance",
    color: "#38bdf8",
    configPaths: ["~/.marscode/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "字节跳动豆包 MarsCode AI IDE"
  },
  iflycode: {
    id: "iflycode",
    aliases: ["iflytek-code","spark-code"],
    name: "讯飞 iFlyCode",
    name_zh: "讯飞 iFlyCode",
    name_en: "iFlyCode",
    vendor: "iFlytek",
    region: "cn",
    badge: "iFlytek",
    color: "#38bdf8",
    configPaths: ["~/.iflycode/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "科大讯飞 iFlyCode 智能编程助手"
  },
  joycode: {
    id: "joycode",
    aliases: ["jd-joycode"],
    name: "京东 JoyCode",
    name_zh: "京东 JoyCode",
    name_en: "JoyCode",
    vendor: "JD.com",
    region: "cn",
    badge: "JD.com",
    color: "#38bdf8",
    configPaths: ["~/.joycode/skills"],
    builtinTools: [],
    format: "symlink_dir",
    description: "京东 JoyCode 智能编程助手"
  }
};

/**
 * Lookup editor definition by id or alias
 */
function findEditorRecord(editorId) {
  if (!editorId) return null;
  const norm = String(editorId).trim().toLowerCase();
  if (EDITORS_REGISTRY[norm]) return EDITORS_REGISTRY[norm];
  const replaced = norm.replace(/[-_ ]/g, "_");
  const dashed = norm.replace(/[_ ]/g, "-");
  if (EDITORS_REGISTRY[dashed]) return EDITORS_REGISTRY[dashed];
  if (EDITORS_REGISTRY[replaced]) return EDITORS_REGISTRY[replaced];
  for (const key in EDITORS_REGISTRY) {
    const entry = EDITORS_REGISTRY[key];
    if (entry.id === norm || entry.id === dashed || entry.id === replaced) return entry;
  }
  for (const key in EDITORS_REGISTRY) {
    const entry = EDITORS_REGISTRY[key];
    if (entry.aliases && entry.aliases.some(a => a === norm || a === dashed || a === replaced)) return entry;
  }
  return null;
}

/**
 * Return official editor brand SVG with custom class applied
 */
const OFFICIAL_EDITOR_ICON_URIS = {
  "antigravity": "data:image/png;base64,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",
  "antigravity_ide": "data:image/png;base64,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",
  "claude": "data:image/png;base64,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",
  "claude_code": "data:image/png;base64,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",
  "qoder": "data:image/png;base64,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",
  "qoder-cn": "data:image/png;base64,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",
  "qoder-cn": "data:image/png;base64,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",
  "codex": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPGRlZnM+CiAgICA8bGluZWFyR3JhZGllbnQgaWQ9Im9wZW5haS1iZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+CiAgICAgIDxzdG9wIHN0b3AtY29sb3I9IiMxMEEzN0YiLz4KICAgICAgPHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMEQ4QTZCIi8+CiAgICA8L2xpbmVhckdyYWRpZW50PgogIDwvZGVmcz4KICA8cmVjdCB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgcng9IjU2IiBmaWxsPSJ1cmwoI29wZW5haS1iZykiLz4KICA8cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iMjQ4IiBoZWlnaHQ9IjI0OCIgcng9IjUyIiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS1vcGFjaXR5PSIwLjIiIHN0cm9rZS13aWR0aD0iNCIvPgogIDxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDQwLCA0MCkgc2NhbGUoNy4zMzMzKSI+CiAgICA8cGF0aCBmaWxsPSIjRkZGRkZGIiBkPSJNMjIuMjgyIDkuODIxYTUuOTg1IDUuOTg1IDAgMCAwLS41MTYtNC45MSA2LjA0NiA2LjA0NiAwIDAgMC02LjUxLTIuOUE2LjA2NSA2LjA2NSAwIDAgMCA0Ljk4MSA0LjE4YTUuOTg1IDUuOTg1IDAgMCAwLTMuOTk4IDIuOSA2LjA0NiA2LjA0NiAwIDAgMCAuNzQzIDcuMDk3IDUuOTggNS45OCAwIDAgMCAuNTEgNC45MTEgNi4wNTEgNi4wNTEgMCAwIDAgNi41MTUgMi45QTUuOTg1IDUuOTg1IDAgMCAwIDEzLjI2IDI0YTYuMDU2IDYuMDU2IDAgMCAwIDUuNzcyLTQuMjA2IDUuOTkgNS45OSAwIDAgMCAzLjk5Ny0yLjkgNi4wNTYgNi4wNTYgMCAwIDAtLjc0Ny03LjA3M3pNMTMuMjYgMjIuNDNhNC40NzYgNC40NzYgMCAwIDEtMi44NzYtMS4wNGwuMTQxLS4wODEgNC43NzktMi43NThhLjc5NS43OTUgMCAwIDAgLjM5Mi0uNjgxdi02LjczN2wyLjAyIDEuMTY4YS4wNzEuMDcxIDAgMCAxIC4wMzguMDUydjUuNTgzYTQuNTA0IDQuNTA0IDAgMCAxLTQuNDk0IDQuNDk0ek0zLjYgMTguMzA0YTQuNDcgNC40NyAwIDAgMS0uNTM1LTMuMDE0bC4xNDIuMDg1IDQuNzgzIDIuNzU5YS43NzEuNzcxIDAgMCAwIC43OCAwbDUuODQzLTMuMzY5djIuMzMyYS4wOC4wOCAwIDAgMS0uMDMzLjA2Mkw5Ljc0IDE5Ljk1YTQuNSA0LjUgMCAwIDEtNi4xNC0xLjY0NnpNMi4zNCA4Ljc5YTQuNDg1IDQuNDg1IDAgMCAxIDIuMzY2LTEuOTczVjEyLjdhLjc2Ni43NjYgMCAwIDAgLjM4OC42NzdsNS44MTUgMy4zNTUtMi4wMiAxLjE2OGEuMDc2LjA3NiAwIDAgMS0uMDcxIDBsLTQuODMtMi43ODZBNC41MDQgNC41MDQgMCAwIDEgMi4zNCA4Ljc5em0xNi41OTcgMy44NTVsLTUuODMzLTMuMzg3TDE1LjEyNCA4LjFhLjA3Ni4wNzYgMCAwIDEgLjA3MSAwbDQuODMgMi43OTFhNC40OTQgNC40OTQgMCAwIDEtLjY3NiA4LjEwNXYtNS42ODhhLjc5Ljc5IDAgMCAwLS40MTItLjY2M3ptMi4wMS0zLjAyM2wtLjE0MS0uMDg1LTQuNzczLTIuNzgyYS43NzYuNzc2IDAgMCAwLS43ODUgMEw5LjQwOSAxMC4xMlY3Ljc5M2EuMDguMDggMCAwIDEgLjAzMy0uMDYxbDQuODM5LTIuNzkxYTQuNSA0LjUgMCAwIDEgNi42NyA0Ljkzek04LjMwNiAxMy4wNjRsMi4zOS0xLjM4IDIuMzkgMS4zOHYyLjc2bC0yLjM5IDEuMzgtMi4zOS0xLjM4eiIvPgogIDwvZz4KPC9zdmc+Cg==",
  "cursor": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzExMTIxNSIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMTQiIHN0cm9rZS13aWR0aD0iNCIvPgogIDwhLS0gQ3Vyc29yIEF1dGhlbnRpYyBJc29tZXRyaWMgUHJpc20gTWFyayAtLT4KICA8cGF0aCBkPSJNMTI4IDQwTDIwNCA4NFYxNzJMMTI4IDIxNkw1MiAxNzJWODRMMTI4IDQwWiIgZmlsbD0iIzFDMUQyMiIgc3Ryb2tlPSIjM0YzRjQ2IiBzdHJva2Utd2lkdGg9IjQiLz4KICA8cGF0aCBkPSJNMTI4IDQwTDIwNCA4NEwxMjggMTI4TDUyIDg0TDEyOCA0MFoiIGZpbGw9IiNGNEY0RjUiLz4KICA8cGF0aCBkPSJNMTI4IDEyOEwyMDQgODRWMTcyTDEyOCAyMTZWMTI4WiIgZmlsbD0iI0ExQTFBQSIvPgogIDxwYXRoIGQ9Ik01MiA4NEwxMjggMTI4VjIxNkw1MiAxNzJWODRaIiBmaWxsPSIjNTI1MjVCIi8+CiAgPHBhdGggZD0iTTEyOCA3MEwxNzggOTlMMTI4IDEyOEw3OCA5OUwxMjggNzBaIiBmaWxsPSIjRkZGRkZGIiBmaWxsLW9wYWNpdHk9IjAuOSIvPgo8L3N2Zz4K",
  "copilot": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzFGMjQzMCIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMTIiIHN0cm9rZS13aWR0aD0iNCIvPgogIDwhLS0gR2l0SHViIENvcGlsb3QgQXV0aGVudGljIEdvZ2dsZXMvSGVsbWV0IE1hcmsgLS0+CiAgPHBhdGggZD0iTTEyOCA1NEM5NiA1NCA3NCA3MiA2OCA5NkM1NCAxMDAgNDQgMTEzIDQ0IDEzMFYxNTJDNDQgMTY0IDUyIDE3NCA2NCAxNzZDNzggMTkwIDEwMSAxOTggMTI4IDE5OEMxNTUgMTk4IDE3OCAxOTAgMTkyIDE3NkMyMDQgMTc0IDIxMiAxNjQgMjEyIDE1MlYxMzBDMjEyIDExMyAyMDIgMTAwIDE4OCA5NkMxODIgNzIgMTYwIDU0IDEyOCA1NFoiIGZpbGw9IiNFMkU4RjAiLz4KICA8cGF0aCBkPSJNODggNzZDOTggNjYgMTEyIDYyIDEyOCA2MkMxNDQgNjIgMTU4IDY2IDE2OCA3NkMxNzQgODIgMTc2IDkyIDE3MCA5OEMxNjQgMTA0IDE1MCAxMDYgMTQwIDEwMkMxMzMgOTkgMTIzIDk5IDExNiAxMDJDMTA2IDEwNiA5MiAxMDQgODYgOThDODAgOTIgODIgODIgODggNzZaIiBmaWxsPSIjMzhCREY4IiBmaWxsLW9wYWNpdHk9IjAuMjUiLz4KICA8cmVjdCB4PSI3NCIgeT0iMTA2IiB3aWR0aD0iNDQiIGhlaWdodD0iNDYiIHJ4PSIxOCIgZmlsbD0iIzBGMTcyQSIgc3Ryb2tlPSIjNjQ3NDhCIiBzdHJva2Utd2lkdGg9IjUiLz4KICA8cmVjdCB4PSIxMzgiIHk9IjEwNiIgd2lkdGg9IjQ0IiBoZWlnaHQ9IjQ2IiByeD0iMTgiIGZpbGw9IiMwRjE3MkEiIHN0cm9rZT0iIzY0NzQ4QiIgc3Ryb2tlLXdpZHRoPSI1Ii8+CiAgPHJlY3QgeD0iOTEiIHk9IjEyMCIgd2lkdGg9IjEwIiBoZWlnaHQ9IjE4IiByeD0iNSIgZmlsbD0iIzM4QkRGOCIvPgogIDxyZWN0IHg9IjE1NSIgeT0iMTIwIiB3aWR0aD0iMTAiIGhlaWdodD0iMTgiIHJ4PSI1IiBmaWxsPSIjMzhCREY4Ii8+CiAgPHBhdGggZD0iTTk2IDE3MkMxMDggMTc4IDE0OCAxNzggMTYwIDE3MiIgc3Ryb2tlPSIjNDc1NTY5IiBzdHJva2Utd2lkdGg9IjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8L3N2Zz4K",
  "github_copilot": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzFGMjQzMCIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMTIiIHN0cm9rZS13aWR0aD0iNCIvPgogIDwhLS0gR2l0SHViIENvcGlsb3QgQXV0aGVudGljIEdvZ2dsZXMvSGVsbWV0IE1hcmsgLS0+CiAgPHBhdGggZD0iTTEyOCA1NEM5NiA1NCA3NCA3MiA2OCA5NkM1NCAxMDAgNDQgMTEzIDQ0IDEzMFYxNTJDNDQgMTY0IDUyIDE3NCA2NCAxNzZDNzggMTkwIDEwMSAxOTggMTI4IDE5OEMxNTUgMTk4IDE3OCAxOTAgMTkyIDE3NkMyMDQgMTc0IDIxMiAxNjQgMjEyIDE1MlYxMzBDMjEyIDExMyAyMDIgMTAwIDE4OCA5NkMxODIgNzIgMTYwIDU0IDEyOCA1NFoiIGZpbGw9IiNFMkU4RjAiLz4KICA8cGF0aCBkPSJNODggNzZDOTggNjYgMTEyIDYyIDEyOCA2MkMxNDQgNjIgMTU4IDY2IDE2OCA3NkMxNzQgODIgMTc2IDkyIDE3MCA5OEMxNjQgMTA0IDE1MCAxMDYgMTQwIDEwMkMxMzMgOTkgMTIzIDk5IDExNiAxMDJDMTA2IDEwNiA5MiAxMDQgODYgOThDODAgOTIgODIgODIgODggNzZaIiBmaWxsPSIjMzhCREY4IiBmaWxsLW9wYWNpdHk9IjAuMjUiLz4KICA8cmVjdCB4PSI3NCIgeT0iMTA2IiB3aWR0aD0iNDQiIGhlaWdodD0iNDYiIHJ4PSIxOCIgZmlsbD0iIzBGMTcyQSIgc3Ryb2tlPSIjNjQ3NDhCIiBzdHJva2Utd2lkdGg9IjUiLz4KICA8cmVjdCB4PSIxMzgiIHk9IjEwNiIgd2lkdGg9IjQ0IiBoZWlnaHQ9IjQ2IiByeD0iMTgiIGZpbGw9IiMwRjE3MkEiIHN0cm9rZT0iIzY0NzQ4QiIgc3Ryb2tlLXdpZHRoPSI1Ii8+CiAgPHJlY3QgeD0iOTEiIHk9IjEyMCIgd2lkdGg9IjEwIiBoZWlnaHQ9IjE4IiByeD0iNSIgZmlsbD0iIzM4QkRGOCIvPgogIDxyZWN0IHg9IjE1NSIgeT0iMTIwIiB3aWR0aD0iMTAiIGhlaWdodD0iMTgiIHJ4PSI1IiBmaWxsPSIjMzhCREY4Ii8+CiAgPHBhdGggZD0iTTk2IDE3MkMxMDggMTc4IDE0OCAxNzggMTYwIDE3MiIgc3Ryb2tlPSIjNDc1NTY5IiBzdHJva2Utd2lkdGg9IjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8L3N2Zz4K",
  "vscode": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiBmaWxsPSJub25lIiB2aWV3Qm94PSIwIDAgMjU2IDI1NiI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIGZpbGw9IiMyNDI5MzgiIHJ4PSI2MCIvPjxwYXRoIGZpbGw9IiMyNDg5Q0EiIGQ9Ik0zMy43MTU4IDEwMC4yMDhDMzMuNzE1OCAxMDAuMjA4IDI4Ljk4MTQgOTYuNzk1IDM0LjY2MjcgOTIuMjM4MUw0Ny44OTk0IDgwLjQwMkM0Ny44OTk0IDgwLjQwMiA1MS42ODY5IDc2LjQxNzIgNTUuNjkxNSA3OS44ODkxTDE3Ny44NCAxNzIuMzY4VjIxNi43MTRDMTc3Ljg0IDIxNi43MTQgMTc3Ljc4MSAyMjMuNjc4IDE2OC44NDQgMjIyLjkwOEwzMy43MTU4IDEwMC4yMDhaIi8+PHBhdGggZmlsbD0iIzEwNzBCMyIgZD0iTTY1LjE5OTcgMTI4Ljc5MkwzMy43MTU3IDE1Ny40MTVDMzMuNzE1NyAxNTcuNDE1IDMwLjQ4MDUgMTU5LjgyMiAzMy43MTU3IDE2NC4xMjNMNDguMzMzMyAxNzcuNDE4QzQ4LjMzMzMgMTc3LjQxOCA1MS44MDUyIDE4MS4xNDcgNTYuOTM0MSAxNzYuOTA1TDkwLjMxMTkgMTUxLjU5Nkw2NS4xOTk3IDEyOC43OTJaIi8+PHBhdGggZmlsbD0iIzA4NzdCOSIgZD0iTTEyMC40NzQgMTI5LjAyOUwxNzguMjE1IDg0LjkzOTFMMTc3Ljg0IDQwLjgzQzE3Ny44NCA0MC44MyAxNzUuMzc0IDMxLjIwMzMgMTY3LjE0OCAzNi4yMTM5TDkwLjMxMiAxMDYuMTQ1TDEyMC40NzQgMTI5LjAyOVoiLz48cGF0aCBmaWxsPSIjM0M5OUQ0IiBkPSJNMTY4Ljg0NCAyMjIuOTY4QzE3Mi4xOTggMjI2LjQgMTc2LjI2MiAyMjUuMjc2IDE3Ni4yNjIgMjI1LjI3NkwyMjEuMjU5IDIwMy4xMDNDMjI3LjAxOSAxOTkuMTc3IDIyNi4yMSAxOTQuMzA1IDIyNi4yMSAxOTQuMzA1VjYxLjg5ODJDMjI2LjIxIDU2LjA3ODggMjIwLjI1MiA1NC4wNjY3IDIyMC4yNTIgNTQuMDY2N0wxODEuMjUzIDM1LjI2N0MxNzIuNzMxIDMwIDE2Ny4xNDggMzYuMjEzOSAxNjcuMTQ4IDM2LjIxMzlDMTY3LjE0OCAzNi4yMTM5IDE3NC4zMjggMzEuMDQ1NSAxNzcuODQgNDAuODNWMjE1LjkwNUMxNzcuODQgMjE3LjEwOSAxNzcuNTgzIDIxOC4yOTIgMTc3LjA3MSAyMTkuMzU4QzE3Ni4wNDUgMjIxLjQyOSAxNzMuODE2IDIyMy4zNjIgMTY4LjQ3IDIyMi41NTNMMTY4Ljg0NCAyMjIuOTY4WiIvPjwvc3ZnPg==",
  "windsurf": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBCMTMyNCIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzA5QjZBMiIgc3Ryb2tlLW9wYWNpdHk9IjAuMyIgc3Ryb2tlLXdpZHRoPSI0Ii8+CiAgPGRlZnM+CiAgICA8bGluZWFyR3JhZGllbnQgaWQ9IndzLWcxIiB4MT0iNDgiIHkxPSI3MCIgeDI9IjIxMCIgeTI9IjE0MCIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgogICAgICA8c3RvcCBzdG9wLWNvbG9yPSIjMDBGNUQ0Ii8+CiAgICAgIDxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzAwQkJGOSIvPgogICAgPC9saW5lYXJHcmFkaWVudD4KICAgIDxsaW5lYXJHcmFkaWVudCBpZD0id3MtZzIiIHgxPSI0MiIgeTE9IjEyNSIgeDI9IjIxNiIgeTI9IjE5NSIgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiPgogICAgICA8c3RvcCBzdG9wLWNvbG9yPSIjMDlEM0FDIi8+CiAgICAgIDxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI1NjNFQiIvPgogICAgPC9saW5lYXJHcmFkaWVudD4KICA8L2RlZnM+CiAgPHBhdGggZD0iTTU2IDExMkM4MiA4MCAxMTYgNjYgMTU0IDY2QzE4NiA2NiAyMDIgODIgMjEyIDk2QzE5MiAxMDQgMTcyIDEwNCAxNTAgOTZDMTI0IDg4IDk0IDk4IDU2IDEyOFYxMTJaIiBmaWxsPSJ1cmwoI3dzLWcxKSIvPgogIDxwYXRoIGQ9Ik00NCAxNTJDNzYgMTE2IDExNCAxMDIgMTU0IDEwNkMxODQgMTA5IDIwMiAxMjQgMjE0IDEzOEMxOTAgMTQ4IDE2OCAxNDQgMTQ2IDEzNEMxMTYgMTIyIDgyIDEzNiA0NCAxNzBWMTUyWiIgZmlsbD0iIzAwRTVGRiIgZmlsbC1vcGFjaXR5PSIwLjg4Ii8+CiAgPHBhdGggZD0iTTUyIDE4OEM4NCAxNTYgMTE4IDE0NCAxNTYgMTQ4QzE4NCAxNTEgMTk4IDE2NCAyMTAgMTc2QzE4NCAxODggMTU4IDE4NiAxMzQgMTc2QzEwNiAxNjQgNzggMTc2IDUyIDIwMFYxODhaIiBmaWxsPSJ1cmwoI3dzLWcyKSIvPgo8L3N2Zz4K",
  "trae": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBGMTAxNCIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGMkU0RCIgc3Ryb2tlLW9wYWNpdHk9IjAuMzUiIHN0cm9rZS13aWR0aD0iNCIvPgogIDwhLS0gVHJhZSBCcmFuZCBHZW9tZXRyaWMgUGl4ZWwvU3F1YXJlIFQgTWFyayAtLT4KICA8cmVjdCB4PSI1MiIgeT0iNTgiIHdpZHRoPSI0NiIgaGVpZ2h0PSI0NiIgcng9IjEwIiBmaWxsPSIjRkYyRTREIi8+CiAgPHJlY3QgeD0iMTA1IiB5PSI1OCIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjQ2IiByeD0iMTAiIGZpbGw9IiNGRjJFNEQiLz4KICA8cmVjdCB4PSIxNTgiIHk9IjU4IiB3aWR0aD0iNDYiIGhlaWdodD0iNDYiIHJ4PSIxMCIgZmlsbD0iI0ZGMkU0RCIvPgogIDxyZWN0IHg9IjEwNSIgeT0iMTExIiB3aWR0aD0iNDYiIGhlaWdodD0iNDYiIHJ4PSIxMCIgZmlsbD0iI0ZGNEQ2NyIvPgogIDxyZWN0IHg9IjEwNSIgeT0iMTY0IiB3aWR0aD0iNDYiIGhlaWdodD0iMzYiIHJ4PSIxMCIgZmlsbD0iIzEwQjk4MSIvPgo8L3N2Zz4=",
  "trae-cn": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBGMTAxNCIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGMkU0RCIgc3Ryb2tlLW9wYWNpdHk9IjAuMzUiIHN0cm9rZS13aWR0aD0iNCIvPgogIDwhLS0gVHJhZSBCcmFuZCBHZW9tZXRyaWMgUGl4ZWwvU3F1YXJlIFQgTWFyayAtLT4KICA8cmVjdCB4PSI1MiIgeT0iNTgiIHdpZHRoPSI0NiIgaGVpZ2h0PSI0NiIgcng9IjEwIiBmaWxsPSIjRkYyRTREIi8+CiAgPHJlY3QgeD0iMTA1IiB5PSI1OCIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjQ2IiByeD0iMTAiIGZpbGw9IiNGRjJFNEQiLz4KICA8cmVjdCB4PSIxNTgiIHk9IjU4IiB3aWR0aD0iNDYiIGhlaWdodD0iNDYiIHJ4PSIxMCIgZmlsbD0iI0ZGMkU0RCIvPgogIDxyZWN0IHg9IjEwNSIgeT0iMTExIiB3aWR0aD0iNDYiIGhlaWdodD0iNDYiIHJ4PSIxMCIgZmlsbD0iI0ZGNEQ2NyIvPgogIDxyZWN0IHg9IjEwNSIgeT0iMTY0IiB3aWR0aD0iNDYiIGhlaWdodD0iMzYiIHJ4PSIxMCIgZmlsbD0iIzEwQjk4MSIvPgo8cmVjdCB4PSIxNjQiIHk9IjE0IiB3aWR0aD0iNzgiIGhlaWdodD0iNDQiIHJ4PSIxNiIgZmlsbD0iI0VGNDQ0NCIvPjx0ZXh0IHg9IjIwMyIgeT0iNDUiIGZvbnQtZmFtaWx5PSJJbnRlcixBcmlhbCxzYW5zLXNlcmlmIiBmb250LXNpemU9IjI4IiBmb250LXdlaWdodD0iODAwIiBmaWxsPSIjRkZGRkZGIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5DTjwvdGV4dD48L3N2Zz4=",
  "trae-solo": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBEMTYxNCIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzEwQjk4MSIgc3Ryb2tlLW9wYWNpdHk9IjAuNCIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHJlY3QgeD0iNTIiIHk9IjU4IiB3aWR0aD0iNDYiIGhlaWdodD0iNDYiIHJ4PSIxMCIgZmlsbD0iIzEwQjk4MSIvPjxyZWN0IHg9IjEwNSIgeT0iNTgiIHdpZHRoPSI0NiIgaGVpZ2h0PSI0NiIgcng9IjEwIiBmaWxsPSIjMTBCOTgxIi8+PHJlY3QgeD0iMTU4IiB5PSI1OCIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjQ2IiByeD0iMTAiIGZpbGw9IiMxMEI5ODEiLz48cmVjdCB4PSIxMDUiIHk9IjExMSIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjQ2IiByeD0iMTAiIGZpbGw9IiMzNEQzOTkiLz48cmVjdCB4PSIxMDUiIHk9IjE2NCIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjM2IiByeD0iMTAiIGZpbGw9IiNGRjJFNEQiLz48L3N2Zz4=",
  "trae-solo-cn": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBEMTYxNCIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzEwQjk4MSIgc3Ryb2tlLW9wYWNpdHk9IjAuNCIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHJlY3QgeD0iNTIiIHk9IjU4IiB3aWR0aD0iNDYiIGhlaWdodD0iNDYiIHJ4PSIxMCIgZmlsbD0iIzEwQjk4MSIvPjxyZWN0IHg9IjEwNSIgeT0iNTgiIHdpZHRoPSI0NiIgaGVpZ2h0PSI0NiIgcng9IjEwIiBmaWxsPSIjMTBCOTgxIi8+PHJlY3QgeD0iMTU4IiB5PSI1OCIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjQ2IiByeD0iMTAiIGZpbGw9IiMxMEI5ODEiLz48cmVjdCB4PSIxMDUiIHk9IjExMSIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjQ2IiByeD0iMTAiIGZpbGw9IiMzNEQzOTkiLz48cmVjdCB4PSIxMDUiIHk9IjE2NCIgd2lkdGg9IjQ2IiBoZWlnaHQ9IjM2IiByeD0iMTAiIGZpbGw9IiNGRjJFNEQiLz48cmVjdCB4PSIxNjQiIHk9IjE0IiB3aWR0aD0iNzgiIGhlaWdodD0iNDQiIHJ4PSIxNiIgZmlsbD0iI0VGNDQ0NCIvPjx0ZXh0IHg9IjIwMyIgeT0iNDUiIGZvbnQtZmFtaWx5PSJJbnRlcixBcmlhbCxzYW5zLXNlcmlmIiBmb250LXNpemU9IjI4IiBmb250LXdlaWdodD0iODAwIiBmaWxsPSIjRkZGRkZGIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5DTjwvdGV4dD48L3N2Zz4=",
  "zed": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzA4NENDRiIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMjIiIHN0cm9rZS13aWR0aD0iNCIvPgogIDwhLS0gWmVkIEF1dGhlbnRpYyBTdGVwcGVkIERpYWdvbmFsIFogTWFyayAtLT4KICA8cGF0aCBkPSJNNTQgNTRIMjAyVjk0SDE3NFY3OEg4MlYxNzhIMTAyVjIwMkg1NFY1NFoiIGZpbGw9IiNGRkZGRkYiIGZpbGwtb3BhY2l0eT0iMC4yOCIvPgogIDxwYXRoIGQ9Ik03NCA3OEgxODJMNzQgMTc4SDE4MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KICA8Y2lyY2xlIGN4PSIxODIiIGN5PSI3OCIgcj0iMTIiIGZpbGw9IiM5M0M1RkQiLz4KPC9zdmc+Cg==",
  "kiro": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzE3MEUyRSIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzkwNDZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuNCIgc3Ryb2tlLXdpZHRoPSI0Ii8+CiAgPCEtLSBLaXJvIEdob3N0IE1hcmsgLS0+CiAgPHBhdGggZD0iTTEyOCA0NkM4NCA0NiA2MCA3NiA2MCAxMjBWMTk2TDkyIDE3NkwxMTYgMTk4TDE0MCAxNzZMMTY0IDE5OEwxOTYgMTc2VjEyMEMxOTYgNzYgMTcyIDQ2IDEyOCA0NloiIGZpbGw9IiM5MDQ2RkYiLz4KICA8cGF0aCBkPSJNMTI4IDU2QzkyIDU2IDcwIDgyIDcwIDEyMFYxNzhMOTIgMTY0TDExNiAxODRMMTQwIDE2NEwxNjQgMTg0TDE4NiAxNjRWMTIwQzE4NiA4MiAxNjQgNTYgMTI4IDU2WiIgZmlsbD0iI0E4NTVGNyIgZmlsbC1vcGFjaXR5PSIwLjM1Ii8+CiAgPHJlY3QgeD0iOTYiIHk9IjEwMiIgd2lkdGg9IjE4IiBoZWlnaHQ9IjMwIiByeD0iOSIgZmlsbD0iI0ZGRkZGRiIvPgogIDxyZWN0IHg9IjE0MiIgeT0iMTAyIiB3aWR0aD0iMTgiIGhlaWdodD0iMzAiIHJ4PSI5IiBmaWxsPSIjRkZGRkZGIi8+Cjwvc3ZnPgo=",
  "devin": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBCMTMyNCIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzEwQjk4MSIgc3Ryb2tlLW9wYWNpdHk9IjAuMzUiIHN0cm9rZS13aWR0aD0iNCIvPgogIDwhLS0gQ29nbml0aW9uIERldmluIEdsb3dpbmcgTG9vcCBNYXJrIC0tPgogIDxwYXRoIGQ9Ik03NCAxMjhDNzQgOTYgOTggNzIgMTMwIDcyQzE2MiA3MiAxODYgOTYgMTg2IDEyOEMxODYgMTYwIDE2MiAxODQgMTMwIDE4NEg3NFYxMjhaIiBzdHJva2U9IiMyREQ0QkYiIHN0cm9rZS13aWR0aD0iMjAiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KICA8Y2lyY2xlIGN4PSIxMzAiIGN5PSIxMjgiIHI9IjIyIiBmaWxsPSIjMzhCREY4Ii8+Cjwvc3ZnPgo=",
  "cline": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzE4MTIwRSIvPgogIDxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0Y5NzMxNiIgc3Ryb2tlLW9wYWNpdHk9IjAuNCIgc3Ryb2tlLXdpZHRoPSI0Ii8+CiAgPHJlY3QgeD0iNDgiIHk9IjY0IiB3aWR0aD0iMTYwIiBoZWlnaHQ9IjEyOCIgcng9IjM0IiBmaWxsPSIjMjcxQTEyIiBzdHJva2U9IiNGOTczMTYiIHN0cm9rZS13aWR0aD0iMTQiLz4KICA8cmVjdCB4PSI4NiIgeT0iMTAyIiB3aWR0aD0iMjQiIGhlaWdodD0iMzIiIHJ4PSIxMiIgZmlsbD0iI0ZEQkE3NCIvPgogIDxyZWN0IHg9IjE0NiIgeT0iMTAyIiB3aWR0aD0iMjQiIGhlaWdodD0iMzIiIHJ4PSIxMiIgZmlsbD0iI0ZEQkE3NCIvPgogIDxwYXRoIGQ9Ik05OCAxNThIMTU4IiBzdHJva2U9IiNGQjkyM0MiIHN0cm9rZS13aWR0aD0iMTQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8L3N2Zz4K",
  "gemini-cli": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJnZW0iIHgxPSI0OCIgeTE9IjQ4IiB4Mj0iMjA4IiB5Mj0iMjA4IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzQyODVGNCIvPjxzdG9wIG9mZnNldD0iMC41MiIgc3RvcC1jb2xvcj0iIzlCNzJDQiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI0Q5NjU3MCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9IiMwQjExMjEiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iMjQ4IiBoZWlnaHQ9IjI0OCIgcng9IjUyIiBzdHJva2U9IiM2MEE1RkEiIHN0cm9rZS1vcGFjaXR5PSIwLjI4IiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNMTI4IDM4QzEzNCA5NCAxNjIgMTIyIDIxOCAxMjhDMTYyIDEzNCAxMzQgMTYyIDEyOCAyMThDMTIyIDE2MiA5NCAxMzQgMzggMTI4Qzk0IDEyMiAxMjIgOTQgMTI4IDM4WiIgZmlsbD0idXJsKCNnZW0pIi8+PC9zdmc+",
  "deepseek": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iI0VFRjJGRiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzRENkJGRSIgc3Ryb2tlLW9wYWNpdHk9IjAuMjUiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik01MiAxNDZDNTIgMTA0IDg2IDcyIDEzMCA3MkMxNjggNzIgMTk4IDk2IDIwNCAxMjhDMjEwIDEyNCAyMTggMTE0IDIyMiAxMDRDMjI0IDEyNiAyMTYgMTQ2IDIwMiAxNThDMTk0IDE4NCAxNjYgMjAwIDEzMCAyMDBDODYgMjAwIDUyIDE3OCA1MiAxNDZaIiBmaWxsPSIjNEQ2QkZFIi8+PHBhdGggZD0iTTcwIDExMkM1NiA5NiA0NiA4MiA0MiA3MEM2MCA3MiA3OCA4MiA5MCA5NiIgZmlsbD0iIzRENkJGRSIvPjxjaXJjbGUgY3g9IjE2NCIgY3k9IjEyNiIgcj0iMTAiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMTQyIDE1OEMxNTYgMTY0IDE3NCAxNjIgMTg2IDE1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjgiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==",
  "kimi-cli": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBCMEIwRiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMTYiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik03MiA2MlYxOTQiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLXdpZHRoPSIyNiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PHBhdGggZD0iTTE2OCA2Mkw5MiAxMjhMMTc0IDE5NCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjI2IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48Y2lyY2xlIGN4PSIxODIiIGN5PSI3NCIgcj0iMTYiIGZpbGw9IiMzOEJERjgiLz48L3N2Zz4=",
  "lingma": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJsbSIgeDE9IjQwIiB5MT0iNDAiIHgyPSIyMTYiIHkyPSIyMTYiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj48c3RvcCBzdG9wLWNvbG9yPSIjNjE1Q0VEIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMjU2M0VCIi8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0idXJsKCNsbSkiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iMjQ4IiBoZWlnaHQ9IjI0OCIgcng9IjUyIiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS1vcGFjaXR5PSIwLjIiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik0xMjggNTBMMTk4IDExOEwxMjggMTg2TDU4IDExOEwxMjggNTBaIiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjAiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48cGF0aCBkPSJNODggMTU4TDEyOCAxOThMMTY4IDE1OCIgc3Ryb2tlPSIjQTVGM0ZDIiBzdHJva2Utd2lkdGg9IjIwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48L3N2Zz4=",
  "qwenworkcn": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJxdyIgeDE9IjMyIiB5MT0iMzIiIHgyPSIyMjQiIHkyPSIyMjQiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj48c3RvcCBzdG9wLWNvbG9yPSIjNjM2NkYxIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjOEI1Q0Y2Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0idXJsKCNxdykiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iMjQ4IiBoZWlnaHQ9IjI0OCIgcng9IjUyIiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS1vcGFjaXR5PSIwLjIyIiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNMTI4IDUyTDE5MiA5MFYxNjZMMTI4IDIwNEw2NCAxNjZWOTBMMTI4IDUyWiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIwIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+PHBhdGggZD0iTTEyOCA5NlYxNjBNOTggMTEzTDE1OCAxNDNNMTU4IDExM0w5OCAxNDMiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLXdpZHRoPSIxOCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PC9zdmc+",
  "doubao": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJkYiIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzBFQTVFOSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzI1NjNFQiIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjZGIpIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yMiIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHJlY3QgeD0iNTQiIHk9IjY0IiB3aWR0aD0iMTQ4IiBoZWlnaHQ9IjEyOCIgcng9IjY0IiBmaWxsPSIjRkZGRkZGIi8+PGNpcmNsZSBjeD0iMTA0IiBjeT0iMTIyIiByPSIxMyIgZmlsbD0iIzBGMTcyQSIvPjxjaXJjbGUgY3g9IjE1MiIgY3k9IjEyMiIgcj0iMTMiIGZpbGw9IiMwRjE3MkEiLz48cGF0aCBkPSJNMTA4IDE1MEMxMTggMTYyIDEzOCAxNjIgMTQ4IDE1MCIgc3Ryb2tlPSIjMjU2M0VCIiBzdHJva2Utd2lkdGg9IjEwIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4=",
  "marscode": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzA1MkUyNCIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzEwQjk4MSIgc3Ryb2tlLW9wYWNpdHk9IjAuMzUiIHN0cm9rZS13aWR0aD0iNCIvPjxjaXJjbGUgY3g9IjEyOCIgY3k9IjEyOCIgcj0iNzQiIHN0cm9rZT0iIzEwQjk4MSIgc3Ryb2tlLXdpZHRoPSIxNiIvPjxwYXRoIGQ9Ik03OCAxNjRWOTJMMTI4IDEzOEwxNzggOTJWMTY0IiBzdHJva2U9IiM2RUU3QjciIHN0cm9rZS13aWR0aD0iMjAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjwvc3ZnPg==",
  "codebuddy": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJjYiIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzAwNTJEOSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzBFQTVFOSIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjY2IpIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yIiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNOTYgODJMNTQgMTI4TDk2IDE3NCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48cGF0aCBkPSJNMTYwIDgyTDIwMiAxMjhMMTYwIDE3NCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjE4IiBmaWxsPSIjQkFFNkZEIi8+PC9zdmc+",
  "codebuddy-cn": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJjYiIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzAwNTJEOSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzBFQTVFOSIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjY2IpIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yIiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNOTYgODJMNTQgMTI4TDk2IDE3NCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48cGF0aCBkPSJNMTYwIDgyTDIwMiAxMjhMMTYwIDE3NCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjE4IiBmaWxsPSIjQkFFNkZEIi8+PHJlY3QgeD0iMTY0IiB5PSIxNCIgd2lkdGg9Ijc4IiBoZWlnaHQ9IjQ0IiByeD0iMTYiIGZpbGw9IiNFRjQ0NDQiLz48dGV4dCB4PSIyMDMiIHk9IjQ1IiBmb250LWZhbWlseT0iSW50ZXIsQXJpYWwsc2Fucy1zZXJpZiIgZm9udC1zaXplPSIyOCIgZm9udC13ZWlnaHQ9IjgwMCIgZmlsbD0iI0ZGRkZGRiIgdGV4dC1hbmNob3I9Im1pZGRsZSI+Q048L3RleHQ+PC9zdmc+",
  "codebuddy-cn": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJjYiIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzAwNTJEOSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzBFQTVFOSIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjY2IpIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yIiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNOTYgODJMNTQgMTI4TDk2IDE3NCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48cGF0aCBkPSJNMTYwIDgyTDIwMiAxMjhMMTYwIDE3NCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48Y2lyY2xlIGN4PSIxMjgiIGN5PSIxMjgiIHI9IjE4IiBmaWxsPSIjQkFFNkZEIi8+PHJlY3QgeD0iMTY0IiB5PSIxNCIgd2lkdGg9Ijc4IiBoZWlnaHQ9IjQ0IiByeD0iMTYiIGZpbGw9IiNFRjQ0NDQiLz48dGV4dCB4PSIyMDMiIHk9IjQ1IiBmb250LWZhbWlseT0iSW50ZXIsQXJpYWwsc2Fucy1zZXJpZiIgZm9udC1zaXplPSIyOCIgZm9udC13ZWlnaHQ9IjgwMCIgZmlsbD0iI0ZGRkZGRiIgdGV4dC1hbmNob3I9Im1pZGRsZSI+Q048L3RleHQ+PC9zdmc+",
  "workbuddy": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJ3YiIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzA1OTY2OSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzBEOTQ4OCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjd2IpIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yMiIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHBhdGggZD0iTTU4IDg0TDg4IDE3MkwxMjggMTA4TDE2OCAxNzJMMTk4IDg0IiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjwvc3ZnPg==",
  "amazon-q": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJhcSIgeDE9IjMyIiB5MT0iMzIiIHgyPSIyMjQiIHkyPSIyMjQiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj48c3RvcCBzdG9wLWNvbG9yPSIjOEM0RkZGIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjRkY5OTAwIi8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzE2MTkyNSIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0idXJsKCNhcSkiIHN0cm9rZS1vcGFjaXR5PSIwLjU1IiBzdHJva2Utd2lkdGg9IjYiLz48cGF0aCBkPSJNMTI4IDQ4TDE5OCA4OFYxNjhMMTI4IDIwOEw1OCAxNjhWODhMMTI4IDQ4WiIgc3Ryb2tlPSJ1cmwoI2FxKSIgc3Ryb2tlLXdpZHRoPSIyMiIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxwYXRoIGQ9Ik0xNDQgMTQ0TDE5NCAxOTQiIHN0cm9rZT0iI0ZGOTkwMCIgc3Ryb2tlLXdpZHRoPSIyMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PC9zdmc+",
  "junie": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJqYiIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzIxRDc4OSIvPjxzdG9wIG9mZnNldD0iMC41NSIgc3RvcC1jb2xvcj0iIzA4N0NGQSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI0ZFMzE1RCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjamIpIi8+PHJlY3QgeD0iMzQiIHk9IjM0IiB3aWR0aD0iMTg4IiBoZWlnaHQ9IjE4OCIgcng9IjM0IiBmaWxsPSIjMEIwQzEwIi8+PHBhdGggZD0iTTE1MCA3MlYxNDZDMTUwIDE3MiAxMzIgMTg4IDEwNiAxODhDODggMTg4IDc2IDE4MCA2OCAxNjgiIHN0cm9rZT0iIzIxRDc4OSIgc3Ryb2tlLXdpZHRoPSIyMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PHJlY3QgeD0iNzYiIHk9IjE2OCIgd2lkdGg9IjU0IiBoZWlnaHQ9IjE0IiByeD0iNyIgZmlsbD0iI0ZGRkZGRiIvPjwvc3ZnPg==",
  "grok-cli": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzA5MDkwQiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMjIiIHN0cm9rZS13aWR0aD0iNCIvPjxjaXJjbGUgY3g9IjEyOCIgY3k9IjEyOCIgcj0iNjQiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLXdpZHRoPSIyMiIvPjxwYXRoIGQ9Ik02OCAxODhMMTkyIDY0IiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==",
  "comate": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJjbSIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzI5MzJFMSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzA2QjZENCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjY20pIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yMiIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHBhdGggZD0iTTE3NCA4MkMxNTQgNjQgMTIwIDY0IDk2IDgyQzY4IDEwNCA2NCAxNDYgODggMTcyQzExMiAxOTggMTU2IDE5NiAxNzggMTcyIiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjxjaXJjbGUgY3g9IjE3NiIgY3k9IjEyOCIgcj0iMTgiIGZpbGw9IiM2N0U4RjkiLz48L3N2Zz4=",
  "codegeex": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJjZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzNCNUJEQiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzhCNUNGNiIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjY2cpIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yMiIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHBhdGggZD0iTTE3MiA5MEMxNTYgNzAgMTI0IDY0IDk4IDc4QzY4IDk0IDYwIDEzNiA3OCAxNjZDOTYgMTk0IDE0MiAxOTggMTc0IDE3NFYxMzJIMTI4IiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjwvc3ZnPg==",
  "codearts": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJjYSIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iI0M3MDAwQiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI0Y5NzMxNiIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjY2EpIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yMiIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHBhdGggZD0iTTEyOCA1NEwxOTQgMTg2SDYyTDEyOCA1NFoiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLXdpZHRoPSIyMCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxjaXJjbGUgY3g9IjEyOCIgY3k9IjE0NCIgcj0iMTgiIGZpbGw9IiNGRkZGRkYiLz48L3N2Zz4=",
  "minimax": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJtbSIgeDE9IjIwIiB5MT0iNDAiIHgyPSIyMzYiIHkyPSIyMTYiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj48c3RvcCBzdG9wLWNvbG9yPSIjRkYyQTZEIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjRkY4QTRDIi8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0idXJsKCNtbSkiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iMjQ4IiBoZWlnaHQ9IjI0OCIgcng9IjUyIiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS1vcGFjaXR5PSIwLjIyIiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNNTYgMTc2Vjg0TDEwNCAxNDBMMTI4IDk2TDE1MiAxNDBMMjAwIDg0VjE3NiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48L3N2Zz4=",
  "amp": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJzZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iI0ZGNTU0MyIvPjxzdG9wIG9mZnNldD0iMC41IiBzdG9wLWNvbG9yPSIjQTExMkZGIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMDBDQkVDIi8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzExMTgyNyIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0idXJsKCNzZykiIHN0cm9rZS1vcGFjaXR5PSIwLjUiIHN0cm9rZS13aWR0aD0iNSIvPjxwYXRoIGQ9Ik03MiAxODZMMTI4IDYwTDE4NCAxODYiIHN0cm9rZT0idXJsKCNzZykiIHN0cm9rZS13aWR0aD0iMjQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxwYXRoIGQ9Ik05NCAxNDRIMTYyIiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==",
  "augment": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBCMTMyMCIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzJERDRCRiIgc3Ryb2tlLW9wYWNpdHk9IjAuNCIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHBhdGggZD0iTTEyOCA1MEwxOTggMTg4SDU4TDEyOCA1MFoiIHN0cm9rZT0iIzJERDRCRiIgc3Ryb2tlLXdpZHRoPSIyMCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxwYXRoIGQ9Ik0xMjggMTA2VjE2Mk0xMDAgMTM0SDE1NiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjE4IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4=",
  "warp": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJ3cCIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzAxQTRGRiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzAwRTVGRiIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9IiMwOTBEMTYiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iMjQ4IiBoZWlnaHQ9IjI0OCIgcng9IjUyIiBzdHJva2U9InVybCgjd3ApIiBzdHJva2Utb3BhY2l0eT0iMC40NSIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHBhdGggZD0iTTQ4IDE2OEw5MiA4NEwxMjggMTUyTDE2NCA4NEwyMDggMTY4IiBzdHJva2U9InVybCgjd3ApIiBzdHJva2Utd2lkdGg9IjI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48L3N2Zz4=",
  "factory": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzE4MTgxQiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0Y1OUUwQiIgc3Ryb2tlLW9wYWNpdHk9IjAuNDUiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik01OCAxODhWMTA0TDExMCAxMzRWMTA0TDE2MiAxMzRWNjhIMTk4VjE4OEg1OFoiIGZpbGw9IiNGQkJGMjQiLz48L3N2Zz4=",
  "tabnine": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJ0biIgeDE9IjAiIHkxPSIwIiB4Mj0iMjU2IiB5Mj0iMjU2IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzZEMjhEOSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI0VDNDg5OSIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9InVybCgjdG4pIi8+PHJlY3QgeD0iNCIgeT0iNCIgd2lkdGg9IjI0OCIgaGVpZ2h0PSIyNDgiIHJ4PSI1MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utb3BhY2l0eT0iMC4yMiIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHBhdGggZD0iTTY4IDc4SDE4OE0xMjggNzhWMTg4IiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==",
  "replit": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzFDMTkxNyIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0YyNjIwNyIgc3Ryb2tlLW9wYWNpdHk9IjAuNCIgc3Ryb2tlLXdpZHRoPSI0Ii8+PHJlY3QgeD0iNjQiIHk9IjU2IiB3aWR0aD0iNjAiIGhlaWdodD0iNDgiIHJ4PSIxMiIgZmlsbD0iI0YyNjIwNyIvPjxyZWN0IHg9IjEzMiIgeT0iMTA0IiB3aWR0aD0iNjAiIGhlaWdodD0iNDgiIHJ4PSIxMiIgZmlsbD0iI0ZCOTIzQyIvPjxyZWN0IHg9IjY0IiB5PSIxNTIiIHdpZHRoPSI2MCIgaGVpZ2h0PSI0OCIgcng9IjEyIiBmaWxsPSIjRjI2MjA3Ii8+PC9zdmc+",
  "bolt": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBCMTMyNCIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzEzODlGRCIgc3Ryb2tlLW9wYWNpdHk9IjAuNDUiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik0xNDYgNDZMNzAgMTM4SDEyNEwxMTAgMjEwTDE4NiAxMThIMTMyTDE0NiA0NloiIGZpbGw9IiMxMzg5RkQiLz48L3N2Zz4=",
  "v0": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzA5MDkwQiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMjQiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik01MiA4Nkw5NCAxNzRMMTM2IDg2IiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxyZWN0IHg9IjE1MCIgeT0iODgiIHdpZHRoPSI1MiIgaGVpZ2h0PSI4MiIgcng9IjI2IiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjAiLz48L3N2Zz4=",
  "iflycode": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJpZmx5IiB4MT0iMCIgeTE9IjAiIHgyPSIyNTYiIHkyPSIyNTYiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj48c3RvcCBzdG9wLWNvbG9yPSIjMDA3MEYzIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMDBDNkZGIi8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0idXJsKCNpZmx5KSIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMjIiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik0xMjggNThWMTk4TTc0IDk0TDE4MiAxNjJNMTgyIDk0TDc0IDE2MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4=",
  "joycode": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iI0UxMjUxQiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMjIiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik0xNTggNjZWMTQ4QzE1OCAxNzYgMTM4IDE5MiAxMDggMTkyQzg2IDE5MiA3MiAxODIgNjQgMTY4IiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjxjaXJjbGUgY3g9IjE1OCIgY3k9IjY2IiByPSIxNCIgZmlsbD0iI0ZERTA0NyIvPjwvc3ZnPg==",
  "opencode": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzA2MkUyMiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzEwQjk4MSIgc3Ryb2tlLW9wYWNpdHk9IjAuNDUiIHN0cm9rZS13aWR0aD0iNCIvPjxyZWN0IHg9IjQ4IiB5PSI2MCIgd2lkdGg9IjE2MCIgaGVpZ2h0PSIxMzYiIHJ4PSIyOCIgc3Ryb2tlPSIjMzREMzk5IiBzdHJva2Utd2lkdGg9IjE4Ii8+PHBhdGggZD0iTTg0IDEwMkwxMTggMTI4TDg0IDE1NE0xMzIgMTU0SDE3MiIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjE4IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48L3N2Zz4=",
  "zcode": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzE4MTgxQiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ExQTFBQSIgc3Ryb2tlLW9wYWNpdHk9IjAuMzUiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik03NiA4MEgxODBMNzYgMTc2SDE4MCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48L3N2Zz4=",
  "relay": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzdGMUQxRCIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0Y4NzE3MSIgc3Ryb2tlLW9wYWNpdHk9IjAuNCIgc3Ryb2tlLXdpZHRoPSI0Ii8+PGNpcmNsZSBjeD0iNzYiIGN5PSIxMjgiIHI9IjIyIiBmaWxsPSIjRkNBNUE1Ii8+PGNpcmNsZSBjeD0iMTgwIiBjeT0iODQiIHI9IjIyIiBmaWxsPSIjRkZGRkZGIi8+PGNpcmNsZSBjeD0iMTgwIiBjeT0iMTcyIiByPSIyMiIgZmlsbD0iI0ZGRkZGRiIvPjxwYXRoIGQ9Ik05OCAxMThMMTU4IDkyTTk4IDEzOEwxNTggMTY0IiBzdHJva2U9IiNGQ0E1QTUiIHN0cm9rZS13aWR0aD0iMTYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==",
  "mcp": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzA2NEUzQiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iIzM0RDM5OSIgc3Ryb2tlLW9wYWNpdHk9IjAuNDUiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik04NCAxMTZMMTI4IDE2MEwxNzIgMTE2TTEyOCA1MlYxNTYiIHN0cm9rZT0iIzM0RDM5OSIgc3Ryb2tlLXdpZHRoPSIyMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+PHJlY3QgeD0iNTgiIHk9IjE3OCIgd2lkdGg9IjE0MCIgaGVpZ2h0PSIyOCIgcng9IjE0IiBmaWxsPSIjQTdGM0QwIi8+PC9zdmc+",
  "gemini-cli": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJnZW0iIHgxPSI0OCIgeTE9IjQ4IiB4Mj0iMjA4IiB5Mj0iMjA4IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzQyODVGNCIvPjxzdG9wIG9mZnNldD0iMC41MiIgc3RvcC1jb2xvcj0iIzlCNzJDQiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI0Q5NjU3MCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIyNTYiIGhlaWdodD0iMjU2IiByeD0iNTYiIGZpbGw9IiMwQjExMjEiLz48cmVjdCB4PSI0IiB5PSI0IiB3aWR0aD0iMjQ4IiBoZWlnaHQ9IjI0OCIgcng9IjUyIiBzdHJva2U9IiM2MEE1RkEiIHN0cm9rZS1vcGFjaXR5PSIwLjI4IiBzdHJva2Utd2lkdGg9IjQiLz48cGF0aCBkPSJNMTI4IDM4QzEzNCA5NCAxNjIgMTIyIDIxOCAxMjhDMTYyIDEzNCAxMzQgMTYyIDEyOCAyMThDMTIyIDE2MiA5NCAxMzQgMzggMTI4Qzk0IDEyMiAxMjIgOTQgMTI4IDM4WiIgZmlsbD0idXJsKCNnZW0pIi8+PC9zdmc+",
  "amazon-q": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJhcSIgeDE9IjMyIiB5MT0iMzIiIHgyPSIyMjQiIHkyPSIyMjQiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj48c3RvcCBzdG9wLWNvbG9yPSIjOEM0RkZGIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjRkY5OTAwIi8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzE2MTkyNSIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0idXJsKCNhcSkiIHN0cm9rZS1vcGFjaXR5PSIwLjU1IiBzdHJva2Utd2lkdGg9IjYiLz48cGF0aCBkPSJNMTI4IDQ4TDE5OCA4OFYxNjhMMTI4IDIwOEw1OCAxNjhWODhMMTI4IDQ4WiIgc3Ryb2tlPSJ1cmwoI2FxKSIgc3Ryb2tlLXdpZHRoPSIyMiIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxwYXRoIGQ9Ik0xNDQgMTQ0TDE5NCAxOTQiIHN0cm9rZT0iI0ZGOTkwMCIgc3Ryb2tlLXdpZHRoPSIyMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PC9zdmc+",
  "grok-cli": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzA5MDkwQiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMjIiIHN0cm9rZS13aWR0aD0iNCIvPjxjaXJjbGUgY3g9IjEyOCIgY3k9IjEyOCIgcj0iNjQiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLXdpZHRoPSIyMiIvPjxwYXRoIGQ9Ik02OCAxODhMMTkyIDY0IiBzdHJva2U9IiNGRkZGRkYiIHN0cm9rZS13aWR0aD0iMjQiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPg==",
  "kimi-cli": "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjU2IiBoZWlnaHQ9IjI1NiIgdmlld0JveD0iMCAwIDI1NiAyNTYiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjI1NiIgaGVpZ2h0PSIyNTYiIHJ4PSI1NiIgZmlsbD0iIzBCMEIwRiIvPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSIyNDgiIGhlaWdodD0iMjQ4IiByeD0iNTIiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLW9wYWNpdHk9IjAuMTYiIHN0cm9rZS13aWR0aD0iNCIvPjxwYXRoIGQ9Ik03MiA2MlYxOTQiIHN0cm9rZT0iI0ZGRkZGRiIgc3Ryb2tlLXdpZHRoPSIyNiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PHBhdGggZD0iTTE2OCA2Mkw5MiAxMjhMMTc0IDE5NCIgc3Ryb2tlPSIjRkZGRkZGIiBzdHJva2Utd2lkdGg9IjI2IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48Y2lyY2xlIGN4PSIxODIiIGN5PSI3NCIgcj0iMTYiIGZpbGw9IiMzOEJERjgiLz48L3N2Zz4="
};

// 参考 Cockpit Tools 的静态官方图标资产目录管理机制：优先从 assets/editors/ 加载高保真官方图标，保留内联 URI 作为离线兜底
const OFFICIAL_EDITOR_ICON_ASSETS = {
  "antigravity": "assets/editors/antigravity.png",
  "antigravity_ide": "assets/editors/antigravity.png",
  "claude": "assets/editors/claude.png",
  "claude_code": "assets/editors/claude.png",
  "codex": "assets/editors/codex.svg",
  "cursor": "assets/editors/cursor.png",
  "gemini-cli": "assets/editors/gemini.png",
  "gemini-cli": "assets/editors/gemini.png",
  "copilot": "assets/editors/copilot.svg",
  "github_copilot": "assets/editors/copilot.svg",
  "vscode": "assets/editors/vscode.svg",
  "windsurf": "assets/editors/windsurf.svg",
  "deepseek": "assets/editors/deepseek.png",
  "qoder": "assets/editors/qoder.png",
  "qoder-cn": "assets/editors/qoder-cn.png",
  "qoder-cn": "assets/editors/qoder-cn.png",
  "qwenworkcn": "assets/editors/qwenworkcn.png",
  "lingma": "assets/editors/lingma.png",
  "codebuddy": "assets/editors/codebuddy.png",
  "codebuddy-cn": "assets/editors/codebuddy.png",
  "codebuddy-cn": "assets/editors/codebuddy.png",
  "workbuddy": "assets/editors/workbuddy.png",
  "doubao": "assets/editors/doubao.png",
  "trae": "assets/editors/trae.png",
  "trae-cn": "assets/editors/trae-cn.png",
  "trae-cn": "assets/editors/trae-cn.png",
  "trae-solo": "assets/editors/trae-work.png",
  "trae-solo": "assets/editors/trae-work.png",
  "trae-solo-cn": "assets/editors/trae-cn.png",
  "trae-solo-cn": "assets/editors/trae-cn.png",
  "kiro": "assets/editors/kiro.png",
  "amazon-q": "assets/editors/amazon-q.png",
  "amazon-q": "assets/editors/amazon-q.png",
  "opencode": "assets/editors/opencode.png",
  "cline": "assets/editors/cline.png",
  "junie": "assets/editors/junie.png",
  "zed": "assets/editors/zed.png",
  "grok-cli": "assets/editors/grok-cli.png",
  "grok-cli": "assets/editors/grok-cli.png",
  "kimi-cli": "assets/editors/kimi-cli.png",
  "kimi-cli": "assets/editors/kimi-cli.png",
  "comate": "assets/editors/comate.png",
  "codegeex": "assets/editors/codegeex.png",
  "codearts": "assets/editors/codearts.png",
  "minimax": "assets/editors/minimax.png",
  "amp": "assets/editors/amp.png",
  "augment": "assets/editors/augment.png",
  "warp": "assets/editors/warp.png",
  "factory": "assets/editors/factory.png",
  "devin": "assets/editors/devin.png",
  "tabnine": "assets/editors/tabnine.png",
  "replit": "assets/editors/replit.png",
  "bolt": "assets/editors/bolt.png",
  "v0": "assets/editors/v0.png",
  "marscode": "assets/editors/marscode.png",
  "iflycode": "assets/editors/iflycode.png",
  "joycode": "assets/editors/joycode.png",
  "zcode": "assets/editors/zcode.png"
};

function getEditorLogoSvg(editorId, className = "w-5 h-5") {
  const reg = findEditorRecord(editorId);
  const rawKey = String(editorId || "").trim().toLowerCase();
  const key = reg ? reg.id : rawKey;
  const assetPath = OFFICIAL_EDITOR_ICON_ASSETS[key] || OFFICIAL_EDITOR_ICON_ASSETS[rawKey];
  const fallbackUri = OFFICIAL_EDITOR_ICON_URIS[key] || OFFICIAL_EDITOR_ICON_URIS[rawKey] || "";
  const alt = (reg && reg.name) ? reg.name : (editorId || "AI Editor");

  if (assetPath) {
    const fallbackAttr = fallbackUri ? ` data-fallback-uri="${fallbackUri}"` : "";
    return `<img src="${assetPath}"${fallbackAttr} data-editor-img-fallback="1" alt="${alt}" class="${className} inline-block align-middle rounded-[7px] object-contain shrink-0 select-none shadow-sm ring-1 ring-black/10 dark:ring-white/15 bg-white/80 dark:bg-slate-900/60 p-[1px]" draggable="false" />`;
  }
  if (fallbackUri) {
    return `<img src="${fallbackUri}" alt="${alt}" class="${className} inline-block align-middle rounded-[7px] object-cover shrink-0 select-none shadow-sm ring-1 ring-black/10 dark:ring-white/15" draggable="false" />`;
  }
  if (!reg || !reg.logoSvg) {
    return `<svg viewBox="0 0 24 24" fill="none" class="${className} inline-block align-middle" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9" stroke="#94a3b8" stroke-width="2"/><path d="M12 8V16M8 12H16" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  return reg.logoSvg.replace(/class="[^"]*"/, `class="${className} inline-block align-middle"`);
}

/**
 * Return friendly display name for editor/platform
 */
const EDITORS_BILINGUAL_MAP = {"cursor":{"zh":"Cursor","en":"Cursor","vendor":"Anysphere","region":"global"},"claude":{"zh":"Claude","en":"Claude","vendor":"Anthropic","region":"global"},"codex":{"zh":"Codex","en":"Codex","vendor":"OpenAI","region":"global"},"antigravity":{"zh":"Antigravity","en":"Antigravity","vendor":"Google","region":"global"},"gemini-cli":{"zh":"Gemini CLI","en":"Gemini CLI","vendor":"Google","region":"global"},"copilot":{"zh":"VS Code / Copilot","en":"VS Code / Copilot","vendor":"Microsoft / GitHub","region":"global"},"deepseek":{"zh":"DeepSeek","en":"DeepSeek Harness","vendor":"DeepSeek","region":"global"},"qoder":{"zh":"Qoder 国际版","en":"Qoder","vendor":"Alibaba","region":"global"},"qoder-cn":{"zh":"Qoder 国内版","en":"Qoder CN","vendor":"Alibaba","region":"cn"},"qwenworkcn":{"zh":"千问 QwenWork","en":"QwenWork CN","vendor":"Alibaba","region":"cn"},"lingma":{"zh":"通义灵码","en":"Tongyi Lingma","vendor":"Alibaba","region":"cn"},"workbuddy":{"zh":"WorkBuddy","en":"WorkBuddy","vendor":"Tencent","region":"cn"},"codebuddy":{"zh":"CodeBuddy 国际版","en":"CodeBuddy","vendor":"Tencent","region":"global"},"codebuddy-cn":{"zh":"CodeBuddy 国内版","en":"CodeBuddy CN","vendor":"Tencent","region":"cn"},"doubao":{"zh":"豆包","en":"Doubao","vendor":"ByteDance","region":"cn"},"trae":{"zh":"Trae 国际版","en":"Trae","vendor":"ByteDance","region":"global"},"trae-cn":{"zh":"Trae 国内版","en":"Trae CN","vendor":"ByteDance","region":"cn"},"trae-solo":{"zh":"TRAE SOLO 国际版","en":"TRAE SOLO","vendor":"ByteDance","region":"global"},"trae-solo-cn":{"zh":"TRAE SOLO 国内版","en":"TRAE SOLO CN","vendor":"ByteDance","region":"cn"},"kiro":{"zh":"Kiro","en":"Kiro","vendor":"Amazon","region":"global"},"amazon-q":{"zh":"Amazon Q","en":"Amazon Q","vendor":"Amazon","region":"global"},"windsurf":{"zh":"Windsurf","en":"Windsurf","vendor":"Windsurf","region":"global"},"opencode":{"zh":"OpenCode","en":"OpenCode","vendor":"OpenCode","region":"global"},"cline":{"zh":"Cline / Roo Code","en":"Cline / Roo Code","vendor":"Cline","region":"global"},"junie":{"zh":"JetBrains Junie","en":"JetBrains Junie","vendor":"JetBrains","region":"global"},"zed":{"zh":"Zed","en":"Zed","vendor":"Zed Industries","region":"global"},"grok-cli":{"zh":"Grok CLI","en":"Grok CLI","vendor":"xAI","region":"global"},"kimi-cli":{"zh":"Kimi CLI","en":"Kimi CLI","vendor":"Moonshot AI","region":"cn"},"comate":{"zh":"文心快码 Comate","en":"Baidu Comate","vendor":"Baidu","region":"cn"},"codegeex":{"zh":"智谱 CodeGeeX","en":"CodeGeeX","vendor":"Zhipu AI","region":"cn"},"codearts":{"zh":"华为 CodeArts Snap","en":"CodeArts Snap","vendor":"Huawei","region":"cn"},"minimax":{"zh":"MiniMax Agent","en":"MiniMax Agent","vendor":"MiniMax","region":"cn"},"amp":{"zh":"Amp / Cody","en":"Amp / Cody","vendor":"Sourcegraph","region":"global"},"augment":{"zh":"Augment","en":"Augment","vendor":"Augment Code","region":"global"},"warp":{"zh":"Warp AI","en":"Warp AI","vendor":"Warp","region":"global"},"factory":{"zh":"Factory Droid","en":"Factory Droid","vendor":"Factory","region":"global"},"devin":{"zh":"Devin","en":"Devin","vendor":"Cognition","region":"global"},"tabnine":{"zh":"Tabnine","en":"Tabnine","vendor":"Tabnine","region":"global"},"replit":{"zh":"Replit Agent","en":"Replit Agent","vendor":"Replit","region":"global"},"bolt":{"zh":"Bolt.new","en":"Bolt.new","vendor":"StackBlitz","region":"global"},"v0":{"zh":"v0","en":"v0","vendor":"Vercel","region":"global"},"marscode":{"zh":"豆包 MarsCode","en":"MarsCode","vendor":"ByteDance","region":"cn"},"iflycode":{"zh":"讯飞 iFlyCode","en":"iFlyCode","vendor":"iFlytek","region":"cn"},"joycode":{"zh":"京东 JoyCode","en":"JoyCode","vendor":"JD.com","region":"cn"}};

function getEditorDisplayName(editorId, preferLang) {
  const reg = findEditorRecord(editorId);
  const canonicalId = reg ? reg.id : String(editorId || "").trim().toLowerCase();
  const bi = EDITORS_BILINGUAL_MAP[canonicalId] || EDITORS_BILINGUAL_MAP[canonicalId.replace(/_/g, "-")];
  const lang = preferLang || (typeof window !== "undefined" && window.I18n && typeof window.I18n.getLang === "function" ? window.I18n.getLang() : "zh");
  if (bi) {
    return lang === "en" ? (bi.en || bi.zh) : (bi.zh || bi.en);
  }
  if (reg) {
    if (lang === "en" && reg.name_en) return reg.name_en;
    if (lang !== "en" && reg.name_zh) return reg.name_zh;
    if (reg.name) return reg.name;
  }
  return editorId || "未知平台";
}

function getEditorBilingualName(editorId) {
  const reg = findEditorRecord(editorId);
  const canonicalId = reg ? reg.id : String(editorId || "").trim().toLowerCase();
  const bi = EDITORS_BILINGUAL_MAP[canonicalId] || EDITORS_BILINGUAL_MAP[canonicalId.replace(/_/g, "-")];
  if (!bi) return getEditorDisplayName(editorId);
  if (bi.zh && bi.en && bi.zh !== bi.en) return `${bi.zh} (${bi.en})`;
  return bi.zh || bi.en || getEditorDisplayName(editorId);
}

function getEditorMeta(editorId) {
  const reg = findEditorRecord(editorId);
  const canonicalId = reg ? reg.id : String(editorId || "").trim().toLowerCase();
  const bi = EDITORS_BILINGUAL_MAP[canonicalId] || EDITORS_BILINGUAL_MAP[canonicalId.replace(/_/g, "-")];
  return {
    id: canonicalId,
    zh: bi ? bi.zh : (reg && (reg.name_zh || reg.name)) || editorId,
    en: bi ? bi.en : (reg && (reg.name_en || reg.name)) || editorId,
    vendor: (bi && bi.vendor) || (reg && reg.vendor) || "",
    region: (bi && bi.region) || (reg && reg.region) || "global"
  };
}

/**
 * 中英文语言主推助手权重表：
 * - 中文(zh)主推：WorkBuddy、豆包、千问办公、Qoder、TRAE、CodeBuddy、Kimi CLI
 * - 英文(en)主推：Claude、Codex、Cursor、Antigravity
 * 仅用于调整排序权重，不隐藏或取消任何其它助手。
 */
const LANGUAGE_FEATURED_EDITORS = {
  zh: [
    "workbuddy",
    "doubao",
    "qwenworkcn",
    "qoder",
    "qoder-cn",
    "trae",
    "trae-cn",
    "codebuddy",
    "codebuddy-cn",
    "kimi-cli"
  ],
  en: [
    "claude",
    "codex",
    "cursor",
    "antigravity"
  ]
};

function getEditorLanguagePriority(editorId, preferLang) {
  const lang = (preferLang || (typeof window !== "undefined" && window.I18n && typeof window.I18n.getLang === "function" ? window.I18n.getLang() : "zh")) === "en" ? "en" : "zh";
  const norm = String(editorId || "").trim().toLowerCase().replace(/_/g, "-");
  const list = LANGUAGE_FEATURED_EDITORS[lang] || [];
  const idx = list.indexOf(norm);
  if (idx >= 0) {
    return (list.length - idx) * 100;
  }
  return 0;
}

/**
 * Return tailwind badge color classes for editor
 */
function getEditorBadgeColor(editorId) {
  const reg = findEditorRecord(editorId);
  const color = reg && reg.color ? reg.color : "#94a3b8";
  const id = reg ? reg.id : (editorId || "");
  switch (id) {
    case "relay": return "bg-rose-500/20 text-rose-300 border border-rose-500/40";
    case "claude": return "bg-amber-500/20 text-amber-300 border border-amber-500/40";
    case "codex": return "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40";
    case "antigravity": return "bg-purple-500/20 text-purple-300 border border-purple-500/40";
    case "antigravity_ide": return "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40";
    case "zed": return "bg-slate-500/20 text-slate-200 border border-slate-500/40";
    case "copilot": return "bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40";
    case "devin": return "bg-sky-500/20 text-sky-300 border border-sky-500/40";
    case "kiro": return "bg-zinc-500/20 text-zinc-200 border border-zinc-500/40";
    case "cursor": return "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40";
    case "grok-cli":
    case "grok_cli": return "bg-teal-500/20 text-teal-300 border border-teal-500/40";
    case "codebuddy":
    case "codebuddy-cn":
    case "codebuddy_cn": return "bg-violet-500/20 text-violet-300 border border-violet-500/40";
    case "workbuddy": return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
    case "doubao":
    case "marscode": return "bg-sky-500/20 text-sky-300 border border-sky-500/40";
    case "qwenworkcn": return "bg-violet-500/20 text-violet-300 border border-violet-500/40";
    case "kimi-cli":
    case "kimi_cli": return "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40";
    case "qoder":
    case "qoder-cn":
    case "qoder_cn": return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
    case "zcode": return "bg-slate-500/20 text-slate-200 border border-slate-500/40";
    case "trae":
    case "trae-solo":
    case "trae_solo":
    case "trae-cn":
    case "trae_cn":
    case "trae-solo-cn":
    case "trae_solo_cn": return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
    default: return "bg-slate-500/20 text-slate-300 border border-slate-500/30";
  }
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

if (typeof window !== 'undefined') {
  window.EDITORS_REGISTRY = EDITORS_REGISTRY;
  window.EDITORS_BUILTIN_SKILLS = EDITORS_BUILTIN_SKILLS;
  window.findEditorRecord = findEditorRecord;
  window.getEditorLogoSvg = getEditorLogoSvg;
  window.getEditorDisplayName = getEditorDisplayName;
  window.getEditorBilingualName = getEditorBilingualName;
  window.getEditorMeta = getEditorMeta;
  window.EDITORS_BILINGUAL_MAP = EDITORS_BILINGUAL_MAP;
  window.LANGUAGE_FEATURED_EDITORS = LANGUAGE_FEATURED_EDITORS;
  window.getEditorLanguagePriority = getEditorLanguagePriority;
  window.getEditorBadgeColor = getEditorBadgeColor;
  window.detectEditorForPath = detectEditorForPath;
  if (typeof document !== 'undefined' && !window.__omsEditorImgFallbackBound) {
    window.__omsEditorImgFallbackBound = true;
    document.addEventListener('error', (event) => {
      const el = event.target;
      if (!el || el.tagName !== 'IMG' || el.getAttribute('data-editor-img-fallback') !== '1') return;
      if (!el.dataset.retried) {
        el.dataset.retried = '1';
        const rawSrc = el.getAttribute('src') || '';
        el.src = '../' + rawSrc;
      } else if (el.dataset.fallbackUri && el.src !== el.dataset.fallbackUri) {
        el.src = el.dataset.fallbackUri;
      } else {
        el.removeAttribute('data-editor-img-fallback');
      }
    }, true);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    EDITORS_REGISTRY,
    EDITORS_BUILTIN_SKILLS,
    findEditorRecord,
    getEditorLogoSvg,
    getEditorDisplayName,
    getEditorBadgeColor,
    detectEditorForPath,
    getEditorLanguagePriority
  };
}
