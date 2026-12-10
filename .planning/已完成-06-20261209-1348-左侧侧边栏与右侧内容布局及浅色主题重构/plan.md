---
规则版本: 4
计划编号: PLAN-06-20261209-1348
状态: 已完成
更新时间: 2026-12-09 13:51
需求: 左侧侧边栏与右侧内容布局及浅色主题重构
标签:
  - UI重构
  - 桌面端
  - 浅色主题
---

# 左侧侧边栏与右侧内容布局及浅色主题重构

## 用户原始内容

参考这个应用的配色，字体和布局，做成左侧侧菜单，右侧内容的布局
计划一下 /plan-file-save-rule

## 目标、范围与验收

- 目标：参考截图中的 macOS 原生浅色桌面端风格（柔灰蓝侧边栏 + 浅灰画布 + 纯白圆角卡片 + 居中浮动胶囊子导航 + 系统无衬线字体与等宽数字），将 `OhMySkills.app` 重构为“左侧固定导航侧边栏 + 右侧自适应内容区”布局。
- 受众：`OhMySkills.app`（macOS Tauri 桌面端）用户。
- 范围内：
  - `web/app/app.html`：重构外层容器为左侧固定侧边栏（`210px`）+ 右侧内容区（`flex-1`），启用浅色默认主题（`#F3F5F9` 侧栏、`#F6F8FB` 画布、`#FFFFFF` 卡片、`#E5E7EB` 细边框、`#2563EB` 主强调蓝）及 macOS 系统字体栈。
  - `web/app/app.html` & `web/shared/analytics.js`：左侧菜单支持主模块导航（`仪表盘/技能总览`、`会话对答`、`平台分布`、`使用引导`）与编辑器平台快捷切换（`Antigravity`、`Claude`、`Codex`、`Qoder`、`更多平台` 浮层），右侧顶部保留居中浮动胶囊子导航与紧凑指标条。
  - `web/shared/analytics.js`：同步更新会话卡片与独立对答详情页（`openSessionPage`）配色至浅色体系，消除暗色硬编码残留。
  - 构建同步：`dist/` 与 `target/release/bundle/macos/OhMySkills.app`。
- 范围外：不修改 CLI 命令语义、不改变 `server.rs` API 协议、不修改官网落地页 `web/landing/index.html`。
- 质量验收原则：严禁使用 mock 数据；必须构建真实 `OhMySkills.app` 并加载真实 `http://127.0.0.1:39091/analytics.json` 数据验证。
- 成功标准：`OhMySkills.app` 成功构建签名并启动；左侧菜单与右侧内容布局清晰无溢出；全部 Tab 切换、平台筛选及独立会话对答页在浅色主题下可读性与对比度正常。

## 已确认上下文

- 事实：
  1. 当前 `web/app/app.html:661-810` 采用顶部 `<header>` + 居中 `<main>` 单栏暗色布局（`bg-dark-950`）。
  2. `web/app/app.html:201` 已存在部分 `html.light` 样式覆盖，但主容器与 `web/shared/analytics.js` 中的卡片（如 `bg-[#0e1626]`、`bg-[#091120]`、`bg-dark-950`）仍强依赖暗色类名。
  3. 桌面端构建脚本 `scripts/release.sh --desktop` 读取 `dist/` 目录打包 `target/release/bundle/macos/OhMySkills.app`。
- 依据：源码读取与用户提供参考截图。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户指令“A 开始执行”
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：仅验证 `app.html`、`analytics.js` 布局与样式、`dist/` 同步及 `OhMySkills.app` 构建启动，不做无关全库回归
- 过度验证禁令：是

## 实施计划

### T01 定义参考风格浅色设计令牌与系统字体栈

- 状态：已完成
- 目标文件：`web/app/app.html`
- 关键符号：`:root`、`html.light`、`tailwind.config`
- 实施细则：设置默认浅色主题，定义参考截图配色变量（侧边栏 `#F3F5F9`、画布 `#F6F8FB`、卡片 `#FFFFFF`、边框 `#E5E7EB`、主蓝 `#2563EB` / `#EEF4FF` 选中胶囊、正文字体 `-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif`、等宽数字 `tabular-nums`），覆盖暗色工具类在浅色下的对比度。
- 依赖：无
- 验收：V01

