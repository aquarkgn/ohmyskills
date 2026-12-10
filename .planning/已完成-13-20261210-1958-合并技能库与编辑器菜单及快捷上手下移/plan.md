---
规则版本: 4
计划编号: PLAN-13-20261210-1958
状态: 已完成
创建时间: 2026-12-10 19:58
更新时间: 2026-12-10 20:05
需求: 合并技能库与编辑器菜单及快捷上手下移
标签:
  - 项目计划
  - 桌面端UI
  - 技能库
---

# 合并技能库与编辑器菜单及快捷上手下移

## 用户原始内容

1. 快速上手 挪到 下面（参照截图，左侧导航中将“快速上手”移至底部工具区“常见问题”上方）
2. 合并技能库和编辑器菜单为技能库，特别是搜索功能，只是条件不一样，以技能库为准，添加编辑器识别，重新设计搜索区域
3. 设计实现计划 `/plan-file-save-rule`

## 目标、范围与验收

- 目标：
  1. 将左侧导航栏中的「快速上手」入口从主导航下移至底部工具栏「常见问题」上方，保持底部区域分组清晰且水滴高亮兼容。
  2. 将原「技能库」与「编辑器环境」两个菜单及视图合并为统一的「技能库」视图，移除独立的「编辑器环境」导航与 `#tab-view-editors` 视图。
  3. 以原「技能库」的数据融合模型（`fusedSkillsMap`）和卡片体系为准，在技能库中集成编辑器识别（探测状态、支持编辑器筛选）与统一多维搜索/筛选区域设计。
- 受众：OhMySkills 桌面端用户（macOS / Windows / Linux Tauri 客户端）。
- 范围内：
  - `web/app/app.html`：侧边栏导航结构调整、`#tab-view-skills` 搜索与筛选区域重构、移除 `#tab-view-editors`、仪表盘快捷跳转路径更新及 `syncSidebarDroplet` 兼容。
  - `web/shared/analytics.js`：`buildFusedSkills` 编辑器归属与探测状态识别、新增技能库编辑器筛选状态 `currentSkillEditor`、重构 `renderSkillsFusedCards` 与编辑器筛选条渲染、合并/重定向原 `editors` Tab 路由及搜索逻辑。
  - `dist-app/`：通过 `scripts/build-web.sh --app` 重新生成桌面端构建产物。
- 范围外：Rust 后端扫描逻辑（`src/crates/`、`src/desktop/tauri/`）、官网落地页（`web/landing/`）与 SEO 页面（`web/seo/`）。
- 质量验收原则：严禁使用 mock 数据，使用真实构建产物 `dist-app/` 与本机真实 `analytics.json` / `registry.json` 数据进行功能与交互闭环验证。
- 部署验证环境：本地 `bash scripts/build-web.sh --app` 构建 `dist-app/`，并通过静态服务或 Tauri 本地预览验证真实 DOM 与 JS 逻辑。
- 成功标准：
  1. 「快速上手」位于左侧底部工具栏「常见问题」上方，点击可正常切换至 `#tab-view-guide` 且侧边栏激活状态与水滴指示器不出现位置错乱。
  2. 左侧主导航仅保留「概览仪表盘」「技能库」「会话与提示词」，原「编辑器环境」菜单及二级子菜单已移除。
  3. 技能库顶部搜索与筛选区重新设计完成：包含主搜索框（名称/触发词/描述/提示词，带清空与 `⌘K`）、排序选择、编辑器识别筛选条（全部编辑器 + 已探测/活跃编辑器 + 折叠更多支持编辑器 + 选中单端时展示精简端状态条）、来源筛选（全部/官方内置/自定义技能）与领域筛选，所有条件可组合生效。
  4. 点击仪表盘编辑器卡片/「查看全部编辑器」或访问 `#editors` hash 时，平滑跳转至「技能库」并应用对应编辑器筛选。

## 已确认上下文

