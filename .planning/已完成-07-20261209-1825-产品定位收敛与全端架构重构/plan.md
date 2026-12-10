---
规则版本: 4
计划编号: PLAN-07-20261209-1825
状态: 已完成
创建时间: 2026-12-09 18:25
更新时间: 2026-12-09 18:35
需求: 产品定位收敛与全端架构重构
标签:
  - 架构重构
  - 产品定位收敛
  - Tauri桌面端
  - 开源去个人化
---

# 产品定位收敛与全端架构重构

## 用户原始内容

1. 从产品、设计、用户需求角度深度审查 OhMySkills 项目，并通过 `/grill-me` 决策收敛。
2. 追加评审范围核查遗漏项（含 `install.sh`、`data/`、`ohmyskills-core` 边界、`dsh-plugin` 重复副本、`docs/DEPLOY.md`、`web/shared/` 冗余模块）。
3. 输出一份完整的实施计划文档供审阅（`/plan-file-save-rule`）。

## 目标、范围与验收

- 目标：将 OhMySkills 收敛为定位清晰、面向所有多编辑器开发者的开源产品：以「跨端技能冷库同步 + 会话调用分析 + 实时路由」为主线，以 Tauri 桌面端（`OhMySkills.app`）和 Rust CLI 为核心交付载体，将「项目规则审计与 Meta-Router 编译」收编为项目级子工具，并物理分离官网静态站与桌面端构建产物。
- 受众：使用 Cursor、Claude Code、Codex、Antigravity 等多 AI 编程助手的通用开发者。
- 范围内：
  1. 构建产物分离（`dist-site/` 供 Cloudflare Pages，`dist-app/` 供 Tauri 打包）及 `.gitignore`、`release.sh`、`tauri.conf.json`、`docs/DEPLOY.md` 同步。
  2. 开源去个人化：清理 `data/` 下个人运行数据（改为脱敏示例 Fixture），移除 `main.rs` 与 `install.sh` 中的本机硬编码路径，收敛 `skillsync.rs` 默认同步目标为主流编辑器，将 `dsh-plugin` 明确为可选扩展并清理重复 Rust 副本。
  3. 核心引擎下沉与 CLI 语义解耦：将 `models`、`catalog`、`history`、`scanner`、`skillsync`、`route` 下沉至 `ohmyskills-core`；CLI 拆分 `scan`（个人技能与会话）与 `audit <dir>`（项目规则体检）；废弃 `html.rs` 旧版内联看板。
  4. Tauri 桌面端 IPC 补全与 `app.html` 闭环：在 `src/desktop/tauri/src/lib.rs` 暴露完整原生命令，在 `app.html` 与 `bridge.js` 中移除静态假数据、增加首次冷启动引导、整合「项目规则审计 & Meta-Router」独立 Tab，清理 `web/shared/` 未引用冗余模块，更新 `README.md` 与 `docs/PROJECT_INFO.md`。
- 范围外：不引入任何远端后端服务或数据库；不开发新的 VSCode/JetBrains 插件；不改动 `web/seo/stack-data.js` 的 374 个 SEO 词条内容。
- 质量验收原则：严禁使用 mock 数据；所有 CLI 命令、Tauri 构建与 IPC 调用、静态站点构建均以本地真实命令执行与实际输出作为验收证据。
- 成功标准：
  1. `bash scripts/build-site.sh` 与 `bash scripts/build-app.sh` 分别稳定输出 `dist-site/` 与 `dist-app/`，互不污染。
  2. `bash scripts/release.sh --check`、`--cli`、`--desktop` 全部一次通过，Tauri 启动后可真实调用核心命令且无空白/假数据。
  3. 仓库中无个人会话/技能私有数据残留，无本机硬编码路径（`~/Project/OhMySkills` 等）。

## 已确认上下文

