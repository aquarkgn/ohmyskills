---
规则版本: 4
计划编号: PLAN-10-20261210-1611
状态: 已完成
创建时间: 2026-12-10 16:11
更新时间: 2026-12-10 16:20
需求: 参考CockpitTools更新规则实现本机自动识别新版、点击弹出升级提示与跳过版本，并建立有变更才发新版规则
标签:
  - 版本更新
  - 发布门禁
  - 桌面端UI
  - TauriIPC
---

# 版本自动检测与跳过升级提示

## 用户原始内容

1. 参考 cockpit tools 更新规则，本机自动识别新版，点击弹出升级提示，并支持跳过版本。
2. 设计计划，开发团队审查。
3. 追加需求：设计版本规则，每次发布需要检查发布新版本，有变更才发新版。

## 目标、范围与验收

- 目标：在 `OhMySkills` 桌面端引入对标 Cockpit Tools 的版本更新闭环：本机启动静默检测远程最新版本并识别是否有新版；侧栏底部展示当前版本与新版提示徽标，点击弹出升级提示弹窗（展示版本对比、更新日志、下载更新、稍后提醒与跳过此版本）；支持「关于与更新记录」弹窗进行手动检查更新、查看历史发布记录与管理已跳过版本。
- 受众：`OhMySkills.app` 桌面端用户（兼容纯浏览器调试模式）。
- 范围内：
  1. **Rust Core (`ohmyskills-core`)**：新增 `UpdateState` 数据模型及 `~/.ohmyskills/update_state.json` 读写辅助，统一持久化 `skipped_version`、`last_checked_at` 与 `auto_check_enabled`。
  2. **Tauri IPC (`ohmyskills-desktop`)**：暴露 `get_update_state`、`set_skipped_version`、`save_update_check_state` 三个命令，读取编译期 `CARGO_PKG_VERSION` 与本地状态文件。
  3. **Frontend Bridge (`web/shared/bridge.js`)**：封装 `getUpdateState`、`setSkippedVersion`、`recordUpdateCheck`、`fetchLatestRelease`、`fetchReleaseHistory`、`compareSemver`，并保留 `!isNative()` 下的 `localStorage` 兜底。
  4. **桌面端 UI 与交互 (`web/app/app.html`, `web/shared/analytics.js`)**：
     - 侧栏底部新增版本/更新胶囊按钮（常规态显示 `v0.2.0 · 检查更新`，发现未跳过新版时高亮显示 `新版本 vX.Y.Z` 脉冲提示）。
     - 新增 `#updatePromptModal` 升级提示弹窗（版本对比、更新内容、立即更新/复制 CLI 升级命令、跳过此版本、稍后提醒）。
     - 新增 `#aboutUpdatesModal` 关于与更新记录弹窗（对标 Cockpit Tools「关于」区：版本徽标、检查更新、更新记录列表、自动检测开关、已跳过版本恢复）。
  5. **版本规则与发布变更门禁 (`scripts/release.sh`, `CHANGELOG.md`)**：
     - 建立「有变更才发新版」门禁：每次发布前对比最近 `v*` Git Tag 与当前工作树/提交的有效源码变更（纳入 `src/`、`web/`、`integrations/`、`scripts/`、`Cargo.toml`、`Cargo.lock`、`install.sh`，排除 `.planning/`、`docs/`、`dist*`、`target/`、`analytics.json`、`CHANGELOG.md`）。
     - 无有效变更时阻断发版；有有效变更且 `VERSION` 未高于上次 Tag 时阻断发布，并支持 `--bump <patch|minor|major>` 同步更新 `VERSION`、`Cargo.toml`、`src/desktop/tauri/tauri.conf.json` 与 `CHANGELOG.md`。
- 范围外：不引入 Tauri 自动热替换二进制签名插件（`tauri-plugin-updater`）及服务端签名基础设施；不改动 `dist-site/` 官网落地页；不改动 CLI 核心路由/扫描逻辑。
- 质量验收原则：严禁使用伪造 mock 更新数据；版本比对采用严格 Semver；外部 Release 文案渲染必须防 XSS 转义；下载链接校验 GitHub 官方域名前缀。
- 成功标准：
  1. 启动后自动在后台检测 GitHub Releases 最新版本（受 4 小时冷却期保护，离线静默不报错）。
  2. 检测到 `remote > current` 且 `remote != skipped_version` 时，侧栏显示新版本提示徽标，点击立即弹出升级提示弹窗。
  3. 点击「跳过此版本」后持久化写入 `~/.ohmyskills/update_state.json`，关闭弹窗并隐藏提示徽标；后续自动检测不再提示该版本，直到更高版本发布。
  4. 手动点击「检查更新」绕过冷却期与跳过标记实时检查，支持查看「更新记录」及取消跳过。
  5. 执行 `bash scripts/release.sh --gate` 时能准确识别自上次发布以来的有效变更：无变更阻断发版，有变更且未升版时提示/阻断，支持 `--bump` 联动同步所有版本清单。

