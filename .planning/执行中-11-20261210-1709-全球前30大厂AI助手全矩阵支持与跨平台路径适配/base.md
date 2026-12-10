# 全球前30大厂AI助手全矩阵支持与跨平台路径适配 - 关联背景与资源 (base.md)

## 一、 初始问题或背景诉求

1. 项目需要支持全球前 30 的大厂 AI 助手，部分厂商拥有多款产品（如字节 Trae / TRAE SOLO / 豆包、阿里 Qoder / 通义灵码 / 千问办公、腾讯 CodeBuddy / WorkBuddy、Google Antigravity / Gemini CLI），且分为国内版与国际版，安装目录及规则文件形态各不相同。
2. 需要审查该计划与 `OhMySkills` 现有代码架构的适配性，并补齐符合 `plan-file-save-rule` 规范的计划文档。

## 二、 项目适配性审查结论

对照 `OhMySkills` 现有代码架构，扩展至全球前 30 大厂 AI 助手（含多产品、国内外版本、不同安装目录）**整体架构高度同源，但直接硬编码扩展存在 4 个不适配点，必须在 T01-T04 中先行消解**：

| 审查维度 | 现状代码锚点 | 适配性评估 | 必须修正的设计冲突 |
| :--- | :--- | :--- | :--- |
| **注册表维护方式** | `skillsync.rs:122` vs `editors.js:6` | 不适配 | Rust 仅 10 个且用连字符（`qoder-cn`），Web 有 24 个且用下划线（`codebuddy_cn`, `trae_cn`），双处硬编码必然漂移 |
| **目录自动创建行为** | `skillsync.rs` `run_sync` | 高风险 | 若 30+ 厂商全量加入 `default_targets()`，未安装客户端会被 `create_dir_all` 在 `~/` 下创建大量空目录 |
| **规则载体形态** | `skillsync.rs` 软链逻辑 | 部分适配 | 仅支持 `SKILL.md` 目录软链；Windsurf（`.windsurfrules`）、Cline（`.clinerules`）、Devin 等不支持目录软链 |
| **桌面端与前端联动** | `lib.rs:79,175`、`analytics.js:1428` | 适配 | `lib.rs` 已通过 `default_targets()` 做已安装探测，只需扩展结构体字段（`vendor` / `region` / `installed`）即可平滑升级 |

## 二、 全球前 30 大厂 AI 助手全矩阵清单

