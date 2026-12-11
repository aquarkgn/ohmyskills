# 关联资源与背景演进 (base.md)

本文件集中记录任务的原始问题、关联代码及配置依赖、外部技术资源以及执行过程中的演进笔记。

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. 桌面端 Dock / 应用图标（图1）仍使用早期深蓝底 `>` + 青色闪电旧图标，与界面左上角及官网新版黑底荧光绿圆环星芒 Logo 不一致。
  2. 技能库顶部筛选卡片（图2 红框）纵向占用过多空间：仅“编辑器识别”一项就展开 4 行 40+ 个平铺胶囊按钮，挤压下方技能卡片可视区域。
  3. 编辑器/AI 助手平台元数据与图标存在明显缺陷：约 20 个平台缺失专属图标（显示为灰色 `+` 圆圈占位符）、`Qoder` 重复出现、`VS Code` 与 `Copilot` 重叠、部分国产平台缺失或仅有中文名而缺少英文/双语支持。
  4. 用户无法在桌面端自主添加额外的本地技能目录（例如工作区项目内的技能目录或自建规则文件夹），目前仅硬编码扫描 `~/.ohmyskills/catalog`。
- **复现步骤或现状描述**：
  1. 当前业务表现：打开桌面端“技能库” Tab，顶部搜索卡片占满屏幕上半部分，编辑器按钮多且图标残缺；设置与扫描按钮仅支持固定目录全量扫描。
  2. 期望目标表现：Dock 与应用使用新版 Logo；搜索框与 AI 助手平台下拉选择器、来源/领域筛选紧凑排布在 2 行内；下拉列表美观实用、全平台图标齐全且支持中英文切换；提供“自定义扫描目录”入口并真实入库。
- **已知影响范围**：桌面端图标资源、`data/editors.json`、前端共享脚本与 `app.html`、Rust Core `catalog` 模块及 Tauri 命令层。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 新版 Logo 源 | `web/assets/favicon.svg` | 128x128 方形品牌图标（黑底 + 荧光绿 `#d1fe17` 圆环星芒） |
| 桌面端图标集 | `src/desktop/tauri/icons/*` | Tauri 打包使用的 PNG / `.icns` / `.ico` 图标集合 |
| 平台元数据 SSOT | `data/editors.json` | 41 个 AI 助手平台注册表（需补全双语名称与国产平台） |
| 平台图标与解析 | `web/shared/editors.js` | `EDITORS_REGISTRY`、`OFFICIAL_EDITOR_ICON_URIS`、`getEditorLogoSvg()` |
| 国际化词典 | `web/shared/i18n.js` | 中英文界面文案与平台双语名称映射 |
| 桌面端页面 | `web/app/app.html` | 技能库搜索与筛选区 HTML 结构及弹窗容器 |
| 桌面端交互逻辑 | `web/shared/analytics.js` | `renderSkillEditorFilterBar()`、筛选状态与自定义扫描目录交互 |
| Tauri JS 桥接 | `web/shared/bridge.js` | 封装对 Rust `invoke` 命令的异步调用 |
| 核心扫描与目录 | `src/crates/ohmyskills-core/src/catalog.rs` | `scan_and_rebuild_registry()` 与配置路径管理 |
| Tauri 后端入口 | `src/desktop/tauri/src/lib.rs` | 暴露 `run_full_scan` 等 `#[tauri::command]` |
| 构建脚本 | `scripts/build-web.sh` | 校验 `data/editors.json` 并输出 `dist-app/` |

## 3. 外部资源链接

- **Tauri v2 图标规范**：`https://v2.tauri.app/develop/icons/` (说明：Tauri 应用图标尺寸与 `tauri icon` 生成规范)

## 4. 修改过程与演进记录

### [2026-12-11 10:18] 初始勘探与方案推演
- **发现**：
  - `web/shared/editors.js` 第 422 行对未命中 `OFFICIAL_EDITOR_ICON_URIS` 和 `EDITORS_REGISTRY` 的平台统一返回灰色 `+` 圆圈 SVG；经脚本检查 `data/editors.json` 中 41 个平台有 20 个未覆盖。
  - `web/shared/analytics.js` 第 1353 行 `baseVendors` 包含 `vscode`，与 `data/editors.json` 的 `copilot`（`VS Code / Copilot`）存在重叠；同时 `qoder-cn` 缺失导致与 `qoder` 显示冲突。
  - `catalog.rs` 第 338 行仅读取单一 `get_catalog_dir()`，未支持额外扫描路径列表。
- **决定**：将 AI 助手平台筛选重构为带搜索、区域/探测分组、完整图标与双语名称的玻璃态下拉组件，并新增 `~/.ohmyskills/scan_dirs.json` 持久化自定义扫描目录。
