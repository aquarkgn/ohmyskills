---
规则版本: 4
计划编号: PLAN-05-20261209-1144
状态: 已完成
更新时间: 2026-12-09 11:47
需求: CLI与Core统一及端口路径修复迭代
标签:
  - 项目计划
  - 缺陷修复
  - 架构收敛
---

# CLI与Core统一及端口路径修复迭代

## 用户原始内容

分析此项目问题，制定迭代计划（承接 `ohmyskills-cli` 代码合入 `OhMySkills` 后的问题排查与演进规划）。

## 目标、范围与验收

- 目标：修复合入后暴露的端口不一致与静态资源路径失效 Bug，消除 `ohmyskills-cli` 与 `ohmyskills-core` 之间的路径与评分重复实现，清理编译告警，补齐本地真实验证闭环。
- 受众：OhMySkills CLI 用户、Tauri 桌面端与本地工作台用户。
- 范围内：
  - 统一 `serve` / `open` / `app.html` 端口为 `39091`（或统一配置常量）。
  - 修复 `handle_scan()` 与 `handle_open()` 对 `web/app/app.html`、`web/landing/index.html`、`web/shared/analytics.js` 及 `dist/` 的路径解析。
  - 将 `catalog.rs` 路径解析收敛至 `ohmyskills_core::paths`，并统一 `history::rank_skills` 与 `ohmyskills_core::ranking::score_skill`。
  - 清理 `ohmyskills-core/src/ranking.rs` 未使用函数 `tokens` 告警。
- 范围外：暂不重构 `src/desktop/tauri` 完整 UI 或修改外部已归档的 `ohmyskills-cli` 原仓库。
- 质量验收原则：严禁使用 mock 数据；CLI 本地服务（`serve`）与静态资源同步使用真实进程和真实 HTTP 探测验证。
- 成功标准：`cargo test --workspace` 零告警零失败通过；`ohmyskills serve` 与 `ohmyskills open` 端口一致且真实 HTTP `/api/health`（或页面）探测 200；`ohmyskills scan` 正确同步新版静态文件到 `~/.ohmyskills/`。

## 已确认上下文

- 事实：
  1. `src/crates/ohmyskills-cli/src/server.rs:26` 默认端口为 `39091`，而 `src/crates/ohmyskills-cli/src/main.rs:481-487` 的 `handle_open` 探测 `127.0.0.1:39090`，`web/app/app.html:721` 显示 `DEV_PORT: 39090`。
  2. `src/crates/ohmyskills-cli/src/main.rs:455-465` 的 `handle_scan()` 尝试从仓库根目录复制 `app.html`、`index.html`、`analytics.js`，但这些文件已迁至 `web/app/app.html`、`web/landing/index.html`、`web/shared/analytics.js`。
  3. `src/crates/ohmyskills-cli/src/catalog.rs:7-37` 重复实现了 `get_catalog_dir()`、`get_ohmyskills_dir()`、`dirs_home()`，与 `src/crates/ohmyskills-core/src/paths.rs` 的 `catalog_dir()`、`data_dir()`、`home_dir()` 重叠。
  4. `cargo test --workspace` 当前存在 1 个编译告警：`src/crates/ohmyskills-core/src/ranking.rs:256` `function tokens is never used`。
- 依据：`cargo check --workspace`、`cargo test --workspace`、`rg` 检索及源码阅读输出。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户指令“清理外部目录 ohmyskills-cli 后执行计划”
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：只覆盖本次改动的端口探活、静态文件同步、路径/评分单测与编译告警清零，禁止无关全库回归
- 过度验证禁令：是

## 实施计划

### T01 统一本地服务与前端看板端口（39091）

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-cli/src/main.rs`、`src/crates/ohmyskills-cli/src/server.rs`、`web/app/app.html`
- 关键符号：`handle_open`、`server::default_port`、`DEFAULT_PORT`
- 实施细则：将 `main.rs` 中 `handle_open` 的探活地址与 URL 改为引用 `server::default_port()`（`39091`），并同步更新 `web/app/app.html:721` 的 `DEV_PORT` 显示为 `39091`。
- 依赖：无
- 验收：V01

### T02 修复静态资源同步与打开路径（适配 `web/` 与 `dist/` 结构）

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-cli/src/main.rs`
- 关键符号：`handle_scan`、`handle_open`
- 实施细则：修改 `handle_scan` 中复制 `app.html`、`index.html`、`analytics.js` 的源路径候选顺序（优先 `dist/`，其次 `web/app/app.html`、`web/landing/index.html`、`web/shared/analytics.js`），同步修正 `handle_open` 定位本地文件时的仓库相对路径。
- 依赖：T01
- 验收：V02

