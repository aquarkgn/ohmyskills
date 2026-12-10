# 左侧侧边栏与右侧内容布局及浅色主题重构 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：当前 `OhMySkills.app` 采用顶部导航栏 + 暗色单栏居中布局，视觉密度高；用户希望参考 macOS 原生工具应用的浅色配色（柔灰蓝侧栏 + 浅灰画布 + 纯白卡片 + 主蓝胶囊选中态）、系统无衬线字体及“左侧固定侧边栏 + 右侧内容区”结构进行重构。
- **已知影响范围**：`web/app/app.html`、`web/shared/analytics.js`、`dist/`、`target/release/bundle/macos/OhMySkills.app`。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 桌面端主页面 | `web/app/app.html` | 页面布局骨架、CSS 主题变量、导航与弹窗 |
| 交互与渲染引擎 | `web/shared/analytics.js` | Tab 切换、平台筛选、会话列表与独立对答页渲染 |
| 打包脚本 | `scripts/release.sh` | `--desktop` 目标构建 `OhMySkills.app` |
| 本地数据服务 | `src/crates/ohmyskills-cli/src/server.rs` | `127.0.0.1:39091` 提供 `analytics.json` 等实时数据 |

## 3. 外部资源链接

- 用户提供的参考设计截图（左侧固定侧边栏 + 更多平台浮层 + 顶部居中浮动胶囊切换 + 纯白卡片网格）

## 4. 修改过程与演进记录

### [2026-12-09 13:48] 初始勘探
- **发现**：`app.html` 已有部分 `html.light` 样式基础，但布局为顶部 `<header>` + 居中 `<main>`，且 `analytics.js` 含硬编码暗色类名 `bg-[#0e1626]` / `bg-[#091120]`，需一并重构为左右分栏与浅色体系。
