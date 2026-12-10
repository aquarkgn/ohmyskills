# 全球前30大厂AI助手全矩阵支持与跨平台路径适配 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 建立全局 AI 助手 SSOT 清单 | `data/editors.json`、`scripts/build-web.sh` | 创建单一真身清单，包含 vendor/product/region/kind/sync_mode/detect_markers/paths，并接入前端构建校验 | 待执行 |
| **T02** | 跨平台路径解析器与安装态探测 | `src/crates/ohmyskills-core/src/paths.rs`、`skillsync.rs`（`home_dir`, `default_targets`, `run_sync`） | 实现跨 OS 变量展开与 `detect_markers` 安装检测，未安装端跳过且不创建空目录 | 待执行 |
| **T03** | 补齐 P0 高频厂商与国内外双版 | `data/editors.json`、`skillsync.rs`、`router.rs` | 实测补齐 Trae/Trae CN、CodeBuddy/CodeBuddy CN、Qoder 国际版、Kiro、Windsurf、Gemini CLI、OpenCode、Cline/Roo Code；支持单文件规则块注入 | 待执行 |
| **T04** | CLI `--detect` 与桌面端/Web 联动 | `main.rs`、`lib.rs`（第 79/175 行）、`editors.js`、`analytics.js` | CLI 增加 `--detect`/`--all`，Tauri 与 Web 展示区域/厂商/安装状态并兼容 `aliases` 查表 | 待执行 |
| **T05** | 扩展 P1-P3 矩阵与扫描器插件化 | `data/editors.json`、`src/crates/ohmyskills-core/src/scanner/mod.rs` | 补齐其余前 30 大厂（含项目级导出模板）并抽离通用扫描器 trait 扩展 Cursor/Copilot/Trae/Windsurf/OpenCode | 待执行 |

## 二、验收标准 (Done Definition)

1. **[单一真身一致性]**：Rust Core 与 Web 前端共用 `data/editors.json` 数据源，ID 与别名映射 100% 一致，无双处硬编码漂移。
2. **[零空目录污染]**：在未安装某客户端的环境下运行 `ohmyskills sync --detect`，不会在 `~/` 创建空目录；已安装端软链/规则注入准确无误。
3. **[国内外与多产品隔离]**：同一厂商的不同产品与国内外版本（如 `qoder` vs `qoder-cn`、`trae` vs `trae-cn`、`codebuddy` vs `codebuddy-cn`）各自拥有独立 ID、独立探测路径与独立同步状态。
4. **[真实环境验证]**：严禁使用 mock 数据替代路径探测，所有单测使用真实临时目录树与真实 CLI `dry-run` 验证；无调试残留与明文凭据。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：本地 CLI 与桌面端本地构建即可闭环，无需远端服务器部署；Web 静态产物由 `scripts/build-web.sh` 本地生成。
- **预计耗时**：单次 Rust 编译与单测约 15-30 秒。
- **自动化建议**：使用 `cargo test -p ohmyskills-core` 与 `bash scripts/build-web.sh` 自动化验证。

### 2. 变更部分极简部署命令
```bash
# 本地验证即可（如需更新本地 CLI 与 Web 产物）
cargo build -p ohmyskills-cli && bash scripts/build-web.sh
```

### 3. AI 真实环境闭环验证
```bash
cargo test -p ohmyskills-core skillsync
cargo test -p ohmyskills-core paths
cargo run -p ohmyskills-cli -- sync --dry-run --detect
```