| 序号 | 厂商 | 产品线 | 区域/版本 | 形态 | 同步模式 | 参考配置/技能目录（macOS/Linux） | 优先级 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Anthropic | Claude Code / Desktop | 全球 | CLI / 桌面 | `symlink_dir` | `~/.claude/skills/`（已实测） | 已支持 |
| 2 | OpenAI | Codex CLI / ChatGPT | 全球 | CLI / 桌面 | `symlink_dir` | `~/.codex/skills/`（已实测） | 已支持 |
| 3 | Google | Antigravity / IDE / Gemini CLI | 全球 | Agent / IDE / CLI | `symlink_dir` | `~/.gemini/config/skills/`（已实测）、`~/.gemini/skills/`（待核验） | P0 |
| 4 | Microsoft / GitHub | GitHub Copilot / VS Code | 全球 | IDE / CLI | `symlink_dir` | `~/.copilot/skills/`（已实测） | 已支持 |
| 5 | Anysphere | Cursor IDE / CLI | 全球 | IDE / CLI | `symlink_dir` | `~/.cursor/skills/`（已实测） | 已支持 |
| 6 | 字节跳动 | Trae / TRAE SOLO / 豆包 | 国际 + 国内 | IDE / 桌面 | `symlink_dir` | `~/.trae/`、`~/.trae-cn/`、`~/.trae-solo/`、`~/.trae-solo-cn/`、`~/.doubao/skills/` | P0 |
| 7 | 阿里巴巴 | Qoder / 通义灵码 / 千问办公 | 国际 + 国内 | IDE / 桌面 / 插件 | `symlink_dir` | `~/.qoder/skills/`、`~/.qoder-cn/skills/`（已实测）、`~/.qwenworkcn/skills/`（已实测）、`~/.lingma/` | P0 |
| 8 | 腾讯 | CodeBuddy / WorkBuddy | 国际 + 国内 | IDE / 桌面 | `symlink_dir` | `~/.workbuddy/skills/`（已实测）、`~/.codebuddy/`、`~/.codebuddy-cn/` | P0 |
| 9 | Amazon (AWS) | Kiro / Amazon Q | 全球 | IDE / CLI | `symlink_dir` / `rule_file` | `~/.kiro/skills/`、`~/.aws/amazonq/rules/` | P0 / P1 |
| 10 | Windsurf | Windsurf IDE / Plugins | 全球 | IDE / 插件 | `rule_file` | `~/.codeium/windsurf/memories/`、`.windsurfrules` | P0 |
| 11 | DeepSeek | DeepSeek Harness | 全球/国内 | CLI / Agent | `symlink_dir` | `~/.agents/skills/`（已实测） | 已支持 |
| 12 | OpenCode | OpenCode | 全球 | CLI / TUI | `symlink_dir` | `~/.config/opencode/skills/` | P0 |
| 13 | Cline / Roo Code | Cline / Roo Code | 全球 | VS Code 插件 | `rule_file` | VS Code `globalStorage`、`.clinerules` / `.roorules` | P0 |
| 14 | JetBrains | AI Assistant / Junie | 全球 | IDE / Agent | `rule_file` | `~/.junie/`、`~/Library/Application Support/JetBrains/` | P1 |
| 15 | Zed | Zed Editor | 全球 | IDE | `rule_file` | `~/.config/zed/`、`.zed/rules/` | P1 |
| 16 | xAI | Grok CLI | 全球 | CLI | `rule_file` | `~/.grok/config.toml` | P1 |
| 17 | 月之暗面 | Kimi CLI | 国内/国际 | CLI | `symlink_dir` | `~/.kimi/skills/` | P1 |
| 18 | 百度 | 文心快码 Comate | 国内 | IDE 插件 / CLI | `rule_file` | `~/.comate/` | P1 |
| 19 | 智谱 AI | CodeGeeX / GLM Coding | 国内/国际 | IDE 插件 / CLI | `rule_file` | `~/.codegeex/` / `~/.glm/` | P1 |
| 20 | 华为 | CodeArts Snap | 国内 | IDE 插件 | `rule_file` | 华为云 IDE 扩展存储目录 | P2 |
| 21 | MiniMax | MiniMax Agent | 国内/国际 | Agent / CLI | `symlink_dir` | `~/.minimax/` | P2 |
| 22 | Sourcegraph | Amp CLI / Cody | 全球 | CLI / 插件 | `symlink_dir` / `rule_file` | `~/.amp/`、`~/.agents/skills/` | P1 / P2 |
| 23 | Augment Code | Augment | 全球 | IDE 插件 | `rule_file` | `~/.augment/`、`.augment/rules/` | P1 |
| 24 | Warp | Warp AI Terminal | 全球 | 终端 | `rule_file` | `~/.warp/` | P2 |
| 25 | Factory | Factory Droid | 全球 | Agent / CLI | `symlink_dir` | `~/.factory/skills/` | P2 |
| 26 | Cognition | Devin | 全球 | 云端 Agent | `project_export` | `.devin/playbooks/` | P2 |
| 27 | Tabnine | Tabnine | 全球 | IDE 插件 | `rule_file` | `~/.tabnine/` | P3 |
| 28 | Replit | Replit Agent | 全球 | 云端 IDE | `project_export` | `replit.md` | P3 |
| 29 | StackBlitz | Bolt.new | 全球 | Web IDE | `project_export` | `.bolt/` | P3 |
| 30 | Vercel | v0 | 全球 | Web / CLI | `project_export` | 项目级组件上下文导出 | P3 |

## 三、 关联资源或代码依赖

- `src/crates/ohmyskills-core/src/skillsync.rs`（`default_targets`, `run_sync`）
- `src/crates/ohmyskills-core/src/paths.rs`（`home_dir`, `catalog_dir`, `data_dir`）
- `src/crates/ohmyskills-core/src/scanner/mod.rs`（`run_full_scan`）
- `src/crates/ohmyskills-core/src/router.rs`
- `src/crates/ohmyskills-cli/src/main.rs`
- `src/desktop/tauri/src/lib.rs`
- `web/shared/editors.js`（`EDITORS_REGISTRY`）
- `web/shared/analytics.js`
- `scripts/build-web.sh`

## 四、 外部资源链接

- 仓库全景开发计划：[PROJECT_PLAN.md](file:///Users/mac/Project/OhMySkills/docs/PROJECT_PLAN.md)

## 五、 修改过程或演进记录

- 2026-12-10 17:10：完成现状代码审查，生成 30 大厂差异矩阵与跨平台适配设计基线。

## 六、 跨平台路径变量约定

- `~`：通过 `paths::home_dir()` 解析（Windows 使用 `USERPROFILE`，macOS/Linux 使用 `HOME`）。
- `%APPDATA%` / `%LOCALAPPDATA%`：Windows 桌面端与 VS Code / JetBrains 配置目录。
- `$XDG_CONFIG_HOME`：Linux 遵循 XDG 规范（默认 `~/.config`）。
- `~/Library/Application Support`：macOS 桌面端（Claude Desktop、JetBrains、Trae 等）应用数据目录。
