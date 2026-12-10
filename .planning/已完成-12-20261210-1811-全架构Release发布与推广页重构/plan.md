---
规则版本: 4
计划编号: PLAN-12-20261210-1811
状态: 已完成
创建时间: 2026-12-10 18:11
更新时间: 2026-12-10 18:18
需求: 全架构Release发布与推广页重构
标签:
  - 项目计划
  - Release
  - 推广页
---

# 全架构Release发布与推广页重构

## 用户原始内容

1. 参考 `jlcodes99/cockpit-tools` v1.5.10 的 GitHub Release 发布包矩阵（CLI linux aarch64/x86_64；Desktop macOS aarch64/x64/universal dmg & app.tar.gz；Linux aarch64/x86_64 AppImage/deb/rpm；Windows arm64/x64 setup.exe, x64 msi, x64-portable.zip；`.sig`、updater `latest*.json`、`SHA256SUMS.txt`），设计 OhMySkills 项目的全架构 release 发布包。
2. 同步更新推广页面的下载区与版本演进等信息。
3. 移除图2红框中标记的功能信息（顶部导航及页面中的 `效果演示`、`规则广场`、`在线工作台`）。

## 目标、范围与验收

- 目标：建立 OhMySkills 全架构自动化 Release 发布链路（CLI + Tauri 2 Desktop），并完成推广页的下载矩阵、版本演进与导航精简重构。
- 受众：OhMySkills 桌面端与 CLI 用户（macOS / Windows / Linux 全架构）。
- 范围内：
  - `.github/workflows/release.yml` 新增跨平台全架构构建与 Release 发布工作流。
  - `src/desktop/tauri/tauri.conf.json`、`scripts/release.sh`、`install.sh` 适配全架构制品命名与校验。
  - `web/landing/index.html`、`web/shared/i18n.js` 移除图2标记的 `效果演示`/`规则广场`/`在线工作台`，重构全架构下载矩阵与版本演进模块。
  - `changelog/index.html` 与 `scripts/build-web.sh` 对齐暗黑风格与真实版本演进，并确保 `dist-site/changelog/` 产物可达。
- 范围外：不修改 `web/app/app.html` 桌面端内部工作台功能，不修改 `src/crates/ohmyskills-core` 业务扫描逻辑，不执行 `git push` 或实际打 tag（除非用户后续明确授权）。
- 质量验收原则：严禁使用 mock 数据；推广页构建产物 `dist-site/` 须在本地静态服务器真实启动并通过 `curl` 与结构检查验证；CI workflow 须通过 YAML 语法与本地打包脚本实测验证。
- 成功标准：
  - `bash scripts/build-web.sh --site` 成功生成 `dist-site/index.html` 与 `dist-site/changelog/index.html`，页面无 `效果演示`/`规则广场`/`在线工作台` 残留，包含全架构下载矩阵与版本演进。
  - `bash scripts/release.sh --check` 与 `cargo check --workspace` 通过。
  - `.github/workflows/release.yml` 覆盖 `cockpit-tools` 对齐的全架构制品矩阵、`SHA256SUMS.txt` 与更新清单生成逻辑。

## 已确认上下文

- 事实：
  - 项目当前版本为 `0.2.0`（`VERSION`、`Cargo.toml`、`src/desktop/tauri/tauri.conf.json` 一致）。
  - 项目为 Rust workspace（`ohmyskills-core`、`ohmyskills-cli`、`ohmyskills-desktop` Tauri 2），目前仓库无 `.github/workflows/` 目录。
  - `web/shared/bridge.js` 与 `web/shared/analytics.js` 通过 `https://api.github.com/repos/aquarkgn/ohmyskills/releases/latest` 获取最新版本，并按 `.dmg`/`darwin*.tar.gz`、`.msi`/`.exe`、`.appimage`/`.deb`/`.tar.gz` 匹配下载直链。
  - `web/landing/index.html` 当前包含图2红框标记的 `nav.demos` (`#demos`)、`nav.directory` (`/directory.html`)、`nav.workbench` (`/app.html`) 及对应 Hero 按钮、演示区与页脚链接。
  - `scripts/build-web.sh` 当前未将 `changelog/index.html` 复制到 `dist-site/changelog/`，且 `changelog/index.html` 仍使用旧版 Indigo 样式与外部 Tailwind CDN。
