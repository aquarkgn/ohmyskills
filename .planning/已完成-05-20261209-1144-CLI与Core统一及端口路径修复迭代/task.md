# CLI与Core统一及端口路径修复迭代 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 统一服务与工作台端口 | `main.rs` (`handle_open`)、`server.rs` (`default_port`)、`web/app/app.html` | 端口统一为 `39091` | 已完成 |
| **T02** | 修复静态资源同步路径 | `main.rs` (`handle_scan`、`handle_open`) | 适配 `dist/` 与 `web/` 新目录结构 | 已完成 |
| **T03** | 收敛路径/评分并清零告警 | `catalog.rs`、`history.rs`、`ranking.rs` (`tokens`) | 复用 `ohmyskills_core::paths` 与 `ranking`，清理死代码告警 | 已完成 |
| **T04** | Tauri 能力对接评估 | `src/desktop/tauri/src/lib.rs` | 梳理桌面端后续接入 `route`/`doctor` 清单 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：严禁使用 mock 数据；启动真实 `ohmyskills serve` 进程并通过 `curl` 探活 `127.0.0.1:39091` 返回 200，真实运行 `ohmyskills scan` 验证文件同步。
2. **[编译与单测清零]**：`cargo test --workspace` 全部通过，且 `ohmyskills-core` 与 `ohmyskills-cli` 无新增/遗留 `dead_code` 告警。
3. **[代码干净与脱敏]**：无调试残留，无明文凭据。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：简单（纯本地 Rust CLI 编译与静态 HTML 同步，无容器/DB 迁移）
- **预计耗时**：秒级（本地增量 `cargo build` / `cargo test` 约 2-5 秒）
- **自动化建议**：本地直接通过 `cargo test --workspace` 与本地真实 HTTP 进程探测脚本闭环

### 2. 变更部分极简部署命令
```bash
cargo build --release -p ohmyskills-cli
```

### 3. AI 真实环境闭环验证
```bash
cargo test --workspace
cargo run -p ohmyskills-cli -- serve --quiet &
sleep 1 && curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:39091/
```
