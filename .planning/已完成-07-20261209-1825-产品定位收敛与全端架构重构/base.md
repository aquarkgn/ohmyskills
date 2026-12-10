# 产品定位收敛与全端架构重构 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. **产品定位分裂**：对外宣传（`README.md`、`landing/index.html`）主打零后端 `.cursor/rules/` Token 审计与 Meta-Router 编译器，而主工作台（`web/app/app.html` + `analytics.js`）实际是个人多端会话调用分析与技能浏览器，两者能力未打通。
  2. **构建与桌面端断链**：`scripts/build-web.sh` 仅生成 SEO 静态页到 `dist/`，不再输出 `app.html`，导致 `tauri.conf.json` 与 `release.sh --desktop` 断链；同时 `src/desktop/tauri/src/lib.rs` 仅暴露 5 个旧版审计 IPC，与 `app.html` 完全错位。
  3. **强绑定个人环境**：`main.rs` 硬编码 `~/Project/OhMySkills`，`install.sh` 在无本地构建时写入伪造 `echo` 占位脚本，`data/` 下包含个人 `analytics.json`（21521 行）与 `registry.json`（2379 行），`skillsync.rs` 默认包含小众/个人专属目录。
  4. **重复代码与冗余界面**：`html.rs` 仍在生成 1147 行内联旧版 HTML；`integrations/dsh-plugin/src/` 残留 `catalog.rs` 与 `server.rs` 副本；`web/shared/` 中 7 个 JS 模块未被工作台引用。
- **已知影响范围**：Rust Core、Rust CLI、Tauri Desktop、Web 构建与部署脚本、前端工作台与落地页、DSH 插件集成、安装脚本与项目文档。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 核心引擎 | `src/crates/ohmyskills-core/src/lib.rs` | 当前仅含 `doctor/parser/paths/ranking/router/sponsor`，需承接下沉的 `models/catalog/history/scanner/skillsync` |
| 原生 CLI | `src/crates/ohmyskills-cli/src/main.rs` | 需移除硬编码路径与 `html.rs`，拆分 `scan` 与 `audit` 语义 |
| 同步模块 | `src/crates/ohmyskills-cli/src/skillsync.rs` | 需收敛 `default_targets()` 为主流 4 端（Cursor/Claude/Codex/Antigravity） |
| 旧版看板 | `src/crates/ohmyskills-cli/src/html.rs` | 1147 行内联旧版 HTML 生成器，计划废弃移除 |
| 桌面端入口 | `src/desktop/tauri/src/lib.rs` | 需补全 `get_workbench_data` / `run_full_scan` / `sync_skills` / `route_skills` / `audit_directory` IPC |
| 桌面端配置 | `src/desktop/tauri/tauri.conf.json` | `frontendDist` 需从 `../../../dist` 改为 `../../../dist-app` |
| 前端桥接 | `web/shared/bridge.js` | 需打通 Tauri 新 IPC 与本地 HTTP 服务双通道 |
| 主工作台 | `web/app/app.html`、`web/shared/analytics.js` | 需清除静态假数据、增加冷启动引导、新增「项目规则审计」Tab |
| 冗余前端模块 | `web/shared/{doctor,parser,router,presets,registries,samples,changelog}.js` | 当前零引用，评估归并至 Rust Core 后清理 |
| 构建脚本 | `scripts/build-web.sh`、`scripts/release.sh` | 需物理分离 `dist-site/` 与 `dist-app/` |
| 安装与部署 | `install.sh`、`docs/DEPLOY.md`、`.gitignore` | 需重写 `install.sh` 真实分发逻辑，更新部署目录说明与忽略规则 |
| 插件副本 | `integrations/dsh-plugin/src/{catalog,server}.rs` | 历史遗留副本，需清理并标记插件为可选扩展 |
| 运行时数据 | `data/{analytics,history,registry}.json` | 需从仓库清理个人数据，替换为脱敏示例 Fixture |

## 3. 外部资源链接

- 无

## 4. 修改过程与演进记录

### [2026-12-09 18:25] 初始勘探与决策收敛
- **发现**：完成全仓深度审查、`/grill-me` 6 项核心决策对齐及追加遗漏项核查，确立 11 个原子化实施任务（T01-T11）。
