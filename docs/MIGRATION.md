# OhMySkills 升级、回滚与维护指南

本指南覆盖 **v0.7.x** 序列内（含 `v0.7.3`）的零后端纯本地升级、备份、回滚、性能基准与外部发布就绪核对清单。

## 1. 数据目录与升级前备份

所有用户状态与派生缓存均位于本地目录（不依赖任何远端数据库）：

- 技能冷库：`~/Skills/catalog/`（用户自有技能文档，升级过程永不覆写）
- 数据与配置根目录：`~/.ohmyskills/`
  - `sources.json`（`SOURCES_SCHEMA_VERSION = 1`）：用户配置的私有源元数据（仅存环境变量名 `auth_env`，禁止明文密钥）
  - `skills.lock.json`（`LOCKFILE_SCHEMA_VERSION = 1`）：`source sync` 写入的锁定摘要
  - `history.json`：本地调用历史记录
  - `analytics.json`：派生统计报表（可由 `ohmyskills scan` 重建）
  - `scan_cache.json`（`SCAN_CACHE_SCHEMA_VERSION = 4`）：派生增量缓存（版本不匹配时自动重建）

建议在跨版本升级或批量同步私有源前执行一次轻量备份：

```bash
tar -czf ~/ohmyskills-backup-$(date +%Y%m%d).tar.gz -C ~ .ohmyskills/sources.json .ohmyskills/skills.lock.json .ohmyskills/history.json
```

## 2. 平滑升级与验证

- **CLI（`install.sh` / Release 归档）**：重新运行安装脚本或下载目标版本归档替换二进制后，执行：

```bash
ohmyskills --version
ohmyskills doctor
ohmyskills source status --json
```

- **桌面端（Tauri）**：应用内置更新弹窗（带 Ed25519 `.sig` 签名校验）支持一键下载与安装；或从 GitHub Releases 下载对应架构安装包覆盖安装。
- **VS Code / Cursor 扩展**：从 GitHub Releases 下载 `ohmyskills-vscode_<VERSION>.vsix` 并校验 `SHA256SUMS.txt` 后执行 `code --install-extension ohmyskills-vscode_<VERSION>.vsix --force`。
- **可移植单技能包**：通过 `ohmyskills skill pack <dir> --out skill.omskill.json` 与 `ohmyskills skill unpack skill.omskill.json --dir <target> --dry-run`（`SKILL_BUNDLE_SCHEMA_VERSION = 1`）完成离线迁移与 SHA-256 / 安全扫描核验。

## 3. 回滚流程

1. 从 GitHub Releases 下载上一稳定版本（如 `v0.7.2`）对应平台包并核验 `SHA256SUMS.txt`。
2. 覆盖替换 CLI 二进制或桌面端应用。
3. 如需恢复配置文件，从备份解压 `sources.json`、`skills.lock.json` 与 `history.json` 至 `~/.ohmyskills/`。
4. 执行 `ohmyskills scan --full` 重建 `analytics.json` 与 `scan_cache.json`（无需手工编辑缓存）。

## 4. 性能基准（1,200+ 会话冷/热增量扫描）

仓库内置可复现基准测试 `scanner::tests::bench_1200_sessions_cold_vs_warm_scan`（`src/crates/ohmyskills-core/src/scanner/mod.rs`，隔离 `HOME` 生成 `1,200` 份 Claude JSONL 会话文件并调用真实 `run_full_scan_with_options`）。

复现命令：

```bash
cargo test --release -p ohmyskills-core bench_1200_sessions_cold_vs_warm_scan -- --ignored --nocapture --test-threads=1
```

`v0.7.3` 本机实测基线（Apple M4 Pro, release profile）：

| 模式 | 总耗时 | `claude` 扫描耗时 | 加速比 | `scan_cache.json` 体积 | 命中统计 |
| :--- | ---: | ---: | ---: | ---: | :--- |
| 冷扫描（`full_rescan=true`） | `36.13 ms` | `26 ms` | — | `490,984 bytes` | `1,200` 会话 / `1,200` 记录 |
| 热扫描（增量缓存命中） | `14.13 ms` | `3 ms` | `2.56x` | `490,984 bytes` | `1,200` 会话 / `1,200` 记录 |

## 5. 季度兼容性维护节奏（`v0.7.x`）

- 每季度复核一次：`docs/CONTRACTS.md` 冻结契约、`tests/web/contracts.test.mjs`、依赖漏洞告警、`cargo clippy --workspace --all-targets -- -D warnings` 与 1,200+ 会话扫描基准。
- 任何不兼容本地 schema 变动必须先递增 `*_SCHEMA_VERSION` 并在 `CHANGELOG.md` 与 `docs/CONTRACTS.md` 标注至少一个弃用过渡版本。
- 跨入 `0.8.0+` 须经明确确认；日常减债、契约增强与外部渠道打通均保持在 `v0.7.x` 序列。

## 6. 外部条件就绪清单（不阻断本机发版，按实证原则独立跟踪）

| 项目 | 当前状态 | 所需外部条件 | 接入位置 / 验证方式 |
| :--- | :--- | :--- | :--- |
| 正式主域名 `ohmyskills.dev` | 待绑定 | 域名 DNS 与 Vercel 项目绑定 | `web/seo/build-seo-pages.js` `BASE_URL` 及 landing/app 链接 |
| `cursor` / `codebuddy` 会话扫描器 | 待样本（2026-12-27 实测本机 `~/.cursor` 仅含 `mcp.json`/`rules`/`skills`，`~/.codebuddy` 仅含 `diagnostics`/`logs`/`skills`，均无会话库；`sync` 软链同步已实证） | 真实本地 Cursor `workspaceStorage` 与 `~/.codebuddy` 会话库样本 | 新增 `scanner/{cursor,codebuddy}.rs` 并附实测单测 |
| 剩余 `30/44` 编辑器实证 | 待实证 | 目标编辑器真实安装与路径/同步验证记录 | `data/editors.json`（仅在实证后标记 `verified: true`） |
| Windows / Linux 物理机桌面 GUI 验收 | 待真机 | Windows / Linux 物理桌面环境 | 安装 Release 包核验托盘、导航、更新弹窗与 WebView 渲染 |
| Apple Developer 公证签名 | 待 Secret | `APPLE_CERTIFICATE`、`APPLE_CERTIFICATE_PASSWORD`、`APPLE_SIGNING_IDENTITY` 及 `APPLE_API_*` 或 `APPLE_ID` | `.github/workflows/release.yml` macOS 公证步骤 |
| Homebrew Tap 自动同步 | 待 Secret | `HOMEBREW_TAP_REPO`、`HOMEBREW_TAP_TOKEN` | `scripts/gen-homebrew-formula.sh` |
| IDE 扩展商店自动发布 | 待 Secret | `VSCE_PAT`、`OVSX_PAT` | `.github/workflows/release.yml`（默认仍产出离线 `.vsix`） |
