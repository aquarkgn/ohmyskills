# 版本自动检测与跳过升级提示 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 定义 UpdateState 模型与持久化 | `src/crates/ohmyskills-core/src/models.rs`、`lib.rs`（`UpdateState`、`load_update_state`、`save_update_state`） | 新增更新状态结构体及 `~/.ohmyskills/update_state.json` 读写与单测 | 已完成 |
| **T02** | 新增 Tauri 更新状态 IPC 命令 | `src/desktop/tauri/src/lib.rs`（`get_update_state`、`set_skipped_version`、`save_update_check_state`） | 暴露当前版本与跳过状态读写命令并注册至 `invoke_handler` | 已完成 |
| **T03** | 扩展 EngineBridge 更新检测能力 | `web/shared/bridge.js`（`fetchLatestRelease`、`compareSemver`、`setSkippedVersion`） | 实现 GitHub Releases 拉取、8s 超时降级、Semver 比对与双端兜底 | 已完成 |
| **T04** | 实现侧栏入口与升级/记录弹窗 | `web/app/app.html`、`web/shared/analytics.js`（`#sidebarUpdateBtn`、`#updatePromptModal`、`#aboutUpdatesModal`） | 启动自动检测、新版徽标点击弹窗、跳过版本、手动检查与更新记录 | 已完成 |
| **T05** | 实现发布变更门禁与版本同步 | `scripts/release.sh`、`CHANGELOG.md`（`check_release_gate`、`bump_version`） | 新增 `--gate` 有变更才发版校验与 `--bump` 多清单同步 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[自动识别与点击弹窗]**：启动后自动检测新版（带 4 小时冷却期），发现未跳过新版时侧栏展示新版提示，点击即弹出 `#updatePromptModal` 显示版本对比、更新日志与下载/CLI 升级方式。
2. **[跳过版本闭环]**：点击「跳过此版本」后写入 `~/.ohmyskills/update_state.json`，提示徽标隐藏且再次自动检测不再打扰；支持在「关于与更新」中手动检查更新或取消跳过。
3. **[安全与编译通过]**：外部 Release 文案经过 XSS 转义、下载链接校验白名单域名，`cargo test -p ohmyskills-core`、`cargo check -p ohmyskills-desktop` 与 `node --check` 全部通过。
4. **[有变更才发新版门禁]**：`bash scripts/release.sh --gate` 能准确校验基线 Tag 至当前的有效代码变更与版本递增状态，无有效变更时阻断发布。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：中等（Rust Core + Tauri IPC + 桌面端前端构建）
- **预计耗时**：约 45 秒
- **自动化建议**：`cargo test -p ohmyskills-core && cargo check -p ohmyskills-desktop && node --check web/shared/bridge.js && node --check web/shared/analytics.js && bash scripts/build-web.sh --app`

### 2. 变更部分极简部署命令
```bash
bash scripts/build-web.sh --app && bash scripts/release.sh --desktop
```

### 3. AI 真实环境闭环验证
```bash
cargo test -p ohmyskills-core
cargo check -p ohmyskills-desktop
node --check web/shared/bridge.js && node --check web/shared/analytics.js
bash scripts/build-web.sh --app
```
