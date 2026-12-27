# OhMySkills (ohmyskills) 项目全景开发计划手册

> **项目代号**：OhMySkills (`ohmyskills`)  
> **当前基线**：`v0.7.4`（2026-12-27；落地桌面端“规则体检”全面重构与截图临时路径隔离、完成 `PLAN-25` 控制面定位统一与 `data/registry.json` 净化、`TeamPack`/`HandoffCard`/`Routines` 核心与 CLI/Tauri/MCP 11 工具增量扩展、桌面端“工作流”Tab 双语验收及零 `clippy -D warnings` 告警；此前 `v0.7.3` / `v0.7.2` / `v0.7.1` / `v0.7.0` 全量能力均已保留；许可证为 MIT）。
> **核心定位**：对标 `oh-my-zsh` 开发者心智的零后端极简纯前端 AI 技能与规则治理工作台 + 跨平台原生 CLI / Tauri 2 桌面端引擎，专注解决多 AI 助手共存下的上下文膨胀、规则冲突、跨端软链漂移、会话日志离散与缺乏可视化溯源的痛点。

---

## 一、 品牌定位与生态战略 (Brand & Strategic Vision)

### 1. 品牌心智分析
* **开发者文化共鸣**：`oh-my-zsh`、`oh-my-posh` 奠定了开源界“将混乱、碎片化的底层配置统一梳理为模块化、高美观度、即用即爽的生态体系”的统领级心智。`OhMySkills` 承接了这层天然信任感。
* **统一命令认知**：全端统一命令为 `ohmyskills`，彻底淘汰分散旧指令，提供统一的 CLI 交互心智与标准化本地数据存储规范（`~/.ohmyskills/`）。
* **全生命周期闭环**：
  1. **规则编写与体检 (Doctor & Linter)**：检测死链、规范 Frontmatter、量化 Token 膨胀；
  2. **动态元路由 (Meta-Router)**：将 50+ 个分散规则平铺收敛为 1 条动态调度 Prompt，节约 85% 上下文；
  3. **多端会话日志增量扫描 (Session Analytics)**：全平台（Win/Mac/Linux）基于 `scan_cache.json`（`SCAN_CACHE_SCHEMA_VERSION = 4`）对 10 个已实证扫描器增量提取会话历史（`antigravity`、`claude`、`codex`、`copilot`、`deepseek`、`doubao`、`opencode`、`qoder`、`qwenworkcn`、`workbuddy`）；
  4. **三维度全景看板 (Three-Dimension Insights)**：Skills 列表画像、编辑器维度下钻、会话历史时间轴全景。

### 2. TLD 域名矩阵

| 后缀建议 | 优先级 | 适用场景与优势 | 建议策略 |
| :--- | :--- | :--- | :--- |
| **`ohmyskills.dev`** | **首选推荐** | Google 专为开发者工具打造，自带 HSTS 强制 HTTPS，极客辨识度极高。 | 推荐作为正式主域名使用。 |
| **`ohmyskills.com`** | **商业首选** | 泛商业通用性最高，利于防御性注册及后续商业化扩张。 | 若原价建议同步购入保护。 |
| **`ohmyskills.org`** | **备选方案** | 开源/社区/工具站公信力强。 | 作为备用或镜像域名。 |
| **`ohmyskills.sh`** | **极客备选** | 呼应 Shell/脚本自动化属性。 | 预算充裕时可考虑。 |

---

## 二、 系统架构与双引擎体系 (Architecture)

