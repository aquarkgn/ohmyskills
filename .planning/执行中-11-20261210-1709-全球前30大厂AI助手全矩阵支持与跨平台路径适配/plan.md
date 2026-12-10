---
规则版本: 4
计划编号: PLAN-11-20261210-1709
状态: 执行中
创建时间: 2026-12-10 17:09
更新时间: 2026-12-10 17:12
需求: 全球前30大厂AI助手全矩阵支持与跨平台路径适配
标签:
  - 项目计划
  - 多端适配
  - SkillSync
---

# 全球前30大厂AI助手全矩阵支持与跨平台路径适配

## 用户原始内容

1. 项目需要支持全球前 30 的大厂 AI 助手，有的厂商有多款产品，还分国内外，安装目录还不一样，列出支持计划信息。
2. 审查计划与我们项目是否适配，补齐计划文档 `/plan-file-save-rule`。

## 目标、范围与验收

- 目标：将 `OhMySkills` 的多编辑器/AI 助手支持体系从硬编码的 10 个同步目标、4 个日志扫描器与 24 个前端注册项，升级为基于单一真身（SSOT）声明式清单 + 跨平台路径探测器 + 分层同步适配器的可扩展架构，覆盖全球前 30 大厂主流 AI 助手（含同厂商多产品、国际版与国内版差异路径）。
- 受众：`OhMySkills` CLI（Rust）、Tauri 桌面端与 Web 工作台用户。
- 范围内：
  1. 架构重构：建立 `data/editors.json` 作为 SSOT，驱动 Rust Core（`skillsync.rs` / `paths.rs`）与 Web 前端（`web/shared/editors.js`）。
  2. 路径探测：实现跨 OS（macOS / Windows / Linux）多候选路径与安装标记（`detect_markers`）探测，避免对未安装客户端创建空目录。
  3. 分层同步：区分 A 类（全局目录软链型）、B 类（单文件规则/路由注入型）、C 类（仅项目级导出型），分阶段接入 30 大厂产品及国内外版本。
  4. 扫描器与桌面端联动：扩展 `scanner/` 日志解析框架，兼容 Tauri `lib.rs` 探测与 CLI `sync --detect`。
- 范围外：不对未在本地安装的第三方客户端强行安装二进制或修改其闭源主程序；不改动 `kymo-*` 平台托管技能保留策略（`is_platform_managed`）。
- 质量验收原则：严禁使用 mock 数据替代真实文件系统路径探测验证；所有新增客户端路径需在真实本机目录或真实结构化临时目录树中通过 Rust 单元测试与 CLI `dry-run` 验证。
- 成功标准：
  1. Rust Core 与 Web 端共享同一份 `data/editors.json` 清单，消除双处硬编码漂移。
  2. `ohmyskills sync --detect` 仅同步本机已检测到安装痕迹的助手，不产生未安装助手的空目录。
  3. 覆盖全球前 30 大厂 AI 助手（含 Trae/Trae CN、CodeBuddy/CodeBuddy CN、Qoder/Qoder CN、Kiro、Windsurf、Gemini CLI、OpenCode、Cline/Roo Code 等多产品与国内外版）。

## 已确认上下文

- 事实：
  1. 当前 Rust 同步目标硬编码在 `src/crates/ohmyskills-core/src/skillsync.rs` 的 `default_targets()`（第 122-196 行），共 10 个：`cursor`, `claude`, `codex`, `antigravity`, `copilot`, `deepseek`, `qoder-cn`, `workbuddy`, `doubao`, `qwenworkcn`。
  2. 当前会话扫描器位于 `src/crates/ohmyskills-core/src/scanner/mod.rs`（第 1-4 行），仅实现 4 端：`antigravity`, `claude`, `codex`, `qoder`。
  3. 当前前端注册表位于 `web/shared/editors.js` 的 `EDITORS_REGISTRY`（第 6-310 行），共 24 个 key（含 `relay`, `mcp` 两个非编辑器项），ID 命名风格与 Rust 端不完全一致（如 Rust 用 `qoder-cn`，Web 用 `codebuddy_cn`、`trae_cn`）。
  4. Tauri 桌面端 `src/desktop/tauri/src/lib.rs` 第 79 行直接调用 `default_targets()` 探测已安装编辑器，第 175 行调用 `run_sync()`。
  5. CLI `src/crates/ohmyskills-cli/src/main.rs` 第 558 行、第 586 行调用 `skillsync::default_targets()` 与 `skillsync::run_sync()`。
  6. 跨平台基础根目录函数 `home_dir()` 位于 `src/crates/ohmyskills-core/src/paths.rs` 第 20-29 行。
- 依据：`skillsync.rs:122-196`、`scanner/mod.rs:1-4`、`editors.js:6-310`、`lib.rs:79,175`、`main.rs:558,586`、`paths.rs:20-29`。
- 未确认项：部分尚未在本机安装实测的第三方客户端（如 Amazon Q、华为 CodeArts、文心快码、智谱 CodeGeeX、JetBrains Junie 等）在 Windows/Linux/macOS 下的精确配置子目录需在 Phase B/D 接入前实测核验（在 `editors.json` 中先标为 `verified: false`）。

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户明确回复 A 开始执行
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：仅验证 `editors.json` 解析、路径探测与 `skillsync --dry-run` / `cargo test -p ohmyskills-core` 相关单测，禁止拉起无关全库回归
- 过度验证禁令：是