## 已确认上下文

- 事实：
  1. 当前版本唯一真源为根目录 `VERSION`（`0.2.0`），与 `Cargo.toml`（`workspace.package.version`）及 `src/desktop/tauri/tauri.conf.json` 通过 `scripts/release.sh --check` 保持一致。
  2. 仓库地址为 `aquarkgn/ohmyskills`（`Cargo.toml` 与 `install.sh` 均已声明）。
  3. 用户数据根目录由 `src/crates/ohmyskills-core/src/paths.rs` 统一管理（`~/.ohmyskills/`）。
  4. `ohmyskills-core` 当前零网络依赖（仅 `serde`、`serde_json`、`regex`）；`web/app/app.html` 左侧边栏底部当前仅有「常见问题」「立即扫描」「主题切换」「GitHub 开源主页」，缺少版本展示与更新入口。
- 依据：`Cargo.toml:10-14`、`src/crates/ohmyskills-core/src/paths.rs:15-55`、`src/desktop/tauri/src/lib.rs:202-218`、`web/app/app.html:921-939`、`web/shared/bridge.js:10-30`。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户在对话中明确回复 "A 开始执行"
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：仅验证 `ohmyskills-core` 单测、`ohmyskills-desktop` 编译检查、`bridge.js`/`analytics.js` 语法检查及 `dist-app/` 前端构建
- 过度验证禁令：是

## 实施计划

### T01 定义 UpdateState 模型与本地持久化辅助

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-core/src/models.rs`、`src/crates/ohmyskills-core/src/lib.rs`
- 关键符号：`UpdateState`、`load_update_state`、`save_update_state`
- 实施细则：在 `models.rs` 新增 `UpdateState` 结构体（`skipped_version: Option<String>`、`last_checked_at: Option<u64>`、`auto_check_enabled: bool` 默认 `true`），并在 `lib.rs`（或 `models.rs`）提供基于 `paths::data_file("update_state.json")` 的安全读写函数与单元测试。
- 依赖：无
- 验收：V01

### T02 新增 Tauri 更新状态 IPC 命令

- 状态：已完成
- 目标文件：`src/desktop/tauri/src/lib.rs`
- 关键符号：`UpdateStatePayload`、`get_update_state`、`set_skipped_version`、`save_update_check_state`、`run`
- 实施细则：定义 `UpdateStatePayload`（含 `current_version: env!("CARGO_PKG_VERSION")`、`repo: "aquarkgn/ohmyskills"` 及 `UpdateState` 字段），注册上述 3 个 `#[tauri::command]` 到 `tauri::generate_handler![]`。
- 依赖：T01
- 验收：V02

### T03 扩展 EngineBridge 更新检测与 Semver 能力

- 状态：已完成
- 目标文件：`web/shared/bridge.js`
- 关键符号：`EngineBridge.getUpdateState`、`EngineBridge.setSkippedVersion`、`EngineBridge.recordUpdateCheck`、`EngineBridge.fetchLatestRelease`、`EngineBridge.fetchReleaseHistory`、`EngineBridge.compareSemver`
- 实施细则：实现 Tauri IPC 调用与浏览器 `localStorage`（`ohmyskills_update_state`）双端兜底；使用 8s 超时 `AbortController` 请求 GitHub Releases API（支持 `releases/latest` 并在无 Release 时降级读取 `raw.githubusercontent.com/.../VERSION`）；实现严格 Semver 比对及 GitHub URL 白名单校验。
- 依赖：T02
- 验收：V03

### T04 打造侧栏版本入口、升级提示弹窗与更新记录视图

- 状态：已完成
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`#sidebarUpdateBtn`、`#updatePromptModal`、`#aboutUpdatesModal`、`initUpdateChecker`、`openUpdatePromptModal`、`skipDetectedVersion`、`triggerManualUpdateCheck`
- 实施细则：
  1. 在 `app.html` 侧栏底部新增版本/更新胶囊按钮（显示 `v0.2.0` 与未跳过新版红点/脉冲徽标），并新增符合 Prism Liquid Glass 风格的 `#updatePromptModal`（含更新内容 XSS 安全转义、平台下载链接、CLI 升级命令复制、「跳过此版本」「稍后提醒」）与 `#aboutUpdatesModal`（含「检查更新」「更新记录」列表、自动检测开关与取消跳过入口）。
  2. 在 `analytics.js` 中于应用就绪后延迟 1.5s 触发静默检测（4 小时冷却期 + `skipped_version` 过滤），点击胶囊按状态弹出升级提示或关于窗口。
