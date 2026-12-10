# 合并技能库与编辑器菜单及快捷上手下移 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. 左侧主导航中的「快速上手」属于低频引导入口，占用主业务导航空间，需下移至底部工具栏「常见问题」上方。
  2. 左侧同时存在「技能库」与「编辑器环境」两个菜单，两者均展示技能列表与搜索功能，但搜索条件和视图割裂，增加用户心智负担。
- **复现步骤或现状描述**：
  1. 当前表现：`side-btn-guide` 位于 `#sidebarNavShell` 底部；`side-btn-editors` 独立存在并挂载 `#editorSidebarSubmenu` 和 `#tab-view-editors`，拥有独立的 `editorSkillSearch` 与 `renderEditorSkillsView`。
  2. 期望目标：将「快速上手」移至底部工具区；将「编辑器环境」合并进「技能库」，以技能库现有模型与卡片体系为准，加入编辑器识别与筛选能力，并重新设计技能库顶部的搜索与多维筛选区域。
- **已知影响范围**：桌面端应用视图 `web/app/app.html`、分析与视图引擎 `web/shared/analytics.js`、构建产物 `dist-app/`。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 核心视图 | `web/app/app.html` | 左侧边栏、底部工具栏、`#tab-view-dashboard`、`#tab-view-skills`、`#tab-view-editors` 及水滴导航脚本 |
| 逻辑引擎 | `web/shared/analytics.js` | `buildFusedSkills`、`renderSkillsFusedCards`、`renderEditorSkillsView`、`switchTab`、`setDomainFilter`、`setSkillTypeFilter` 等 |
| 编辑器定义 | `web/shared/editors.js` | `EDITORS_BUILTIN_SKILLS`、`EDITORS_REGISTRY`、`getEditorLogoSvg`、`getEditorDisplayName` |
| 构建脚本 | `scripts/build-web.sh` | `--app` 模式打包输出至 `dist-app/` 供 Tauri 加载 |

## 3. 外部资源链接

- 无

## 4. 修改过程与演进记录

### [2026-12-10 19:58] 初始勘探与方案设计
- **发现**：
  - `web/app/app.html` 中 `syncSidebarDroplet` 依赖 `#sidebarNavShell` 内部 `offsetTop`，将 `side-btn-guide` 移至底部区域时需同步处理药丸隐藏，避免视觉错位。
  - `web/shared/analytics.js` 中 `fusedSkillsMap` 已融合了 `EDITORS_BUILTIN_SKILLS` 与 `analytics.json` 的 `by_editor` 数据，且 `detectedEditors` 已传入前端，具备在技能库内直接按编辑器识别与筛选的全部数据基础。
- **决定**：以技能库 `fusedSkillsMap` 与 `renderSkillsFusedCards` 为唯一基准，将编辑器维度吸收为技能库的筛选条与状态条，彻底移除独立 `#tab-view-editors`。