OhMySkills 采用**双引擎协同架构**：纯客户端浏览器工作台（Web Workbench）+ 跨平台原生极速 CLI（Rust 编译），并在前端严格保持**官网推广主页**与**治理分析平台**的物理分离解耦：

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           OhMySkills 治理生态体系                                │
├──────────────────────────────────────┬──────────────────────────────────────────┤
│ 1. 纯前端 Web 架构 (Client Frontend) │ 2. 跨平台底层引擎 (ohmyskills CLI in Rust)│
├──────────────────────────────────────┼──────────────────────────────────────────┤
│ • 官网推广落地页 (index.html, 公开部署)│ • 零 C 依赖纯原生编译 (Windows/macOS/Linux)│
│ • 独立治理与分析平台 (app.html, 本地工作台)│ • 毫秒级多端增量日志扫描 (JSONL / SQLite) │
│ • 0 后端、0 数据库、100% 浏览器内运行   │ • 自动适配系统原生计划调度 (LaunchAgent) │
│ • 动态元路由编译器 (Meta-Router)     │ • 大白话智能意图与历史加权检索 (route/load)│
│ • 三维度调用全景分析面板 (Analytics)  │ • 本地会话提示词自动记录与冷热库治理      │
│ • 一键导出便携独立 HTML 与标准 ZIP 归档│ • 智能唤起 (ohmyskills open 默认进工作台) │
└──────────────────────────────────────┴──────────────────────────────────────────┘
```

### 前端页面物理职责解耦准则

| 页面文件 | 物理定位 | 核心职责与边界 | 唤起/部署方式 |
| :--- | :--- | :--- | :--- |
| **`index.html`** | 对外宣传推广落地页 (Landing Page) | 面向 Vercel（`dist-site/`）公开托管发布。聚焦品牌介绍、极速安装命令盒、特性卡片、三维度调用全景/Token减负效果演示（Showcase & Demos）与架构图解。绝无本地重型分析或未安装报错。 | 部署至公网，或本地执行 `ohmyskills open --landing` 打开 `dist-site/index.html` 预览 |
| **`app.html`** | 服务治理与三维度分析平台 (Workbench & Analytics) | 面向开发者日常治理与数据透视的高频工作台。源码模板位于 `web/app/app.html`，须经 `bash scripts/build-web.sh --app` 构建为 100% 离线 `dist-app/`（含预编译 Tailwind CSS 与显式 CSP）后内嵌至 Tauri 2 桌面端；请勿直接双击打开 `web/app/app.html`。 | 本地执行 `ohmyskills open` 启动 `OhMySkills.app`（内嵌 `dist-app/app.html`） |

### 仓库物理布局（v0.5 基线）

页面按职责物理分离：`web/landing/` 构建至 Vercel 静态站点 `dist-site/`，`web/app/` 与 `web/shared/`（含 `audit.js`、`analytics.js`、`bridge.js`、`editors.js`、`i18n.js`、`release-fallback.js`）构建至 Tauri 2 桌面端离线产物 `dist-app/`（`bash scripts/build-web.sh --all`）。Rust 工作区位于 `src/crates/`（`ohmyskills-core`、`ohmyskills-cli`），桌面端位于 `src/desktop/tauri/`，DSH 插件位于 `integrations/dsh-plugin/`，编辑器唯一真值源位于 `data/editors.json`（44 项；当前 `v0.7.3` 为 14 项 `verified`、`v0.5` 基线为 13 项，61 个唯一 alias）。完整目录见 `docs/PROJECT_INFO.md` 第 2 节。


---

## 三、 全阶段里程碑实施路线图 (Milestones & Roadmap)

### Phase 1: 核心解析与体检算法库 (已完成)
* **核心交付**：
  1. 引入轻量级 `js-yaml` 与 `tiktoken` 客户端打包版本；
  2. 实现 `parser.js`：解析 Markdown 头部 YAML Frontmatter（`name`, `description`, `globs`, `alwaysApply` 等）；
  3. 实现 `doctor.js` 诊断引擎：
     - 检测缺少 `description` 或意图描述模糊的规则；
     - 检测同名/重复命名的规则；
     - 检测失效的关联文件链接；
     - 准确计算静态注入将占用的 Context Tokens 数量，并给出优化评级（A/B/C/F）。

### Phase 2: 沉浸式工作台与交互式看板 (已完成)
* **核心交付**：
  1. 基于 Tailwind CSS 打造高质感暗黑主题全景工作台；
  2. 实现主拖拽区：支持直接拖拽整个项目目录或多个 `.md` / `.mdc` 文件；
  3. 渲染交互式技能卡片广场：
     - 领域分类筛选（前端/后端/测试/DevOps/协同）；
     - 实时模糊搜索（名称、描述、关键词）；
     - 场景提示词（Scenario Prompts）一键复制。

### Phase 3: 智能路由生成与打包导出套件 (已完成)
* **核心交付**：
  1. 实现 `router.js`：提取全部技能的核心触发词与描述，合成动态调度 Meta-Router Prompt；
  2. 针对目标平台（Cursor、Claude Code、Antigravity、Copilot）一键自适应导出格式；
  3. 实现一键打包 ZIP 归档与一键导出便携单文件离线 HTML 看板。

### Phase 4: 全局公共规则市场与 SEO 矩阵 (已完成)
* **核心交付**：
  1. 整合 skills.sh、cursor.directory、awesome-cursorrules 精选规则，提供即时搜索与一键导入；
  2. 实现 `i18n.js` 中英双语无缝切换引擎；
  3. 建立 SEO 静态承接页集群（`build-seo-pages.js`）与 sitemap 索引。

### Phase 5: 跨系统会话日志增量采集引擎 (本次重点交付)
* **目标**：实现无侵入、零依赖、跨全平台（Win/Mac/Linux）的多编辑器本地会话日志增量扫描。
* **核心交付**：
  1. **架构统一更名**：底层引擎升级为 `ohmyskills`（v0.2.0），本地环境彻底淘汰旧命令；
  2. **多端物理日志解析适配器**：
     - **Google Antigravity**：自动读取 `~/.gemini/antigravity/brain/*/transcript.jsonl`，精确提取 `USER_INPUT`、`<SKILL>` 标签与工具读取记录；
     - **Claude Code**：自动扫描 `~/.claude/projects/*/*.jsonl` 与 `history.jsonl`；
     - **OpenAI Codex**：自动解析 `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` 与 `history.jsonl`；
     - **Qoder CN**：自动解析 `~/.qoder-cn/skill-usage.json` 与任务执行记录；
  3. **双重证据链判别机制**：优先关联用户显式指令（`/skill`、`ohmyskills load`），辅以模型执行步骤中对 `SKILL.md` 的读取路径，关联最临近用户 Prompt；
  4. **幂等去重与增量存储**：以 `(editor, session_id, matched_skill, timestamp)` 为唯一复合主键，毫秒级输出规范化 `~/.ohmyskills/analytics.json`。

### Phase 6: 三维度会话与技能调用分析看板 (本次重点交付)
* **目标**：在 Web 工作台与本地看板中提供专业的数据透视与溯源能力。
* **核心交付**：
  1. **维度 1：Skills 列表画像**
     - 技能名称、所属领域、调用总数、最近调用时间（精确到秒）；
     - 跨编辑器调用占比彩色进度条（Antigravity、Claude Code、Codex、Qoder）；
     - TOP 3 高频真实会话提示词与一键复制。
  2. **维度 2：编辑器维度下钻**
     - 支持编辑器切换筛选（全部 / Antigravity / Claude Code / Codex / Qoder）；
     - 独立会话卡片流：展示触发时间、用户原始输入 (User Input)、命中技能徽标与提示词摘要。
  3. **维度 3：会话历史时间轴全景**
     - 全量时间倒序垂直流式时间轴（Timeline）；
     - 包含时间戳、编辑器徽标、用户原始输入项、关联激活技能标签与一键复用提示词。
  4. **交互体验**：提供全文模糊检索、编辑器即时切换与秒级刷新。

### Phase 7: 全平台原生零常驻计划调度套件 (本次重点交付)
* **目标**：实现各操作系统原生定时调度，空闲时内存占用 0 MB。
* **核心交付**：
  1. **macOS**：自动生成并加载 LaunchAgent 描述文件 `~/Library/LaunchAgents/dev.ohmyskills.scanner.plist`（1 小时周期）；
  2. **Linux (Desktop)**：自动生成 systemd user service 与 timer（`~/.config/systemd/user/ohmyskills-scan.timer`）；
  3. **Windows**：通过 `schtasks /create` 注册每小时静默后台增量扫描任务；
  4. 统一命令控制：`ohmyskills daemon install` 与 `ohmyskills daemon uninstall`。

### v0.5.0 已交付能力基线（2026-12-25）
* **SSOT 对齐与安全/CI 门禁**：`data/editors.json`（44 项 / 61 个唯一 alias / 13 项 `verified`）与 `web/shared/editors.js` 主键子集一致性校验；`tauri.conf.json` 配置显式基线 CSP 并移除 `unpkg.com` 回退；`server.rs` 实施本地/Tauri CORS 白名单（支持 `OHMYSKILLS_CORS_ORIGINS`）；建立 `.github/workflows/ci.yml`、`release.yml` 与 `stats-archive.yml` 三条工作流。
* **增量缓存与存储瘦身**：落地 `~/.ohmyskills/scan_cache.json` 指纹缓存（`SCAN_CACHE_SCHEMA_VERSION = 3`）与 `ohmyskills scan --full`；停止在 `analytics.json` 中重复持久化 `recent_invocations`，保留 `#[serde(default)]` 读取兼容。
* **Rule Audit UI、项目级导出与 OpenCode 扫描器**：桌面端新增 `#tab-view-audit`（A~F 评级、问题明细与 `cursor`/`claude`/`antigravity` Meta-Router 预览/复制）；CLI 新增 `ohmyskills export --target <id> [--project <dir>] [--dry-run]`（支持 `devin`/`tabnine`/`replit`/`bolt`/`v0`）；新增 `opencode.rs` 只读 SQLite 扫描器。
* **跨助手会话直达跳转与 Codex rollout 解析**：新增 `source_app` 来源归因与 Tauri 命令 `get_jump_capabilities`，支持 `doubao`/`doubaowork`、`codex`、`workbuddy`、`qwenworkcn` 深链直达及终端/命令回退；扩展 `codex.rs` 解析新版 `response_item` rollout 与 `session_meta` UUID。