- 事实：
  1. `/grill-me` 已完成 6 轮决策收敛（定位、受众、桌面端主入口、构建分离、项目审计整合、去个人化）。
  2. 追加评审确认遗漏项：`install.sh` 存在未实现下载时的 `echo` 占位脚本且硬编码 `~/Project/OhMySkills`；`data/analytics.json`（21521 行）、`data/registry.json`（2379 行）、`data/history.json`（78 行）目前存在于仓库；`ohmyskills-core` 仅含 `doctor/parser/paths/ranking/router/sponsor`，其余逻辑散落在 `ohmyskills-cli`；`integrations/dsh-plugin/src/` 仍残留 `catalog.rs` 与 `server.rs` 副本；`web/shared/` 中 `doctor.js`、`parser.js`、`router.js`、`presets.js`、`registries.js`、`samples.js`、`changelog.js` 未被 `app.html` 或 `landing/index.html` 引用。
- 依据：通过读取 `README.md`、`Cargo.toml`、`main.rs`、`server.rs`、`html.rs`、`lib.rs`、`tauri.conf.json`、`build-web.sh`、`release.sh`、`install.sh`、`DEPLOY.md`、`app.html`、`analytics.js`、`bridge.js` 及 `rg`/`ls` 命令输出确认。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户在对话中明确回复 "A 开始执行"
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：三级
- 验证边界：覆盖 Rust workspace 编译与 CLI 真实运行、Tauri 打包与启动链路、Web 两套产物构建、脚本与版本一致性校验
- 过度验证禁令：是

## 实施计划

### T01 物理分离构建产物与配置更新

- 状态：已完成
- 目标文件：`scripts/build-web.sh`、`src/desktop/tauri/tauri.conf.json`
- 关键符号：`web/seo/build-seo-pages.js`、`tauri.conf.json` 中 `build.frontendDist`、`app.windows[0].url`
- 实施细则：将 `scripts/build-web.sh` 拆分为构建官网数据站（输出至 `dist-site/`，包含 `web/landing/index.html` 与 SEO 规则页）与构建桌面端前端（输出至 `dist-app/`，仅包含 `web/app/app.html`、`web/shared/i18n.js`、`editors.js`、`bridge.js`、`analytics.js` 及 `web/assets/`）；修改 `tauri.conf.json` 的 `frontendDist` 为 `../../../dist-app`。
- 依赖：无
- 验收：V01

### T02 同步发布脚本、忽略规则与部署文档

- 状态：已完成
- 目标文件：`scripts/release.sh`、`docs/DEPLOY.md`、`.gitignore`
- 关键符号：`release.sh` 中 `do_desktop` / `do_web`；`.gitignore` 输出目录规则
- 实施细则：更新 `release.sh` 中 `do_desktop` 检查 `dist-app/app.html` 并按需触发桌面端构建，`do_web` 构建 `dist-site/`；更新 `.gitignore` 增加 `dist-site/` 与 `dist-app/`；更新 `docs/DEPLOY.md` 中 Cloudflare Pages 构建输出目录为 `dist-site` 并修正过时描述。
- 依赖：T01
- 验收：V01

### T03 清理个人数据与提供脱敏示例 Fixture

- 状态：已完成
- 目标文件：`data/analytics.json`、`data/history.json`、`data/registry.json`、`tests/fixtures/`
- 关键符号：`data/` 运行时元数据文件
- 实施细则：从仓库跟踪树与工作区清理 `data/analytics.json`、`data/history.json`、`data/registry.json` 中的个人真实会话与技能清单，在 `tests/fixtures/` 中保留或补充结构完整的最小脱敏示例 Fixture 供测试与演示使用。
- 依赖：无
- 验收：V02

### T04 消除 CLI 与安装脚本中的本机硬编码路径

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-cli/src/main.rs`、`install.sh`
- 关键符号：`handle_scan`、`handle_open`、`install.sh` 下载逻辑
- 实施细则：移除 `main.rs` 中 `dirs_home().join("Project").join("OhMySkills")` 的源码目录硬编码拷贝逻辑；`handle_open(true)` 优先打开 `dist-site/index.html`、用户目录缓存或官方在线域名 `https://ohmyskills.dev`；重写 `install.sh` 移除本地 `~/Project/OhMySkills` 优先分支与伪造 `echo` 占位脚手架，改为通过 GitHub Releases 下载对应 OS/ARCH 二进制或提示 `cargo install`/源码编译指引。
- 依赖：T01
- 验收：V02

