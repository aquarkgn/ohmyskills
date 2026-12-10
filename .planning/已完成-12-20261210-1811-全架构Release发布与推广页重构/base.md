# 全架构Release发布与推广页重构 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. 当前仓库缺少 GitHub Actions 自动化 Release 工作流，无法像 `jlcodes99/cockpit-tools` 一样产出覆盖 macOS/Linux/Windows 全架构的安装包、CLI 归档、`SHA256SUMS.txt` 与更新清单。
  2. 推广页 `web/landing/index.html` 下载区仅有简单的 Shell 命令与 GitHub Releases 跳转，缺少全平台/全架构安装包下载矩阵与版本演进展示。
  3. 推广页顶部导航、Hero、演示区与页脚仍包含图2红框标记的 `效果演示`、`规则广场`、`在线工作台` 入口（且 `dist-site/` 中并不包含 `app.html`，`/changelog/` 也未纳入 `dist-site/` 构建）。
- **已知影响范围**：CI/CD 发布流水线、CLI 安装脚本、官网推广页及版本演进页面。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| CI/CD 工作流 | `.github/workflows/release.yml` (待新增) | 全架构 CLI 与 Tauri 2 Desktop 自动编译发布 |
| 构建配置 | `Cargo.toml`, `src/desktop/tauri/tauri.conf.json` | Workspace 版本与 Tauri Bundle 产物配置 |
| 发布与安装脚本 | `scripts/release.sh`, `install.sh` | 本地版本校验、打包与终端一键安装 |
| 站点构建脚本 | `scripts/build-web.sh` | 构建 `dist-site/` 静态站产物（部署于 Vercel/CF Pages） |
| 推广页与文案 | `web/landing/index.html`, `web/shared/i18n.js` | 官网首页结构、下载矩阵、版本演进与中英文文案 |
| 版本演进页 | `changelog/index.html`, `CHANGELOG.md` | 独立版本演进页面与发版历史数据源 |
| 桌面端更新检测 | `web/shared/bridge.js`, `web/shared/analytics.js` | 从 GitHub Releases API 匹配当前平台下载直链 |

## 3. 外部资源链接

- **参考发布矩阵**：`https://github.com/jlcodes99/cockpit-tools/releases/tag/v1.5.10`（全架构 CLI + Tauri Desktop 45 项制品结构参考）

## 4. 修改过程与演进记录

### [2026-12-10 18:11] 初始勘探
- **发现**：仓库当前版本 `0.2.0`，无 `.github/workflows/`；`dist-site/` 缺失 `changelog/index.html`；`web/landing/index.html` 存在图2标记的 `效果演示`/`规则广场`/`在线工作台` 入口。