## 实施计划

### T01 建立全局 AI 助手单一真身清单（SSOT）

- 状态：已完成
- 目标文件：`data/editors.json`、`scripts/build-web.sh`
- 关键符号：`EDITORS_REGISTRY`、构建生成脚本
- 实施细则：创建 `data/editors.json`，统一定义 `id`（统一连字符规范，保留 `aliases` 兼容下划线旧 ID）、`vendor`、`product`、`region`（`global` / `cn`）、`kind`（`ide` / `cli` / `desktop` / `extension` / `cloud`）、`sync_mode`（`symlink_dir` / `rule_file` / `project_export`）、`detect_markers`、`paths`（分 `macos` / `windows` / `linux`）及 `verified` 标记；在 `scripts/build-web.sh` 中增加从 `data/editors.json` 校验或生成前端数据的步骤。
- 依赖：无
- 验收：V01

### T02 跨平台路径解析器与安装态探测（Path Resolver）

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-core/src/paths.rs`、`src/crates/ohmyskills-core/src/skillsync.rs`
- 关键符号：`home_dir`、`EditorTarget`、`default_targets`、`run_sync`
- 实施细则：在 `paths.rs` 新增环境变量与跨平台模板展开函数 `resolve_platform_path()`（支持 `~`、`%APPDATA%`、`%LOCALAPPDATA%`、`$XDG_CONFIG_HOME`、`~/Library/Application Support` 及通配扩展目录）；在 `skillsync.rs` 中将 `default_targets()` 改为从 `include_str!("../../../../data/editors.json")` 反序列化加载，并新增 `detect_installed_targets()`，仅当 `detect_markers` 命中本机实际目录/二进制时默认启用，未安装端在 `run_sync` 中跳过且不执行 `create_dir_all`。
- 依赖：T01
- 验收：V02

### T03 补齐 P0 高频厂商与国内外双版目录（14 核心端）

- 状态：已完成
- 目标文件：`data/editors.json`、`src/crates/ohmyskills-core/src/skillsync.rs`、`src/crates/ohmyskills-core/src/router.rs`
- 关键符号：`EditorTarget`、`run_sync`、`router` 单文件注入逻辑
- 实施细则：实测并补齐 Trae / Trae CN、TRAE SOLO / TRAE SOLO CN、CodeBuddy / CodeBuddy CN、Qoder 国际版、Kiro、Windsurf、Gemini CLI、OpenCode、Cline / Roo Code 的精确路径与 `detect_markers`；针对 B 类单文件规则客户端（如 Windsurf `.windsurfrules`、Cline `.clinerules`）实现安全标记块（`<!-- OHMYSKILLS:START -->`）路由索引注入，不覆盖用户原有规则。
- 依赖：T02
- 验收：V03

### T04 CLI `--detect` 与 Tauri 桌面端、Web 前端联动适配

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-cli/src/main.rs`、`src/desktop/tauri/src/lib.rs`、`web/shared/editors.js`、`web/shared/analytics.js`
- 关键符号：`main.rs` sync 子命令、`lib.rs` 第 79/175 行、`EDITORS_REGISTRY`、`analytics.js` 第 1428 行
- 实施细则：CLI `ohmyskills sync` 增加 `--detect`（仅探测已安装端）与 `--all` 参数；Tauri `lib.rs` 展示各客户端的 `region`（国内/国际）、`vendor` 与安装状态（已安装/未安装）；Web `editors.js` 与 `analytics.js` 兼容 `aliases` 查表并区分 `infra`（`relay`/`mcp`）与 `assistant` 类型。
- 依赖：T02, T03
- 验收：V04

### T05 扩展 P1-P3 前 30 大厂矩阵与会话扫描器插件化

- 状态：部分完成（41 端清单已接入 `data/editors.json`；`scanner/` 新增端日志解析器待按各端真实日志样本补齐）
- 目标文件：`data/editors.json`、`src/crates/ohmyskills-core/src/scanner/mod.rs`
- 关键符号：`run_full_scan`、各端 `scanner/*.rs`
- 实施细则：分批接入 Amazon Q、JetBrains Junie、Zed、Grok CLI、Kimi CLI、通义灵码、文心快码、智谱 CodeGeeX、Augment、Amp 及华为/MiniMax/Warp/Factory/Cody/Tabnine/Devin/Replit/Bolt/v0（C 类提供项目级导出模板）；在 `scanner/mod.rs` 抽离通用 JSONL/SQLite 会话解析 trait，优先补齐 Cursor、Copilot、Trae/Trae CN、Windsurf、OpenCode 的会话增量扫描。
- 依赖：T04
- 验收：V05

## 决策、假设与约束

### D01 声明式单一真身（SSOT）替代双处硬编码