- 依据：`Cargo.toml:1-26`、`src/desktop/tauri/tauri.conf.json:1-39`、`scripts/release.sh:1-196`、`scripts/build-web.sh:33-46`、`web/landing/index.html:221-308`、`web/shared/bridge.js:346-431`、`web/shared/analytics.js:2924-2937`。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户明确回复“A 开始执行”
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：只覆盖本次改动的工作流配置、构建/安装脚本、推广页与版本演进页静态产物，禁止无关全库回归
- 过度验证禁令：是

## 实施计划

### T01 新增全架构 GitHub Actions Release 工作流

- 状态：已完成
- 目标文件：`.github/workflows/release.yml`
- 关键符号：`on.push.tags`、`jobs.build-cli`、`jobs.build-desktop`、`jobs.publish-release`
- 实施细则：
  - 触发条件：`push.tags: ['v*']` 与 `workflow_dispatch`（支持手动指定 tag/草稿发布）。
  - `build-cli` 矩阵：构建 `x86_64-unknown-linux-gnu`、`aarch64-unknown-linux-gnu`、`x86_64-apple-darwin`、`aarch64-apple-darwin`、`x86_64-pc-windows-msvc`、`aarch64-pc-windows-msvc`，打包为 `ohmyskills-cli_<ver>_<os>_<arch>.tar.gz`/`.zip`，并额外保留 `ohmyskills-<target>.tar.gz` 兼容包以防旧版 `install.sh` 失效。
  - `build-desktop` 矩阵：
    - `macos-latest`：构建 `aarch64-apple-darwin`、`x86_64-apple-darwin`、`universal-apple-darwin` 的 `.dmg` 与 `.app.tar.gz`（配置 `TAURI_SIGNING_PRIVATE_KEY` 时自动生成 `.sig`）。
    - `ubuntu-22.04` (amd64) 与 `ubuntu-24.04-arm` (aarch64)：构建 `.AppImage`、`.deb`、`.rpm`（含可选 `.sig`）。
    - `windows-latest` (`x64` 与 `arm64` target)：构建 `x64-setup.exe`、`arm64-setup.exe`、`x64_en-US.msi`，并从 release 二进制打包 `OhMySkills_<ver>_x64-portable.zip`。
  - `publish-release`：下载全部制品，生成 `SHA256SUMS.txt`、标准更新清单 `latest.json` 及各平台分片 `latest-<os>-<arch>-<bundle>.json`，通过 `softprops/action-gh-release@v2` 上传发布。
- 依赖：无
- 验收：V01

### T02 对齐 Tauri 打包配置与本地发布脚本

- 状态：已完成
- 目标文件：`src/desktop/tauri/tauri.conf.json`、`scripts/release.sh`
- 关键符号：`bundle.targets`、`bundle.createUpdaterArtifacts`、`do_cli`、`do_desktop`
- 实施细则：
  - 在 `src/desktop/tauri/tauri.conf.json` 保持 `bundle.targets: "all"`，按需配置打包参数（兼容无签名密钥时的本地 `--no-sign` 构建）。
  - 增强 `scripts/release.sh`：`do_cli` 与 `do_desktop` 支持标准归档输出到 `dist/`（含 `SHA256SUMS.txt` 生成辅助函数），确保本地构建与 CI 产物命名规则一致。
- 依赖：T01
- 验收：V01

### T03 同步 CLI 一键安装脚本与校验逻辑