### v0.5.x 实际发布记录（对齐 `git tag` 与 `CHANGELOG.md`，原 `PLAN-21` 的 `T01–T10` 已并入 `v0.5.1–v0.5.6`，未单独发布 `v0.5.9`/`v0.5.10`）

| 版本（Tag） | 日期 | 实际交付摘要（对应原规划任务） |
| :--- | :--- | :--- |
| `v0.5.1` | 2026-12-25 | `T01`：发布基线收口、`validate-editors.js` 抽取、`audit.js` 单测、`release.yml` 加固 |
| `v0.5.2` | 2026-12-26 | `T02`：Rule Audit 引擎深化（8 条规则码 / SARIF 2.1.0 / `--fail-on`）与复合 Audit Action |
| `v0.5.3` | 2026-12-26 | `T03–T10` 主体合入：多目标 Meta-Router、桌面 `project_export`、`copilot`/`deepseek` 扫描器、核心模块拆分、`doctor --editors`、stdio MCP（5 工具）、`skill init/diff/check`、`security.rs`、Homebrew Formula 与 `verify-release.sh` |
| `v0.5.4` | 2026-12-26 | Tauri updater 公钥与 `latest.json` 验签配置、Windows 编译/PowerShell 校验修复 |
| `v0.5.5` | 2026-12-26 | 发布后校验与 `install.sh` 限流回退加固（`GH_TOKEN` / 重试 / redirect fallback） |
| `v0.5.6` | 2026-12-26 | `T07` 收尾（167 处内联事件迁移 + `script-src-attr 'none'`）、`T10` 收尾（托盘菜单 + v0.5 截图）、Node 24 Actions 升级 |
| `v0.5.7` | 2026-12-26 | macOS 构建矩阵收敛、规则发现聚焦（`--all-md`）、官网内联事件清零、客户端 Ed25519 验签 |
| `v0.5.8` | 2026-12-26 | 真实字节级下载进度/取消/两段式手动确认更新、私有技能源 Registry 基础 |

