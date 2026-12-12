# 桌面端扫描Tab与官方图标及对话布局优化 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. 扫描记录页将扫描历史与规则配置混排在同一长页面，且默认只启用 1/18 个目录；扫描历史卡片缺少标题，包体变更内容未直观展示。
  2. AI 助手全景大盘大部分图标非官方原版图标，辨识度不足。
  3. 会话详情页「问」与「答」视觉背景混同，单轮占行过多、展开按钮笨重，信息密度低。
  4. 对话历史页「会话记录 / 提示词流」两个 Tab 本质都是时间维度的列表展示，缺少按轮次、技能密度、内容长度等多维度的排序查询能力。
- **已知影响范围**：桌面端前端（`web/app/app.html`、`web/shared/analytics.js`、`web/shared/editors.js`、`web/assets/editors/`）及核心库（`ohmyskills-core`）。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 前端主页面 | `web/app/app.html` | `#tab-view-scans` 扫描页、对话历史工具栏、全局 CSS 折叠样式 |
| 前端引擎 | `web/shared/analytics.js` | `renderScanHistoryView`、`renderSessionTurnsHtml`、`renderCollapsibleBox`、`renderSessionsView` |
| 图标注册表 | `web/shared/editors.js` | `EDITORS_REGISTRY` 与 `getEditorLogoSvg` |
| 图标资产目录 | `web/assets/editors/` | 存放各 AI 助手官方 SVG/PNG 图标文件 |
| 外部参考源 | `/Applications/Cockpit Tools.app/Contents/Resources/native-menu-icons/` | 官方应用/菜单图标管理方式与可用官方图标资产 |
| 核心配置逻辑 | `src/crates/ohmyskills-core/src/catalog.rs` | `load_scan_rules_config`（控制 `assistant_dir` 默认启用状态） |
| 数据模型 | `src/crates/ohmyskills-core/src/models.rs` | `ScanRecord` 结构体定义 |
| 扫描执行器 | `src/crates/ohmyskills-core/src/scanner/mod.rs` | `execute_tracked_scan`（生成 `ScanRecord`） |

## 3. 外部资源链接

- Cockpit Tools 本机图标资源：`/Applications/Cockpit Tools.app/Contents/Resources/native-menu-icons/`

## 4. 修改过程与演进记录

### [2026-12-12 21:12] 初始勘探
- **发现**：已定位 4 个需求对应的全部前后端代码锚点及 Cockpit Tools 图标管理参考目录，完成 5 个任务拆解。
