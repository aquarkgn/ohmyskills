# 版本自动检测与跳过升级提示 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. 当前 `OhMySkills` 桌面端侧栏底部仅展示「常见问题」「立即扫描」「主题切换」「GitHub 开源主页」，既不显示当前版本号，也缺少自动检查新版、升级提示弹窗与版本跳过能力。
  2. 用户参考 Cockpit Tools 的「关于 / 检查更新 / 更新记录」体验，要求本机能够自动识别新版、点击弹出升级提示，并支持跳过指定版本。
  3. 缺少「有变更才发新版」的发布门禁规则，存在空发版或版本号未同步导致桌面端误报新版风险。
- **已知影响范围**：`src/crates/ohmyskills-core/src/models.rs`、`src/crates/ohmyskills-core/src/lib.rs`、`src/desktop/tauri/src/lib.rs`、`web/shared/bridge.js`、`web/app/app.html`、`web/shared/analytics.js`、`scripts/release.sh`、`CHANGELOG.md`、`dist-app/`。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 版本真源 | `VERSION` / `Cargo.toml` | 唯一版本号 `0.2.0` 与仓库地址 `aquarkgn/ohmyskills` |
| 路径中枢 | `src/crates/ohmyskills-core/src/paths.rs` | 统一提供 `~/.ohmyskills/update_state.json` 持久化路径 |
| 数据模型 | `src/crates/ohmyskills-core/src/models.rs` | 定义 `UpdateState` 结构 |
| 桌面 IPC | `src/desktop/tauri/src/lib.rs` | 注册 Tauri 命令读写更新状态与当前版本 |
| 前端桥接 | `web/shared/bridge.js` | 封装 IPC / `localStorage` 双端兜底与 GitHub Releases 拉取 |
| 桌面视图 | `web/app/app.html` | 侧栏版本胶囊、`#updatePromptModal` 与 `#aboutUpdatesModal` |
| 交互引擎 | `web/shared/analytics.js` | 启动自动检测、手动检查、跳过版本与更新记录渲染 |
| 发布脚本 | `scripts/release.sh` | 新增 `--gate` 变更门禁与 `--bump` 版本同步 |
| 变更记录 | `CHANGELOG.md` | 维护各版本发布说明与 Semver 递增基线 |

## 3. 外部资源链接

- GitHub Releases API：`https://api.github.com/repos/aquarkgn/ohmyskills/releases/latest`
- 降级版本文件：`https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/VERSION`

## 4. 修改过程与演进记录

### [2026-12-10 16:11] 初始勘探与开发团队审查
- **发现**：确认 `ohmyskills-core` 零网络依赖特性与 `EngineBridge` 双端兜底模式，完成产品/架构/安全/QA 四维审查并输出 `T01-T04` 实施计划，停在确认闸门等待用户确认。