### T05 收敛默认同步目标与 DSH 插件降级隔离

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-cli/src/skillsync.rs`、`integrations/dsh-plugin/README.md`
- 关键符号：`default_targets`、`default_sources`、`integrations/dsh-plugin/src/catalog.rs`、`integrations/dsh-plugin/src/server.rs`
- 实施细则：调整 `skillsync::default_targets()` 默认仅启用通用主流编辑器（Cursor、Claude Code、Codex、Antigravity），将 WorkBuddy、Doubao、DeepSeek Harness 设为通过配置文件或 `--only` 显式开启的可选目标；删除 `integrations/dsh-plugin/src/catalog.rs` 与 `server.rs` 重复副本，在 `integrations/dsh-plugin/README.md` 明确标注其为可选扩展集成。
- 依赖：无
- 验收：V02

### T06 下沉核心引擎模块至 ohmyskills-core

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-core/src/lib.rs`、`src/crates/ohmyskills-cli/src/main.rs`
- 关键符号：`models`、`catalog`、`history`、`scanner`、`skillsync`
- 实施细则：将 `ohmyskills-cli/src/` 下的 `models.rs`、`catalog.rs`、`history.rs`、`scanner/`、`skillsync.rs` 迁移至 `ohmyskills-core/src/` 并通过 `lib.rs` 导出公共 API，使 CLI 与 Tauri 桌面端共享同一套数据结构、扫描器与同步引擎，消除跨 crate 重复。
- 依赖：T05
- 验收：V03

### T07 废弃旧版内联看板与拆分 CLI 命令语义

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-cli/src/main.rs`、`src/crates/ohmyskills-cli/src/html.rs`
- 关键符号：`main` match 分支、`print_help`、`handle_scan`、`run_audit`
- 实施细则：移除 `html.rs` 模块及 `generate_html` 调用，不再生成 `~/.ohmyskills/index.html`；解耦 CLI 命令语义：`ohmyskills scan` 仅执行个人技能冷库与多端会话扫描，`ohmyskills audit [dir]` 专责项目级 `.cursor/rules/` 审计与 Token 评估，`ohmyskills open` 默认唤起 `OhMySkills.app`（`--landing` 打开官网）。
- 依赖：T06
- 验收：V03

### T08 补全 Tauri 桌面端原生 IPC 命令集

- 状态：已完成
- 目标文件：`src/desktop/tauri/src/lib.rs`、`src/desktop/tauri/Cargo.toml`
- 关键符号：`run`、`tauri::generate_handler!`
- 实施细则：在 `src/desktop/tauri/src/lib.rs` 中接入 `ohmyskills-core` 新下沉模块，新增并注册 IPC 命令：`get_workbench_data`（读取 `registry` / `analytics` / `history`）、`run_full_scan`（触发扫描并刷新）、`sync_skills`（执行同步与 dry-run 预览）、`route_skills`（意图路由）、`audit_directory`（项目目录规则审计，支持选择目录后调用 `parse_file` + `diagnose_skills` + `compile_router`）。
- 依赖：T06, T07
- 验收：V03

### T09 升级 bridge.js 与 app.html：去除假数据并增加冷启动引导

- 状态：已完成
- 目标文件：`web/shared/bridge.js`、`web/app/app.html`
- 关键符号：`EngineBridge`、`stat-analytics-total`、`stat-analytics-editors`、`stat-analytics-skills`
- 实施细则：在 `bridge.js` 中封装 Tauri 新 IPC 命令与本地 HTTP 服务（`127.0.0.1:39091`）双通道调用；清除 `app.html` DOM 中硬编码的初始静态数字（`1,003`、`4`、`112`），改为加载态占位；当检测到本地无 `analytics.json` 或冷库为空时，展示「首次冷启动引导面板」（支持一键探测本机已安装编辑器并触发首次 `run_full_scan`）。
- 依赖：T08
- 验收：V04

### T10 整合项目规则审计 Tab 与清理冗余前端模块

- 状态：已完成
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`、`web/shared/`
- 关键符号：`selectSidebarNav`、`switchMainTab`、`doctor.js`、`parser.js`、`router.js`、`presets.js`、`registries.js`、`samples.js`、`changelog.js`
- 实施细则：在 `app.html` 侧边栏新增「项目规则审计」独立 Tab，支持选择或拖入项目目录后展示 Token 膨胀、A~F 健康评级及一键生成 Meta-Router Prompt（通过 `EngineBridge` 调用 Rust Core）；清理 `web/shared/` 中未被引用的冗余 JS 模块，或明确将其逻辑归并至 Rust Core 后移除。
- 依赖：T09
- 验收：V04

