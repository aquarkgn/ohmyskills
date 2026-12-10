# 全架构Release发布与推广页重构 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 新增全架构 Release 工作流 | `.github/workflows/release.yml` (`build-cli`, `build-desktop`, `publish-release`) | 参考 cockpit-tools v1.5.10 构建全平台全架构 CLI/Desktop 包、校验和与更新清单 | 待执行 |
| **T02** | 对齐 Tauri 配置与发布脚本 | `src/desktop/tauri/tauri.conf.json`, `scripts/release.sh` | 完善打包配置与本地归档/SHA256 输出 | 待执行 |
| **T03** | 同步 CLI 一键安装脚本 | `install.sh` (`ARCHIVE_URL`, SHA256 校验) | 适配新 CLI 发布包命名与校验逻辑 | 待执行 |
| **T04** | 移除推广页冗余功能入口 | `web/landing/index.html` (`nav`, Hero Pills, `#demos`, `footer`) | 移除图2红框标记的 `效果演示`、`规则广场`、`在线工作台` | 待执行 |
| **T05** | 重构下载矩阵与版本演进 | `web/landing/index.html`, `web/shared/i18n.js` (`#download`, `#changelog`) | 新增 macOS/Windows/Linux/CLI 全架构下载矩阵与版本演进时间线 | 待执行 |
| **T06** | 重构版本演进页与构建脚本 | `changelog/index.html`, `scripts/build-web.sh` (`build_site`) | 统一暗黑风格、同步真实版本演进并输出至 `dist-site/changelog/` | 待执行 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：推广页通过 `scripts/build-web.sh --site` 真实构建并在本地静态服务器启动，使用 `curl` 验证 `/` 与 `/changelog/` 返回 HTTP 200 且关键内容完整。
2. **[冗余功能清理]**：`dist-site/index.html` 与 `dist-site/changelog/index.html` 不再包含 `效果演示`、`规则广场`、`在线工作台` 导航与入口。
3. **[全架构制品覆盖]**：`.github/workflows/release.yml` 完整覆盖 Linux (x86_64/aarch64 CLI, AppImage, deb, rpm)、macOS (aarch64/x64/universal dmg & app.tar.gz)、Windows (x64/arm64 exe, x64 msi, x64 portable zip)、`SHA256SUMS.txt` 与 `latest*.json`。
4. **[代码干净与脱敏]**：无调试残留，无明文凭据；`cargo check --workspace` 与 `bash scripts/release.sh --check` 通过。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：一般（纯静态站点增量构建 + GitHub Actions YAML 配置，无后端/DB 迁移）
- **预计耗时**：约 1 分钟（本地静态站构建与 Cargo 检查）
- **自动化建议**：使用 `scripts/build-web.sh --site` 与 `scripts/release.sh --check` 自动校验

### 2. 变更部分极简部署命令
```bash
# 本地构建静态站点产物（无需远程部署，推送后由 Vercel / GitHub Actions 自动触发）
bash scripts/build-web.sh --site
```

### 3. AI 真实环境闭环验证
```bash
# 1. 验证 Rust workspace 与版本一致性
bash scripts/release.sh --check
cargo check --workspace

# 2. 验证脚本与 workflow 语法
bash -n install.sh
python3 -c "import yaml; yaml.safe_load(open('.github/workflows/release.yml'))"

# 3. 验证 dist-site 构建与本地真实 HTTP 访问
bash scripts/build-web.sh --site
python3 -m http.server 18080 -d dist-site &
SERVER_PID=$!
curl -sI http://127.0.0.1:18080/ | head -n 1
curl -sI http://127.0.0.1:18080/changelog/ | head -n 1
kill $SERVER_PID
```