### Phase 8: 社区生态扩张与私有 Registry（v0.6.0 规划实现）
* **目标**：零后端企业私有规则库托管、VS Code / Cursor 原生扩展与代码减债收口。
* **核心交付（`PLAN-22-20261226-2148`）**：
  1. **Wave 1（私有 Registry）**：`registry_source.rs`（`sources.json` / `skills.lock.json`、`auth_env` 脱敏、fail-closed 安全拦截）、CLI `source <add|list|status|sync|remove>` 与桌面端 `views/registry.js` 管理面板。
  2. **Wave 2（IDE 扩展与 MCP 增强）**：`integrations/vscode-extension/`（兼容 VS Code / Cursor，strict CSP 侧边栏、`DiagnosticCollection` 映射 8 条规则码与 `SOURCE_LOCK_DRIFT`、`execFile` 桥接 CLI）、`mcp.rs` 新增 `list_sources` 与 `export_project_rules`（默认 `dry_run: true`）、`scripts/build-vscode-ext.sh` 离线 `.vsix` 打包、`ci.yml`（`vscode-ext-check`）与 `release.yml`（可选 `VSCE_PAT` / `OVSX_PAT` 门控）。
  3. **Wave 3（减债、体检与分发钩子）**：拆分 `doctor.rs` 为 6 个聚焦子模块、从 `analytics.js` 抽离 `views/markdown.js`、`ohmyskills doctor` 接入 `SOURCE_LOCK_DRIFT` 检测、新增 `examples/team-registry/` 脱敏模板与 `scripts/gen-homebrew-formula.sh` 可选 Homebrew Tap 同步钩子。
