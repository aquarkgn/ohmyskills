# CLI与Core统一及端口路径修复迭代 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. `ohmyskills serve` 默认监听 `39091`，但 `ohmyskills open` 探活 `127.0.0.1:39090`，`web/app/app.html` 也标注 `DEV_PORT: 39090`，导致本地服务无法被 `open` 命中。
  2. `handle_scan()` 与 `handle_open()` 仍按旧平铺路径查找仓库根目录的 `app.html`、`index.html`、`analytics.js`，与当前 `web/`、`dist/` 目录结构不匹配。
  3. `ohmyskills-cli` 内部 `catalog.rs` 与 `history.rs` 存在与 `ohmyskills-core`（`paths.rs`、`ranking.rs`）重复的路径与评分实现，且 `ranking.rs:256` 存在死代码告警。
  4. `src/desktop/tauri/src/lib.rs` 仅接入 5 个基础 Tauri 命令，尚未对接冷库路由与同步体检能力。
- **已知影响范围**：`src/crates/ohmyskills-cli`、`src/crates/ohmyskills-core`、`web/app/app.html`、`src/desktop/tauri`。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| CLI 入口与打开逻辑 | `src/crates/ohmyskills-cli/src/main.rs` | `handle_open`（481-487 行端口 39090）、`handle_scan`（455-465 行旧路径复制） |
| CLI HTTP 服务 | `src/crates/ohmyskills-cli/src/server.rs` | `DEFAULT_PORT = 39091`（26 行） |
| CLI 路径与注册表 | `src/crates/ohmyskills-cli/src/catalog.rs` | `get_catalog_dir`、`get_ohmyskills_dir`、`dirs_home` 与 core 重复 |
| Core 统一路径 | `src/crates/ohmyskills-core/src/paths.rs` | `catalog_dir()`、`data_dir()`、`home_dir()` |
| Core 评分模块 | `src/crates/ohmyskills-core/src/ranking.rs` | `score_skill`、256 行未使用函数 `tokens` |
| 前端工作台 | `web/app/app.html` | 第 721 行 `DEV_PORT: 39090` |
| Tauri 桌面端 | `src/desktop/tauri/src/lib.rs` | 仅暴露 `parse_file`、`estimate_tokens`、`compile_router`、`diagnose_skills`、`get_sponsor_info` |

## 3. 外部资源链接

- 仓库基线提交：`5e2efca`（`feat(cli): 合并 ohmyskills-cli 项目代码至 workspace`）

## 4. 修改过程与演进记录

### [2026-12-09 11:44] 初始勘探
- **发现**：完成 `ohmyskills-cli` 合入后的全量 `cargo check --workspace` 与 `cargo test --workspace` 诊断，定位上述 4 类问题并建立迭代计划。