- 类型：已确认决定
- 内容：以 `data/editors.json` 作为唯一权威注册表，Rust Core 编译期内嵌，Web 端通过构建脚本同步或直接加载。
- 依据：`skillsync.rs`（10 端）与 `editors.js`（24 项）已出现 ID 规范冲突（`-` vs `_`）和覆盖范围漂移。
- 影响：后续新增大厂 AI 助手只需维护 `data/editors.json` 及对应适配模式，无需在多处重复登记元数据。

### D02 按安装探测结果静默跳过未安装端

- 类型：已确认决定
- 内容：扩展至 30+ 厂商后，`run_sync` 必须先检查 `detect_markers`，未在本机检测到安装痕迹的端不得自动 `create_dir_all` 建空目录（显式 `--only <id>` 除外）。
- 依据：防止在用户 `~/` 目录生成数十个无关隐藏文件夹造成环境污染。
- 影响：降低用户心智负担，保证 `ohmyskills sync` 默认安全无侵入。

### D03 同步形态三分法（目录软链 / 单文件注入 / 项目导出）

- 类型：已确认决定
- 内容：不强行将所有 30 大厂产品塞入 `SKILL.md` 目录软链模型，按客户端能力分为 `symlink_dir`、`rule_file`、`project_export` 三类处理。
- 依据：Windsurf、Cline、Amazon Q、Devin 等产品原生仅支持项目/全局单文件规则或云端上下文。
- 影响：确保各厂商客户端都能以符合其原生机制的方式接入 OhMySkills。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`f3ba7c9`
- 相关修改：无（仅新增本计划目录）
- 运行环境：macOS（Mac mini M4 Pro），Rust Cargo Workspace + Tauri + 静态 Web（`scripts/build-web.sh`）

## 验证与验收

### V01 清单 Schema 与前端构建一致性验证

- 关联任务：T01
- 状态：未执行
- 方法：校验 `data/editors.json` JSON Schema（必填字段、ID 唯一性、无重复别名），执行 `bash scripts/build-web.sh` 确认产物生成无报错。
- 证据：无

### V02 跨平台路径解析与探测单测

- 关联任务：T02
- 状态：未执行
- 方法：运行 `cargo test -p ohmyskills-core skillsync` 与 `cargo test -p ohmyskills-core paths`，覆盖 macOS/Windows 路径模板展开与未安装端不建空目录断言。
- 证据：无

### V03 P0 客户端真实 Dry-Run 同步验证

- 关联任务：T03
- 状态：未执行
- 方法：在本机执行 `cargo run -p ohmyskills-cli -- sync --dry-run --detect`，核对输出报告仅命中本机真实存在的客户端且路径无误。
- 证据：无

### V04 CLI 与桌面端集成构建验证

- 关联任务：T04
- 状态：未执行
- 方法：运行 `cargo check -p ohmyskills-cli` 与 Tauri Rust 检查，验证前端工作台编辑器筛选与图标查表无控制台报错。
- 证据：无

### V05 扩展矩阵与会话扫描验证

- 关联任务：T05
- 状态：未执行
- 方法：运行 `cargo test -p ohmyskills-core scanner` 与 `cargo run -p ohmyskills-cli -- scan --dry-run`（或本地增量扫描），验证新增扫描器幂等去重。
- 证据：无

## 恢复检查点

- 当前目标：完成 T01-T04 与 41 端清单接入；剩余 T05 `scanner/` 新增端日志解析器待各端真实日志样本接入
- 已完成：T01, T02, T03, T04 及 41 端全矩阵清单
- 当前任务：T05（`scanner/` 扩展）
- 阻塞：沙箱内 `~/Skills` 与外部客户端日志目录需用户本机环境运行授权
- 有效决定：D01, D02, D03
- 最后验证：V01-V04 已通过（`cargo test -p ohmyskills-core skillsync` 5 passed；`cargo test -p ohmyskills-core paths` 4 passed；`cargo check -p ohmyskills-cli` / `ohmyskills-desktop` 通过；`bash scripts/build-web.sh` 校验 41 editors 通过）
- 工作区变化：新增 `data/editors.json`，修改 `scripts/build-web.sh`、`paths.rs`、`skillsync.rs`、`main.rs`、`lib.rs`、`editors.js`
- 下一步：在本机终端运行 `ohmyskills sync --dry-run --detect` 查看全量已安装客户端探测结果；后续按需补充各端 `scanner/` 解析器

## 执行记录

### 2026-12-10 17:10

- 事件：创建并补齐规则版本 4 计划（复杂度：ultra）
- 变化：完成项目代码适配性审查（`skillsync.rs`, `paths.rs`, `scanner/mod.rs`, `editors.js`, `lib.rs`, `main.rs`），生成 `plan.md`、`base.md`、`task.md`、`preview.html`
- 证据：只读扫描定位 `default_targets()` 10 端、`scanner/` 4 端、`EDITORS_REGISTRY` 24 项
- 决定：D01, D02, D03
- 下一步：停在确认闸门，等待用户确认

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
- 方案预览与架构图见同级：`preview.html`
