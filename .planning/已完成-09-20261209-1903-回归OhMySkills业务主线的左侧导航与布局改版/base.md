# 回归OhMySkills业务主线的左侧导航与布局改版 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. Cockpit Tools 只是视觉配色、字体与「左栏右内容」布局参考，并非业务逻辑参考；此前将 `Claude` / `Antigravity` / `Codex` / `更多平台` 当作左侧一级菜单，导致与 OhMySkills 原有业务（技能全景 / 编辑器分布 / 对话历史 / 使用引导）冲突。
  2. 前端强加的「项目审计」与原有个人技能治理台业务不匹配。
- **已知影响范围**：`web/app/app.html`、`web/shared/analytics.js`、`dist-app/` 与 `OhMySkills.app`。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 桌面端视图 | `web/app/app.html` | 左侧业务导航与右侧 4+1 核心视图 |
| 渲染引擎 | `web/shared/analytics.js` | `switchTab`、`renderEditorSkillsView` |
| 历史参考 | `.planning/已完成-06-20261209-1348-左侧侧边栏与右侧内容布局及浅色主题重构/plan.md` | Cockpit Tools 视觉与布局规范来源 |

## 3. 外部资源链接

- 无

## 4. 修改过程与演进记录

### [2026-12-09 19:03] 初始勘探
- **发现**：明确了「布局借鉴 Cockpit Tools、菜单回归 OhMySkills 业务」的边界，制定 T01-T03 改版计划。