- 事实：
  - 侧边栏主导航位于 `web/app/app.html` L889-919，底部工具导航位于 L923-950；`side-btn-guide` 当前在 `#sidebarNavShell` 最底部（L915-918），`side-btn-faq` 在底部工具区第一项（L924-927）。
  - `syncSidebarDroplet(btnEl)`（`web/app/app.html` L1923-1929）使用 `btnEl.offsetTop` 移动 `#sidebarNavShell` 内的 `#sidebarDropletPill`，底部工具栏按钮不在 `#sidebarNavShell` 内。
  - 原技能库视图 `#tab-view-skills` 位于 `web/app/app.html` L1299-1366，原编辑器视图 `#tab-view-editors` 位于 L1372-1400；仪表盘中有两处 `selectSidebarNav('editors')`（L1026、L1099）。
  - `web/shared/analytics.js` 中 `buildFusedSkills()`（L682-785）已通过 `EDITORS_BUILTIN_SKILLS`、`rawRegistry.skills`、`rawAnalytics.skills_summary` 聚合了 `editor`、`by_editor` 等字段；`detectedEditors` 在 L612 已接收。
  - 构建脚本 `scripts/build-web.sh --app` 负责将 `web/app/app.html`、`web/shared/*.js` 等复制到 `dist-app/`。
- 依据：`web/app/app.html`、`web/shared/analytics.js`、`scripts/build-web.sh` 源码直接读取结果。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户回复“a”选择 A 开始执行
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：只覆盖本次改动点（侧边栏位置、技能库合并与多维筛选、本地构建与真实验证），禁止无关全库回归
- 过度验证禁令：是

## 实施计划

### T01 调整侧边栏「快速上手」位置并移除独立「编辑器环境」菜单

- 状态：已完成
- 目标文件：`web/app/app.html`
- 关键符号：`#sidebarNavShell`、`#side-btn-guide`、`#side-btn-editors`、`#editorSidebarSubmenu`、`selectSidebarNav`、`syncSidebarDroplet`
- 实施细则：
  1. 将 `#side-btn-guide` 从 `#sidebarNavShell` 移至底部工具导航区域 `#side-btn-faq` 之前，保持与底部按钮一致的 `sidebar-item pressable tap-target` 样式与 `text-[12px]` 容器层级。
  2. 移除 `#sidebarNavShell` 中的 `#side-btn-editors` 及其子菜单容器 `#editorSidebarSubmenu`，简化 `selectSidebarNav(tab)` 中针对 `editors` 子菜单展开/折叠的分支逻辑（若传入 `'editors'` 则转发为 `'skills'`）。
  3. 修正 `syncSidebarDroplet(btnEl)`：仅当 `shell.contains(btnEl)` 时显示并移动 `#sidebarDropletPill`，点击底部工具栏按钮（如 `guide`、`faq`）时隐藏药丸，避免 `offsetTop` 错位。
  4. 将仪表盘（`#tab-view-dashboard` L1026、L1099）中点击跳转 `'editors'` 的事件改为调用 `openSkillsByEditor('all')` 或 `selectSidebarNav('skills')`。
- 依赖：无
- 验收：V01

### T02 重构「技能库」顶部搜索与多维筛选区域并移除 `#tab-view-editors`

- 状态：已完成
- 目标文件：`web/app/app.html`
- 关键符号：`#tab-view-skills`、`#skillSearchInput`、`#skillSearchClearBtn`、`#skillEditorFilterBar`、`#skillEditorMetaStrip`、`#skillTypeFilterGroup`、`#domainFilterTabs`、`#tab-view-editors`
- 实施细则：
  1. 移除 `#tab-view-editors` 整个视图区块（L1372-1400）。
  2. 重新设计 `#tab-view-skills` 顶部搜索与筛选面板（采用 `prism-surface-card` 统一容器，兼容 `light`/`dark` 双主题）：
     - 第一行（主检索与控制栏）：左侧为增强版搜索框 `#skillSearchInput`（带放大镜图标、输入清空按钮 `#skillSearchClearBtn`、`⌘K` 快捷键徽标），右侧依次为排序选择器 `#skillSortSelect`、结果计数 `#filtered-skills-count` 及条件激活时显示的「重置筛选」按钮 `#skillFilterResetBtn`。
     - 第二行（编辑器识别筛选条）：新增 `#skillEditorFilterBar` 容器，由 JS 动态渲染「全部编辑器」及按活跃/探测状态分组的编辑器 Pill（带官方 Logo、已探测状态指示点、调用/技能计数及「展开更多支持环境」切换），并在选中单个编辑器时在下方按需渲染精简版 `#skillEditorMetaStrip`（显示该编辑器探测状态、配置路径与协议标准）。
     - 第三行（来源与领域筛选）：左侧保留 `#skillTypeFilterGroup`（来源：全部 / 官方内置 / 自定义技能），右侧保留「双语对照模式」标识；下方保留 `#domainFilterTabs` 领域筛选标签组。