- 状态：已完成
- 目标文件：`install.sh`
- 关键符号：`TARGET`、`ARCHIVE_URL`、SHA256 校验函数
- 实施细则：
  - 更新 `install.sh` 支持通过 GitHub Releases latest API / 重定向解析最新版本号并下载 `ohmyskills-cli_<ver>_<os>_<arch>.tar.gz`（回退兼容 `ohmyskills-${TARGET}.tar.gz`）。
  - 下载 `SHA256SUMS.txt`（存在时）进行 `shasum -a 256` / `sha256sum` 校验后安装到 `${INSTALL_DIR}/ohmyskills`。
- 依赖：T01
- 验收：V01

### T04 移除推广页图2标记的功能入口与演示区块

- 状态：已完成
- 目标文件：`web/landing/index.html`
- 关键符号：`header nav`、Hero Quick Action Pills、`section#demos`、`switchDemoTab`、`footer`
- 实施细则：
  - 顶部导航移除 `效果演示` (`#demos`)、`规则广场` (`/directory.html`)、`在线工作台` (`/app.html`)，保留 `核心特性` (`#features`)、`下载安装` (`#download`)、`版本演进` (`#changelog`)。
  - Hero 区域移除底部 3 个快捷按钮（`在线打开治理工作台`、`浏览规则广场`、`效果演示`），删除整块 `<section id="demos">...</section>` 及其内联脚本 `switchDemoTab`。
  - 页脚（`footer`）移除对 `#demos`、`/app.html`、`/directory.html` 的入口链接，保留核心特性、下载安装、版本演进、FAQ、GitHub Releases/Issues。
- 依赖：无
- 验收：V02

### T05 重构推广页全架构下载矩阵与版本演进模块

- 状态：已完成
- 目标文件：`web/landing/index.html`、`web/shared/i18n.js`
- 关键符号：`section#download`、`section#changelog`、`renderReleaseDownloads()`、`I18n` (`download.*`, `changelog.*`, `nav.*`, `footer.*`)
- 实施细则：
  - 将 `#download` 重构为交互式全平台/全架构下载矩阵（支持 `macOS` / `Windows` / `Linux` / `CLI` 切换）：
    - macOS：`Universal (.dmg)`、`Apple Silicon arm64 (.dmg)`、`Intel x64 (.dmg)`、`App Archive (.app.tar.gz)`
    - Windows：`x64 Installer (.exe)`、`ARM64 Installer (.exe)`、`x64 MSI (.msi)`、`x64 Portable (.zip)`
    - Linux：`amd64 / aarch64 AppImage`、`amd64 / arm64 .deb`、`x86_64 / aarch64 .rpm`、`CLI (x86_64 / aarch64 .tar.gz)`
    - 展示 `SHA256SUMS.txt` 校验入口与 `GitHub Releases` 链接；前端请求 `api.github.com/repos/aquarkgn/ohmyskills/releases/latest` 动态填入版本号与直链（失败或未发布时优雅降级到 `releases/latest`）。
  - 在推广页新增 `#changelog` 版本演进时间线区块，动态拉取 GitHub Releases 历史并附完整 `/changelog/` 入口。
  - 同步更新 `web/shared/i18n.js` 中英文文案，移除已删除模块的冗余词条，补齐下载矩阵与版本演进词条。
- 依赖：T04
- 验收：V02

### T06 重构独立版本演进页并纳入站点构建产物

- 状态：已完成
- 目标文件：`changelog/index.html`、`scripts/build-web.sh`
- 关键符号：`changelog/index.html`、`build_site()`
- 实施细则：
  - 重构 `changelog/index.html`：统一采用与推广页一致的暗黑视觉规范与本地资源，移除旧版 `Open Workbench` 按钮，将内容更新为 OhMySkills 产品真实版本演进记录（同步 `CHANGELOG.md` 与 GitHub Releases 动态列表）。
  - 在 `scripts/build-web.sh` 的 `build_site()` 中将 `changelog/index.html` 复制到 `dist-site/changelog/index.html`，保证线上 `/changelog/` 路由正常访问。