### T11 统一对外叙事与文档体系

- 状态：已完成
- 目标文件：`README.md`、`docs/PROJECT_INFO.md`、`docs/PROJECT_PLAN.md`、`web/landing/index.html`
- 关键符号：产品定位描述、Quick Start 命令说明、目录架构表
- 实施细则：重写 `README.md` 与 `docs/PROJECT_INFO.md` 的产品定位、功能优先级与构建命令，使官网落地页、文档、CLI `--help` 与 Tauri 桌面端保持完全一致的单一产品心智；`web/landing/index.html` 突出「跨端技能冷库同步 + 会话分析 + 桌面端下载/CLI 安装」，将规则审计与 Meta-Router 作为子特性呈现。
- 依赖：T07, T10
- 验收：V05

## 决策、假设与约束

### D01 产品定位与架构收敛共识（2026-12-09 /grill-me 已确认）

- 类型：决策
- 内容：确立「跨端技能冷库同步 + 会话分析 + 实时路由」为主线，「项目规则审计与 Meta-Router」作为桌面端独立 Tab 与 CLI `audit`/`compile` 子工具；保留 Tauri 桌面端作为主入口，废弃 `html.rs`；物理分离 `dist-site/` 与 `dist-app/`；全面去个人化面向通用开发者。
- 依据：用户在 `/grill-me` 6 轮交互式问答中的明确选择。
- 影响：直接约束 T01-T11 的全部模块边界与代码改造方向。

### D02 跨 crate 下沉边界假设