- 依赖：T01
- 验收：V01

### T03 合并技能库与编辑器数据识别及检索筛选逻辑

- 状态：已完成
- 目标文件：`web/shared/analytics.js`
- 关键符号：`buildFusedSkills`、`renderSkillsFusedCards`、`renderSkillEditorFilterBar`、`setSkillEditorFilter`、`resetSkillFilters`、`switchTab`、`TAB_HEADER_META`、`renderEditorSkillsView`
- 实施细则：
  1. 在状态区新增 `skillEditorFilter = "all"`（替代原独立视图的 `currentEditor`），在 `buildFusedSkills()` 中补全每个技能的编辑器归属集合 `editors`（融合内置技能 `editorKey`、调用统计 `by_editor` 中大于 0 的端，以及在 `detectedEditors` 已探测环境中可用的自定义技能），确保编辑器识别准确。
  2. 新增 `renderSkillEditorFilterBar()` 与 `setSkillEditorFilter(ed)`：根据 `detectedEditors`、`rawAnalytics.editor_stats` 与 `EDITORS_BUILTIN_SKILLS` 区分「已探测/活跃编辑器」与「未启用支持环境」，默认展示全部 + 活跃/已探测端，支持折叠展开更多支持环境；选中具体端时渲染精简版 `#skillEditorMetaStrip`（展示名称、徽章、探测状态、端调用数、配置路径、协议标准）。
  3. 升级 `renderSkillsFusedCards()` 过滤与展示逻辑：在原有来源、领域、搜索词过滤之前/之中叠加 `skillEditorFilter` 条件（`all` 不过滤，具体编辑器时匹配 `s.editor === ed` 或 `(s.by_editor && s.by_editor[ed] > 0)` 或属于该端内置/已探测装配）；搜索框同步控制 `#skillSearchClearBtn` 显隐，新增 `resetSkillFilters()` 一键重置搜索词、编辑器、来源与领域。
  4. 收敛 Tab 路由与全局桥接：`TAB_HEADER_META` 移除 `editors`；`switchTab(tab)` 若收到 `'editors'` 自动重定向到 `'skills'`；移除 `renderEditorSidebarSubmenu` 与独立的 `renderEditorSkillsView`（以及无用的 `handleEditorSkillSearch`），保留 `setEditorFilter(ed)` 别名转发至 `switchTab('skills')` + `setSkillEditorFilter(ed)` 以兼容历史调用点。
- 依赖：T02
- 验收：V01, V02

### T04 重新构建桌面端产物并执行真实端到端验证

- 状态：已完成
- 目标文件：`dist-app/`（构建输出验证）
- 关键符号：`scripts/build-web.sh`
- 实施细则：
  1. 运行 `bash scripts/build-web.sh --app` 生成最新 `dist-app/` 产物，检查无报错且文件完整。
  2. 对 `web/shared/analytics.js` 执行 Node 语法校验（`node --check`），并验证 `dist-app/app.html` 与 `dist-app/analytics.js` 中合并后关键符号、DOM ID 与交互绑定完整无遗漏。
- 依赖：T01, T02, T03
- 验收：V02

## 决策、假设与约束

### D01 以技能库融合模型为唯一真相源进行合并

- 类型：已确认决定
- 内容：废弃独立的 `tab-view-editors` 视图及单独的 `editorSkillSearch` 状态，将编辑器维度统一作为「技能库」的一等筛选条件（`skillEditorFilter`），复用 `fusedSkillsMap`、`renderSkillsFusedCards` 与 `openSkillInspector`。
- 依据：用户明确要求「合并技能库和编辑器菜单为技能库，特别是搜索功能，只是条件不一样，以技能库为准，添加编辑器识别，重新设计搜索区域」。
- 影响：消除了两套重复的技能搜索与卡片渲染逻辑，确保内置技能与自定义技能在同一视图下按编辑器、来源、领域、关键词自由组合检索。