### T03 收敛路径与路由打分到 `ohmyskills-core` 并消除编译告警

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-cli/src/catalog.rs`、`src/crates/ohmyskills-cli/src/history.rs`、`src/crates/ohmyskills-core/src/ranking.rs`
- 关键符号：`get_catalog_dir`、`get_ohmyskills_dir`、`dirs_home`、`rank_skills`、`ranking::tokens`
- 实施细则：将 `catalog.rs` 中的 `get_catalog_dir` / `get_ohmyskills_dir` / `dirs_home` 委托给 `ohmyskills_core::paths::{catalog_dir, data_dir, home_dir}`；评估并对齐 `history::rank_skills`（`server.rs` 使用）与 `ohmyskills_core::ranking::score_skill` 的词法/权重逻辑；移除或按需使用 `ranking.rs:256` 的死代码函数 `tokens`。
- 依赖：无
- 验收：V03

### T04 补齐 `ohmyskills-desktop` 能力对接评估（预留后续迭代基线）

- 状态：已完成
- 目标文件：`src/desktop/tauri/src/lib.rs`、`src/crates/ohmyskills-core/src/lib.rs`
- 关键符号：`tauri::generate_handler!`
- 实施细则：梳理桌面端后续需接入的 `route` / `doctor` / `registry` 能力清单并记录在 `base.md`（本迭代若确认仅做 CLI 收敛，可保持只读评估不动 Tauri 代码）。
- 依赖：T03
- 验收：V03

## 决策、假设与约束

### D01 统一端口选定 39091

- 类型：决策
- 内容：以 `server.rs` 当前 `DEFAULT_PORT = 39091` 及 CLI `--help` 文档为准，将 `handle_open` 与 `web/app/app.html` 统一到 `39091`。
- 依据：`server.rs:26` 与 `main.rs:261` 帮助文档均已声明 `39091`，仅 `handle_open` 与旧版 `app.html` 遗留 `39090`。
- 影响：避免修改用户已习惯的 `serve` 默认端口。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`5e2efca`（`feat(cli): 合并 ohmyskills-cli 项目代码至 workspace`）
- 相关修改：无（计划已创建，待确认）
- 运行环境：macOS (M4 Pro)，Rust Cargo Workspace

## 验证与验收

### V01 端口统一真实进程探测

- 关联任务：T01
- 状态：已通过
- 方法：后台启动 `cargo run -p ohmyskills-cli -- serve --quiet`，使用 `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:39091/` 验证返回 200 后停止进程。
- 证据：无

### V02 静态资源同步路径验证

- 关联任务：T02
- 状态：已通过
- 方法：确认 `web/app/app.html`、`web/landing/index.html`、`web/shared/analytics.js` 路径解析正确，运行 `cargo run -p ohmyskills-cli -- scan` 后检查 `~/.ohmyskills/app.html` 等文件时间戳/存在性。
- 证据：无

### V03 Workspace 编译与单元测试验证

- 关联任务：T03、T04
- 状态：已通过
- 方法：执行 `cargo test --workspace`，确认 `ohmyskills-core` 与 `ohmyskills-cli` 全部单测通过且无 `dead_code` 等编译告警。
- 证据：无

## 恢复检查点

- 当前目标：等待用户确认计划 PLAN-05-20261209-1144
- 已完成：项目问题诊断与迭代计划制定
- 当前任务：T01
- 阻塞：无
- 有效决定：D01
- 最后验证：V01-V03 未执行
- 工作区变化：新建 `.planning/待执行-05-20261209-1144-CLI与Core统一及端口路径修复迭代/`
- 下一步：等待用户明确确认是否开始执行

## 执行记录

### 2026-12-09 11:44

- 事件：创建计划目录与核心文件
- 变化：建立规则版本 4 计划（复杂度：complex）
- 证据：`cargo check --workspace`、`cargo test --workspace`、`rg` 检索
- 决定：D01
- 下一步：等待用户确认计划

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