* **外部条件独立跟踪项（按实证原则不纳入本机阻塞门禁）**：
  - `cursor` / `codebuddy` 会话扫描器（需外部真实会话库样本后接入）；
  - `data/editors.json` 剩余 `30/44` 未实证编辑器路径与同步实测；
  - Apple Developer 公证签名证书（`APPLE_*`）；
  - Windows / Linux 物理机桌面 GUI 验收。

### Phase 9: 长期发布迭代与功能扩展路线图（统一收口至 v0.7.x）

严格遵循 **100% 零后端纯本地** 与稳健发版节奏原则，按用户要求现阶段所有未来计划与里程碑统一收口在 **`v0.7.x`** 序列内推进（跨 `0.8.0+` 跳号须另行确认）：

| 阶段 / 版本 | SemVer 类型 | 状态 / 周期 | 核心主题与交付物 | 退出门禁 |
| :--- | :--- | :--- | :--- | :--- |
| `v0.7.0` | `MINOR` | 已收口发布（2026-12-27） | **规则修复、源差异与桌面/扩展体验闭环**：落地 `SECURITY.md`、`release.sh --check` 文档/扩展校验、CLI `commands/{audit,source}.rs` 拆分、核心单测补强、`audit --fix [--dry-run]`、`explain_no_match`、`ranking.rs` ASCII 误命中修复、`source diff/conflicts`、MCP `doctor_summary`（8 工具）、桌面端 `audit --fix` 与 `source diff/conflicts` UI、Windows Audit Action、`gen-windows-manifests.sh`、VS Code 扩展状态栏评级与 `fixRules` | `release.sh --gate`、全量单测、CSP、扩展集成与 `verify-release.sh` 全绿 |
| `v0.7.1` | `PATCH` | 已收口发布（2026-12-27） | **委托事件与导航体验修复**：修复 `window.AnalyticsEngine` 挂载，新增类浏览器顶部 `←`/`→` 导航栏、统一历史栈与跨平台快捷键 | CI 3/3 全绿，Release `52048763587` 16/16 全绿 |
| `v0.7.2` | `PATCH` | 已收口发布（2026-12-27） | **更新弹窗前置与超时信号修复**：前置检测并行化、窗口聚焦重弹、`focus_update_window` 与独立 `AbortController` | CI `52051481507` 与 Release `52051487938` 全绿 |
| `v0.7.3` | `PATCH` | 本轮发布（2026-12-27） | **减债、严格 CSP、契约冻结与便携技能包全量收口**：合并 `PLAN-24`（扩展 `LICENSE`、`qoder`/`antigravity` 单测、59 条 clippy 清零、`app.html` 零内联脚本、`registry_source` 拆分、`source` 优先级与 `upgrade --dry-run`、`skill pack/unpack`、5 目标导出 UI 验证）+ 4 大核心文件拆分（`i18n.js`、`analytics.js`、`updater.rs`、`skillsync.rs`）+ 移除 CSP `script-src 'unsafe-inline'`（真实 macOS `WKWebView` 5 视图 0 违规）+ `docs/CONTRACTS.md` / `contracts.test.mjs` + CI `clippy -D warnings` + 1,200 会话性能基准（冷 `36.13 ms` / 热 `14.13 ms`）+ `docs/MIGRATION.md` | `release.sh --gate`、`clippy -D warnings`、workspace/web/ext 全量单测、真实 `WKWebView` 探针与 `verify-release.sh` 全绿 |
| `v0.7.x 后续` | `PATCH` | 外部条件独立跟踪 | **外部就绪清单（不阻断本机发版，详见 `docs/MIGRATION.md` §6）**：正式主域名 `ohmyskills.dev` 绑定、`cursor`/`codebuddy` 真实会话样本、剩余 `30/44` 编辑器实证、Windows/Linux 物理机 GUI 验收、`APPLE_*` 公证、`HOMEBREW_TAP_*` 推送、`VSCE_PAT`/`OVSX_PAT` 市场上架（升入 `0.8.0+` 须另行确认） | 外部条件就绪后按实证逐项闭环 |

