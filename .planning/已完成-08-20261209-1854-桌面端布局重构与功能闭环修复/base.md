# 桌面端布局重构与功能闭环修复 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. 用户启动桌面端后，界面未显示「项目审计」（旧进程驻留未退出）。
  2. 右侧「编辑器维度」顶部渲染了 20 个平台切换按钮（`#editorTabsPills`），与左侧边栏（Claude / Antigravity / Codex / Cursor / 更多平台）严重重复且不匹配。
  3. 界面存在 `905`、`1003` 等硬编码兜底假数字；`#tab-view-audit` 与 `#cold-start-onboarding` 在浅色主题下缺少适配。
- **已知影响范围**：`web/app/app.html`、`web/shared/analytics.js`、`dist-app/` 及 `OhMySkills.app` 打包。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 桌面端视图 | `web/app/app.html` | 左侧导航、各 Tab 视图与 `html.light` 浅色主题样式 |
| 逻辑引擎 | `web/shared/analytics.js` | `renderEditorSkillsView`、`renderGlobalHUD`、`runAudit` 等 |
| 编辑器字典 | `web/shared/editors.js` | `EDITORS_REGISTRY`、`EDITORS_BUILTIN_SKILLS` |
| 桌面端构建 | `scripts/build-web.sh`、`scripts/release.sh` | 生成 `dist-app/` 并打包 `OhMySkills.app` |

## 3. 外部资源链接

- 无

## 4. 修改过程与演进记录

### [2026-12-09 18:54] 初始勘探
- **发现**：定位到 `#editorTabsPills` 20 平台冗余矩阵、`|| 905` / `|| 1003` 硬编码兜底及浅色主题样式缺失问题。