- 依赖：T05
- 验收：V02

## 决策、假设与约束

### D01 制品命名与兼容策略

- 类型：已确认决定
- 内容：Desktop 制品采用 `OhMySkills_<ver>_<arch>.<ext>`（与 `cockpit-tools` 对齐），CLI 采用 `ohmyskills-cli_<ver>_<os>_<arch>.tar.gz`/`.zip` 并保留 `ohmyskills-<target>.tar.gz` 兼容。
- 依据：`web/shared/analytics.js:2924-2937` 的平台匹配正则与 `install.sh:32` 的历史下载路径。
- 影响：新旧用户与桌面端内嵌更新检测均可无缝匹配对应安装包。

### D02 Tauri Updater 签名密钥降级策略

- 类型：假设
- 内容：若仓库尚未配置 `TAURI_SIGNING_PRIVATE_KEY` Secret，CI 仍产出完整全架构安装包与 `SHA256SUMS.txt` / `latest.json`（无 `.sig` 或跳过签名步骤），避免因缺少密钥导致 Release 流水线整体失败。
- 依据：当前仓库无 `.github/workflows/`，无法预先读取远程仓库 Secrets。
- 影响：配置密钥后即可自动产出 `.sig` 签名文件。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`43d0a78`
- 相关修改：无（仅 `.planning/` 新增本计划目录）
- 运行环境：macOS (`arm64`)，Rust / Cargo / Node.js 可用

## 验证与验收

### V01 Release 构建配置与脚本验证

- 关联任务：T01, T02, T03
- 状态：已通过
- 方法：
  1. 校验 `.github/workflows/release.yml` YAML 语法。
  2. 执行 `bash scripts/release.sh --check` 与 `bash -n install.sh`。
  3. 执行 `cargo check --workspace`。
- 证据：`YAML OK`、`all manifests match 0.2.0`、`cargo check --workspace` 1.35s 编译检查通过。

### V02 推广页与版本演进构建及本地真实访问验证

- 关联任务：T04, T05, T06
- 状态：已通过
- 方法：
  1. 执行 `bash scripts/build-web.sh --site` 构建 `dist-site/`。
  2. 检查 `dist-site/index.html` 与 `dist-site/changelog/index.html` 不包含 `效果演示`、`规则广场`、`在线工作台`、`/directory.html`、`/app.html`。
  3. 启动本地静态 HTTP 服务验证 `/` 与 `/changelog/` 返回状态码与关键 DOM 节点。
- 证据：`dist-site/` 构建完成，`CLEAN_OK`；`/` 返回 HTTP 200（含 `download-matrix-grid`、`landing-changelog-list`、`SHA256SUMS.txt`），`/changelog/` 返回 HTTP 200。

## 恢复检查点

- 当前目标：PLAN-12-20261210-1811 全部任务与验收已完成
- 已完成：T01, T02, T03, T04, T05, T06, V01, V02
- 当前任务：无
- 阻塞：无
- 有效决定：D01, D02
- 最后验证：V01, V02 均已通过
- 工作区变化：新增 `.github/workflows/release.yml`；更新 `scripts/release.sh`、`install.sh`、`web/landing/index.html`、`web/shared/i18n.js`、`changelog/index.html`、`scripts/build-web.sh`
- 下一步：按需提交推送代码并打 `v*` tag 触发 GitHub Actions Release

## 执行记录

### 2026-12-10 18:18

- 事件：完成全部实施与真实环境验证
- 变化：完成 T01-T06 全部代码改动并通过 V01/V02 闭环验证
- 证据：`bash scripts/release.sh --check`、`cargo check --workspace`、`bash scripts/build-web.sh --site`、`CLEAN_OK` 及本地 HTTP 200 实测通过
- 决定：D01, D02
- 下一步：交付结果，等待用户后续发布操作

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