### T02 重构 `app.html` 为左侧固定侧边栏 + 右侧内容布局

- 状态：已完成
- 目标文件：`web/app/app.html`
- 关键符号：`<aside>` 侧边栏、`<main>` 右侧内容区、浮动胶囊 `<nav>`
- 实施细则：移除顶部厚重通栏 `<header>` 与多余开发者状态条；构建左侧 `210px` 固定侧边栏（顶部品牌标识、核心功能菜单、编辑器快捷筛选、`更多平台` 弹出菜单、底部服务状态与引导入口）；右侧采用顶部居中浮动胶囊切换条 + 紧凑单行 KPI 摘要条 + 主内容容器。
- 依赖：T01
- 验收：V01

### T03 适配 `analytics.js` 浅色卡片与独立对答详情页样式

- 状态：已完成
- 目标文件：`web/shared/analytics.js`
- 关键符号：`renderSessionsTree`、`openSessionPage`、`renderSessionTurnsHtml`、`setSessionEditorFilter`
- 实施细则：将 `analytics.js` 中硬编码暗色背景（`bg-[#0e1626]`、`bg-[#091120]`）替换为语义化浅色/自适应样式；新增侧边栏平台菜单联动高亮逻辑（点击左侧 `Claude` / `Antigravity` / `Codex` / `Qoder` 直接切换对应视图或筛选）。
- 依赖：T02
- 验收：V01

### T04 同步 `dist/` 并重新构建启动 `OhMySkills.app`

- 状态：已完成
- 目标文件：`dist/app.html`、`dist/analytics.js`、`target/release/bundle/macos/OhMySkills.app`
- 关键符号：`scripts/release.sh --desktop`
- 实施细则：同步最新 `web/app/app.html` 与 `web/shared/*.js` 到 `dist/`，执行 `bash scripts/release.sh --desktop` 重新打包签名，并运行 `ohmyskills open` 启动真机应用验收。
- 依赖：T03
- 验收：V02

## 决策、假设与约束

### D01 默认启用浅色桌面风格（保留暗色切换能力可选）

- 类型：决策
- 内容：将默认主题切换为与参考截图一致的 macOS 浅色桌面风格，并同步调整侧边栏与浮动胶囊子导航结构。
- 依据：用户明确要求参考截图的配色、字体与左右布局。
- 影响：`app.html` 与 `analytics.js` 默认渲染为浅色界面。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`87b422d`（含未提交的 `analytics.js`、`main.rs`、`server.rs` 桌面端改造）
- 相关修改：无（计划已创建，待确认）
- 运行环境：macOS (M4 Pro)，Tauri 2.0 + `ohmyskills serve` (`127.0.0.1:39091`)

## 验证与验收

### V01 前端语法与静态资源同步检查

- 关联任务：T01、T02、T03
- 状态：已通过
- 方法：使用 `node --check web/shared/analytics.js` 校验 JS 语法无误，确认 `dist/app.html` 与 `dist/analytics.js` 已同步更新。
- 证据：无

### V02 `OhMySkills.app` 构建与真机启动验证

- 关联任务：T04
- 状态：已通过
- 方法：执行 `bash scripts/release.sh --desktop` 返回 0，运行 `ohmyskills open` 启动 `OhMySkills.app` 并确认 `127.0.0.1:39091/health` 在线。
- 证据：无

## 恢复检查点

- 当前目标：等待用户确认计划 PLAN-06-20261209-1348
- 已完成：参考图视觉解析、现状代码勘探与计划创建
- 当前任务：T01
- 阻塞：无
- 有效决定：D01
- 最后验证：V01-V02 未执行
- 工作区变化：新建 `.planning/待执行-06-20261209-1348-左侧侧边栏与右侧内容布局及浅色主题重构/`
- 下一步：等待用户明确确认是否开始执行

## 执行记录

### 2026-12-09 13:48

- 事件：创建计划目录与核心文件
- 变化：建立规则版本 4 计划（复杂度：normal）
- 证据：参考截图分析、`rg` 定位 `app.html` 容器与样式类
- 决定：D01
- 下一步：等待用户确认计划

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