- 依赖：T03
- 验收：V03, V04

### T05 设计并实现「有变更才发新版」发布门禁与版本同步脚本

- 状态：已完成
- 目标文件：`scripts/release.sh`、`CHANGELOG.md`
- 关键符号：`check_release_gate`、`bump_version`、`collect_effective_changes`
- 实施细则：
  1. 在 `scripts/release.sh` 新增 `--gate`（检查自最近 `v*` Tag 起的有效路径变更；无有效变更直接报错退出；有有效变更则校验 `VERSION` 已严格大于上次 Tag，或首次发布时允许当前 `VERSION`）与 `--bump <patch|minor|major>`（同步更新 `VERSION`、`Cargo.toml`、`src/desktop/tauri/tauri.conf.json` 并在 `CHANGELOG.md` 顶部插入版本模板）。
  2. 初始化根目录 `CHANGELOG.md` 记录当前基线版本 `0.2.0` 与版本递增规则（Semver）。
- 依赖：无
- 验收：V05

## 决策、假设与约束

### D01 零新 Crate 依赖的网络检测架构

- 类型：已确认决定
- 内容：版本状态持久化与当前版本号由 Rust Core + Tauri IPC 负责，远程 GitHub Releases 拉取由前端 WebView `fetch` 承担，不在 `Cargo.toml` 引入 `reqwest` / `ureq` 等重型 TLS 依赖。
- 依据：`Cargo.toml` 现有轻量设计及离线构建稳定性要求。
- 影响：约束 T01、T02、T03 的边界分工。

### D02 冷却期与跳过版本规则（对标 Cockpit Tools）

- 类型：已确认决定
- 内容：自动检测受 4 小时（14400s）冷却期保护且静默失败；若 `remote == skipped_version` 则隐藏自动提示徽标；手动点击「检查更新」强制绕过冷却期与跳过过滤；出现更高版本时自动解除旧版本的跳过拦截。
- 依据：用户需求「本机自动识别新版，点击弹出升级提示，并支持跳过版本」及截图中的「检查更新 / 更新记录」交互。
- 影响：约束 T03、T04 状态机逻辑。

### D03 有变更才发新版与版本递增规则

- 类型：已确认决定
- 内容：以最近 `v*` Tag 为基线，仅当 `src/`、`web/`、`integrations/`、`scripts/`、`Cargo.toml`、`Cargo.lock`、`install.sh` 存在变更时才允许发版；`PATCH` 用于修复/微调，`MINOR` 用于兼容新特性，`MAJOR` 用于不兼容变更。纯文档、计划文件与本地构建产物变更不触发发版。
- 依据：用户追加需求「每次发布需要检查发布新版本，有变更才发新版」。
- 影响：约束 T05 脚本门禁逻辑及后续 `scripts/release.sh --all` 流程。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`VERSION` = `0.2.0`
- 相关修改：仅创建本计划目录 `.planning/待执行-10-20261210-1611-版本自动检测与跳过升级提示/`，未改动任何业务代码
- 运行环境：macOS (M4 Pro)，Node.js + Rust + Tauri CLI 可用

## 验证与验收

### V01 Rust Core 单测验证

- 关联任务：T01
- 状态：已完成
- 方法：运行 `cargo test -p ohmyskills-core` 验证 `UpdateState` 默认值、序列化与读写单测通过。
- 证据：无

### V02 Tauri Desktop 编译校验

- 关联任务：T02
- 状态：已完成
- 方法：运行 `cargo check -p ohmyskills-desktop` 验证新增 IPC 命令与 `invoke_handler` 编译零错误。
- 证据：无

### V03 前端脚本语法与构建校验

- 关联任务：T03, T04
- 状态：已完成
- 方法：运行 `node --check web/shared/bridge.js && node --check web/shared/analytics.js && bash scripts/build-web.sh --app` 验证语法与 `dist-app/` 同步成功。
- 证据：无

### V04 桌面端交互与跳过逻辑端到端验收

- 关联任务：T04
- 状态：已完成
- 方法：在启动后的桌面端/本地预览中验证版本胶囊展示、点击弹出 `#updatePromptModal`、点击「跳过此版本」后 `~/.ohmyskills/update_state.json` 写入对应版本号且提示徽标消失、手动「检查更新」与「更新记录」弹窗正常。
- 证据：无

### V05 发布变更门禁与版本递增验证

- 关联任务：T05
- 状态：已完成
- 方法：运行 `bash scripts/release.sh --check` 与 `bash scripts/release.sh --gate` 验证变更检测、无 Tag 基线兜底与版本一致性检查逻辑。
- 证据：无
