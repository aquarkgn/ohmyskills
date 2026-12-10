# 产品定位收敛与全端架构重构 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 物理分离构建产物与配置 | `scripts/build-web.sh`、`src/desktop/tauri/tauri.conf.json` | 拆分 `dist-site/`（官网+SEO）与 `dist-app/`（桌面端前端），更新 `frontendDist` | 已完成 |
| **T02** | 同步发布脚本与部署文档 | `scripts/release.sh`、`docs/DEPLOY.md`、`.gitignore` | 修复 `do_desktop`/`do_web` 目标路径，更新忽略规则与 Cloudflare Pages 目录 | 已完成 |
| **T03** | 清理个人数据与提供示例 | `data/*.json`、`tests/fixtures/` | 清理仓库中个人会话与注册表数据，保留脱敏示例 Fixture | 已完成 |
| **T04** | 消除本机硬编码路径 | `src/crates/ohmyskills-cli/src/main.rs`、`install.sh` | 移除 `~/Project/OhMySkills` 依赖，重写 `install.sh` 移除占位脚本 | 已完成 |
| **T05** | 收敛同步目标与隔离插件 | `skillsync.rs`、`integrations/dsh-plugin/` | 默认同步限定为主流 4 端；删除 `dsh-plugin/src/{catalog,server}.rs` 副本 | 已完成 |
| **T06** | 下沉核心引擎模块 | `src/crates/ohmyskills-core/src/lib.rs` | 将 `models/catalog/history/scanner/skillsync` 下沉至 `ohmyskills-core` | 已完成 |
| **T07** | 废弃旧看板与拆分命令 | `main.rs`、`html.rs` | 删除 `html.rs`，拆分 `scan`（个人）与 `audit <dir>`（项目规则） | 已完成 |
| **T08** | 补全 Tauri 桌面端 IPC | `src/desktop/tauri/src/lib.rs` | 新增并注册 `get_workbench_data`、`run_full_scan`、`sync_skills`、`route_skills`、`audit_directory` | 已完成 |
| **T09** | 工作台去假数据与冷启动 | `web/shared/bridge.js`、`web/app/app.html` | 打通新 IPC，清除 DOM 静态假数据，增加首次探测与扫描引导 | 已完成 |
| **T10** | 整合项目审计 Tab 与瘦身 | `web/app/app.html`、`web/shared/` | 新增「项目规则审计 & Meta-Router」Tab，清理未引用的 7 个冗余 JS | 已完成 |
| **T11** | 统一对外叙事与文档 | `README.md`、`docs/PROJECT_*.md`、`web/landing/index.html` | 对齐产品主线、安装方式、CLI 命令与构建说明 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：严禁使用 mock 数据；所有 CLI 命令、Tauri 桌面端打包运行、Web 构建均以真实本地执行输出为验收依据。
2. **[代码干净与脱敏]**：仓库无个人 `analytics.json`/`history.json`/`registry.json` 残留，无本机绝对路径硬编码，无未使用的重复副本与废弃模块。
3. **[构建闭环]**：`dist-site/` 与 `dist-app/` 各自独立构建且均可完整运行。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：中等（本地 Rust/Tauri 编译 + 纯静态站点构建，无远端数据库或服务端部署）
- **预计耗时**：约 3~5 分钟（含 Rust release 编译与 Tauri bundle）
- **自动化建议**：`release.sh --check` 与 `cargo test --workspace` 可作为 CI 门禁

### 2. 变更部分极简部署命令
```bash
# 本地验证构建与打包即可（无需远端部署）
bash scripts/release.sh --check
bash scripts/release.sh --web
bash scripts/release.sh --cli
bash scripts/release.sh --desktop
```

### 3. AI 真实环境闭环验证
```bash
# 1. 工作区单测与版本一致性
cargo test --workspace
bash scripts/release.sh --check

# 2. 构建产物隔离检查
ls -la dist-site/index.html dist-app/app.html

# 3. CLI 语义拆分与硬编码检查
./target/release/ohmyskills scan
./target/release/ohmyskills audit tests/fixtures/rules
rg -n "Project/OhMySkills" src/ install.sh
```