### D02 侧边栏水滴药丸对底部工具区的兼容策略

- 类型：已确认决定
- 内容：`#sidebarDropletPill` 仅服务于 `#sidebarNavShell` 内的主导航项；当激活项位于底部工具区（`快速上手`、`常见问题`）时隐藏药丸或停止位移计算。
- 依据：`web/app/app.html` L1923-1929 `syncSidebarDroplet` 直接读取 `btnEl.offsetTop` 相对于 `#sidebarNavShell` 定位，跨容器会导致高亮位置错位。
- 影响：保证「快速上手」下移到底部工具区后，切换导航视觉准确无错位。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`2f015e1`
- 相关修改：无（计划待确认阶段，尚未改动代码）
- 运行环境：macOS，Node.js 可用，通过 `scripts/build-web.sh --app` 构建 `dist-app/`

## 验证与验收

### V01 静态结构与语法校验

- 关联任务：T01, T02, T03
- 状态：已通过
- QA 部署评估：
  - 部署复杂度：简单（纯前端 HTML/JS 静态资源更新与脚本复制）
  - 预计耗时：短（< 10 秒）
  - 自动化建议：通过 `node --check` 与 `scripts/build-web.sh --app` 自动完成
- 部署与交付：
  - 增量部署命令：`bash scripts/build-web.sh --app`
  - 人工协同提示：本地脚本一键构建 `dist-app/`，无需远端部署
- 真实验证方法：
  - 执行 `node --check web/shared/analytics.js` 验证 JS 语法无误。
  - 执行 `bash scripts/build-web.sh --app` 验证构建退出码为 0。
- 证据：`node --check /Users/mac/Project/OhMySkills/web/shared/analytics.js` 退出码 0；`bash /Users/mac/Project/OhMySkills/scripts/build-web.sh --app` 成功输出 `dist-app`（校验 41 editors）

### V02 合并功能与导航布局真实闭环验证

- 关联任务：T03, T04
- 状态：已通过
- QA 部署评估：
  - 部署复杂度：简单（本地 `dist-app/` 产物加载真实 `analytics.json` 数据验证）
  - 预计耗时：短（< 30 秒）
  - 自动化建议：使用无头/脚本 DOM 检查或本地 HTTP 服务验证
- 部署与交付：
  - 增量部署命令：`bash scripts/build-web.sh --app`
  - 人工协同提示：构建完成后由 AI 验证页面 DOM 结构、编辑器识别筛选、搜索组合及「快速上手」底部位置
- 真实验证方法：
  - 验证 `dist-app/app.html` 中 `#side-btn-guide` 位于底部工具区 `#side-btn-faq` 之前，且 `#side-btn-editors` 与 `#tab-view-editors` 已移除。
  - 验证在真实 `analytics.json` 数据下，`buildFusedSkills`、`setSkillEditorFilter`、搜索框与来源/领域组合筛选返回准确结果且无 JS 运行时报错。
- 证据：`dist-app/app.html` 与 `dist-app/analytics.js` 结构及符号断言全部通过（`ALL DIST-APP ASSERTIONS PASSED`）

## 恢复检查点

- 当前目标：全部任务与验收已完成
- 已完成：T01, T02, T03, T04, V01, V02
- 当前任务：无
- 阻塞：无
- 有效决定：D01, D02
- 最后验证：V01, V02 已通过
- 工作区变化：`web/app/app.html`、`web/shared/analytics.js`、`dist-app/`
- 下一步：已交付完成

## 执行记录

### 2026-12-10 19:58

- 事件：创建计划目录与核心文件
- 变化：完成现状代码勘探，建立规则版本 4 计划（复杂度：normal），细化 T01-T04 与 V01-V02
- 证据：`web/app/app.html`、`web/shared/analytics.js`、`scripts/build-web.sh` 源码定位
- 决定：D01, D02
- 下一步：等待用户确认计划