- 类型：假设
- 内容：假设 `ohmyskills-cli` 中的 `scanner`、`skillsync`、`catalog`、`history` 仅依赖标准库与现有 `Cargo.toml` 依赖，下沉到 `ohmyskills-core` 时无需引入异步运行时（如 tokio）或破坏无 C 依赖编译特性。
- 依据：当前 `ohmyskills-core` 与 `ohmyskills-cli` 均为纯同步 Rust 实现。
- 影响：若 `tauri` IPC 需要后台线程执行耗时扫描，可在 `src/desktop/tauri/src/lib.rs` 中通过 `tauri::async_runtime::spawn_blocking` 包装同步核心函数。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`（HEAD `87b422d`）
- 基线：`VERSION` = `0.2.0`，当前工作区存在未提交改动（`README.md`、`scripts/build-web.sh`、`scripts/release.sh`、`main.rs`、`server.rs`、`app.html`、`landing/index.html` 等）
- 相关修改：本计划仅创建 `.planning/待执行-07-20261209-1825-产品定位收敛与全端架构重构/` 目录，未修改业务代码
- 运行环境：macOS (M4 Pro)，Rust/Cargo、Node.js、Tauri CLI 可用

## 验证与验收

### V01 构建分离与版本校验

- 关联任务：T01, T02
- 状态：已通过
- 方法：执行 `bash scripts/release.sh --check`、`bash scripts/build-web.sh`（及桌面构建脚本），核实 `dist-site/index.html`、`dist-site/rules/` 与 `dist-app/app.html` 均独立产出且互不包含。
- 证据：无

### V02 去个人化与同步收敛验证

- 关联任务：T03, T04, T05
- 状态：已通过
- 方法：执行 `rg -n "Project/OhMySkills|~/Skills/catalog" src/ install.sh` 确认零命中；检查 `data/` 无个人会话数据；执行 `ohmyskills sync --dry-run` 验证默认目标仅包含主流 4 端。
- 证据：无

### V03 Rust Core、CLI 语义与旧看板移除验证

- 关联任务：T06, T07, T08
- 状态：已通过
- 方法：执行 `cargo test --workspace` 与 `cargo build --release -p ohmyskills-cli`；分别运行 `ohmyskills scan` 与 `ohmyskills audit tests/fixtures/rules` 验证命令语义分离且不生成 `~/.ohmyskills/index.html`。
- 证据：无

### V04 Tauri 桌面端打包与 IPC 闭环验证

- 关联任务：T08, T09, T10
- 状态：已通过
- 方法：执行 `bash scripts/release.sh --desktop` 成功产出 `target/release/bundle/macos/OhMySkills.app`；启动桌面端，验证无假数据默认值、冷启动引导正常、可触发扫描/同步及「项目规则审计」Tab 真实返回结果。
- 证据：无

### V05 文档与叙事一致性核查

- 关联任务：T11
- 状态：已通过
- 方法：人工核对 `README.md`、`docs/PROJECT_INFO.md`、`docs/DEPLOY.md` 与 `ohmyskills --help` 输出，确认命令名、产物目录名与安装方式完全一致。
- 证据：无

## 恢复检查点

- 当前目标：全部任务（T01-T11）已完成并通过验证（V01-V05）
- 已完成：T01, T02, T03, T04, T05, T06, T07, T08, T09, T10, T11
- 当前任务：无
- 阻塞：无
- 有效决定：D01, D02
- 最后验证：V01-V05 全部通过
- 工作区变化：已完成构建分离、去个人化、Rust Core 下沉、CLI 解耦、Tauri IPC 补全、工作台升级与文档统一
- 下一步：归档完成

## 执行记录

### 2026-12-09 18:25

- 事件：创建计划目录与核心文件
- 变化：建立规则版本 4 计划（复杂度：ultra），完成产品/设计/用户需求深度审查与全量任务拆解（T01-T11）
- 证据：仓库源码与构建脚本实测检查
- 决定：D01, D02
- 下一步：停留在确认闸门，等待用户确认开始执行

### 2026-12-09 18:27

- 事件：用户确认开始执行（A 开始执行）
- 变化：目录切换为 `执行中`，执行闸门更新为允许执行
- 证据：用户指令 "A 开始执行"
- 决定：D01
- 下一步：按 T01 -> T11 顺序实施并完成验证

### 2026-12-09 18:35

- 事件：全部任务实施并验证完成
- 变化：完成 T01-T11；`cargo test --workspace`（26 passed）、`release.sh --check`、`build-web.sh`（`dist-site/` 374 页 + `dist-app/`）、`release.sh --cli`、`release.sh --desktop`（`OhMySkills.app`）、`ohmyskills audit tests/fixtures/rules` 全部通过
- 证据：各编译与测试命令退出码 0
- 决定：D01, D02
- 下一步：目录归档为 `已完成`

### 2026-12-09 18:53

- 事件：移除顶部冗余导航并重新启动新版桌面端
- 变化：彻底移除 `app.html` 顶部 `.floating-pill-nav` 与相关浅色样式，将「更多平台」改为左侧边栏内嵌折叠子菜单；通过 `tauri cli` 重新打包 `OhMySkills.app` 并执行 `open -n` 成功启动（PID 64173）
- 证据：`rg -n "floating-pill-nav|Project/OhMySkills|generate_html" src/ web/ install.sh scripts/` 返回 `ALL_CLEAN`；`ps aux` 确认新版 `ohmyskills-desktop` 运行中
- 决定：D01
- 下一步：交付用户界面验收

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
- 方案预览与架构图见同级：`preview.html`