---

## 四、 CLI 子命令、工作流与扫描器矩阵

### 1. CLI 子命令（对齐 `src/crates/ohmyskills-cli/src/main.rs`）

| 分类 | 子命令 |
| :--- | :--- |
| 扫描与体检 | `scan [--full]`、`doctor [--editors]`、`audit [dir] [--json\|--format <text\|json\|sarif>] [--fail-on <sev>] [--fix] [--dry-run]`、`compile [dir] [--target id]`、`tokens <text\|file>` |
| 路由与记录 | `route "<query>" [--limit N]`、`load <skill_name> [--prompt "<prompt>"]`、`record <skill_name> "<prompt>"`、`tree [--domain <d>]`、`sponsor` |
| 冷库与导出 | `archive [--dry-run]`、`restore`、`sync [--dry-run] [--only <editors\|all>]`、`export --target <id> [--project <dir>] [--dry-run]`、`skill <init\|diff\|check\|pack\|unpack>`、`source <add\|list\|status\|diff\|conflicts\|upgrade\|sync\|remove>` |
| 服务与桌面 | `open [--landing]`、`daemon <install\|uninstall>`、`serve [--port N] [--quiet]`、`mcp [config --target <id>]`（8 个工具）、`telemetry`、`--version` / `--help` |

### 2. 已实证会话扫描器（10 个模块，`src/crates/ohmyskills-core/src/scanner/`）

`antigravity.rs`、`claude.rs`、`codex.rs`、`copilot.rs`、`deepseek.rs`、`doubao/`、`opencode.rs`、`qoder.rs`、`qwenworkcn.rs`、`workbuddy.rs`（跨平台 home 目录与路径解析统一收敛于 `paths.rs`，增量缓存版本为 `SCAN_CACHE_SCHEMA_VERSION = 4`；`cursor` 与 `codebuddy` 本机无真实会话库，按实证原则待外部机器采样后再接入）。编辑器注册与同步目标全集由 `data/editors.json` 维护（44 项，其中 14 项已完成实证验证），并通过共享脚本 `scripts/validate-editors.js` 由 `scripts/build-web.sh` 与 `scripts/release.sh` 共用校验。

### 3. CI / Release 工作流（`.github/workflows/`）

| 工作流 | 触发方式 | 核心职责 |
| :--- | :--- | :--- |
| `ci.yml` | PR / push `main` | Node 24 Actions + Node 22 运行 `release.sh --check`、`build-web.sh --all`、Node 单测（含 `csp-and-events.test.mjs`）、`cargo test --workspace`、SARIF 门禁与 `verify-release.sh` 实测 |
| `release.yml` | Tag `v*` / 手动 | 6 架构 CLI + 7 目标桌面端构建、可选 `APPLE_*` 公证钩子、Ed25519 `latest*.json` 校验、`SHA256SUMS.txt` 自检、发布 GitHub Release 及三平台 `verify-published-release`（含 Formula 语法校验与 `install.sh` 实装） |
| `stats-archive.yml` | 每日定时 / 手动 | Node 24 Actions + Node 22 归档 GitHub 统计快照至 `stats-archive` 分支 |

---

## 五、 数据安全与隐私合规原则

1. **100% 纯本地离线解析**：所有会话日志扫描、输入项清洗与统计完全在本地操作系统内存中完成，绝无任何远程日志收集或上传端点。
2. **敏感信息脱敏保护**：用户输入项在截取摘要时自动剥离系统内置的 XML/System 指令包装（如 `<USER_REQUEST>`、`<permissions>` 等），仅保留核心意图词。
3. **零侵入与只读保障**：扫描引擎对各编辑器的日志文件仅执行读操作（Read-Only BufReader），绝不修改或锁定各编辑器的历史记录。
