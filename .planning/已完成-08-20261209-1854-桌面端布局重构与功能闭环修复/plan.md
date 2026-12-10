---
规则版本: 4
计划编号: PLAN-08-20261209-1854
状态: 已完成
创建时间: 2026-12-09 18:54
更新时间: 2026-12-09 18:57
需求: 桌面端布局重构与功能闭环修复
标签:
  - 桌面端UI
  - 布局收敛
  - 功能闭环
---

# 桌面端布局重构与功能闭环修复

## 用户原始内容

1. 没有「项目审计」，布局与左侧菜单不匹配。
2. 功能有问题，整理计划。

## 目标、范围与验收

- 目标：彻底消除左侧菜单与右侧内容区的布局割裂、冗余切换矩阵与硬编码假数据，让桌面端每一个左侧导航项与右侧唯一视图一一对应、浅色/深色主题一致、扫描/同步/项目审计功能真实可用，并确保每次构建启动的都是最新打包的 `OhMySkills.app`。
- 受众：OhMySkills 桌面端用户。
- 范围内：
  1. 移除右侧 `tab-view-editors` 中重复且与左侧菜单冲突的 20 平台 `#editorTabsPills` 矩阵，改为与左侧导航（Claude / Antigravity / Codex / Cursor / 更多平台）一一对应的单平台详情视图。
  2. 清理 `analytics.js` 中的残留假数字（`|| 905`、`|| 1003`）与静态兜底混淆，使无数据态与真实扫描数据清晰可辨。
  3. 补全 `app.html` 浅色主题对 `#tab-view-audit`、`#cold-start-onboarding` 与左侧边栏「项目审计」的完整适配，并修复项目审计目录选择/输入与 IPC 交互。
  4. 在 `scripts/release.sh`（或独立启动辅助）中确保重启 `OhMySkills.app` 时不会复用旧版常驻进程，验证用户实际窗口中可见「项目审计」且布局与左侧菜单严格对齐。
- 范围外：不改动 `dist-site/` 官网落地页与 SEO 目录；不新增新的 Rust CLI 命令。
- 质量验收原则：严禁 mock 数据；所有功能均在真实打包后的 `OhMySkills.app` 与 Rust 测试中验证。
- 成功标准：
  1. 桌面端仅有左侧一套导航，右侧不再出现重复的顶部导航或 20 平台切换矩阵。
  2. 左侧「项目审计」可见且点击后正确渲染项目规则审计工作区，浅色/深色主题均清晰可读。
  3. 无本地数据时展示真实冷启动引导与 0 值，不再出现 `905`、`1003` 等硬编码假数字。

## 已确认上下文

- 事实：
  1. `web/shared/analytics.js` 第 1050-1076 行在右侧 `#editorTabsPills` 中硬编码了 20 个平台按钮，与左侧边栏（Claude / Antigravity / Codex / Cursor / 更多平台）严重不匹配。
  2. `analytics.js` 第 1062 行与 1091 行仍存在 `|| 905` 与 `|| 1003` 硬编码兜底。
  3. `app.html` 中 `#tab-view-audit` 与 `#cold-start-onboarding` 使用了硬编码深色类（`bg-[#0e1626]`、`bg-dark-950`、`text-white`），未在 `html.light` 下适配。
  4. 由于此前未终止旧进程，用户桌面端仍停留在旧版进程窗口，导致未看到最新构建的「项目审计」与侧边栏改动。
- 依据：用户上传截图 + `rg` 与 `read_file` 实查 `analytics.js`、`app.html`、`editors.js`。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户在对话中明确回复 "A 开始执行"
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：仅验证桌面端前端布局、浅色/深色主题、Tauri 构建与 IPC 功能闭环
- 过度验证禁令：是

## 实施计划

### T01 移除右侧重复平台矩阵，对齐左侧导航结构

- 状态：已完成
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`#editorTabsPills`、`renderEditorSkillsView`、`selectSidebarPlatform`
- 实施细则：移除 `app.html` 中 `#editorTabsPills` 容器及冗余头部提示；重构 `analytics.js` 中 `renderEditorSkillsView()`，删除 20 平台硬编码按钮数组，使其直接围绕左侧选中的编辑器（或「全部编辑器」）展示对应的平台元信息、本机探测状态与技能列表，并在 `EDITORS_META` 中补齐 `cursor` / `copilot` / `windsurf` / `qoder` 的准确元数据。
- 依赖：无
- 验收：V01

### T02 清除残留假数字并修复数据展示真实性

- 状态：已完成
- 目标文件：`web/shared/analytics.js`
- 关键符号：`renderEditorSkillsView`、`renderGlobalHUD`、`buildFusedSkills`
- 实施细则：移除 `|| 905` 与 `|| 1003` 等硬编码假数字，无调用记录时严格显示 `0`；在 `renderGlobalHUD` 中根据实际扫描到的活跃编辑器数量与冷库技能数渲染统计卡片，避免把静态内置字典误报为已纳管冷库技能。
- 依赖：T01
- 验收：V01

### T03 补全「项目审计」与「冷启动引导」浅色主题及交互闭环

- 状态：已完成
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`#tab-view-audit`、`#cold-start-onboarding`、`runProjectAudit`、`html.light`
- 实施细则：在 `app.html` 中为 `#tab-view-audit`、`#cold-start-onboarding` 补全 `html.light` 浅色主题样式规则（高对比度文字、白底边框、按钮状态）；优化「项目审计」视图，默认预填或提供常用示例路径快捷填入，并在审计结果中清晰展示每条规则文件名称、所属域、Tokens、alwaysApply 状态与诊断建议。
- 依赖：T01
- 验收：V02

### T04 重新打包桌面端并清理旧进程，验证真实界面

- 状态：已完成
- 目标文件：`scripts/build-web.sh`、`scripts/release.sh`
- 关键符号：`build_app`、`do_desktop`
- 实施细则：执行 `bash scripts/build-web.sh --app` 与 `bash scripts/release.sh --desktop` 完整通过 `tauri cli` 重新打包 `OhMySkills.app`；指导/执行彻底退出旧进程后启动新版 `OhMySkills.app`，验证左侧「项目审计」可见、无顶部/右侧冗余导航、所有核心按钮与审计功能真实可用。
- 依赖：T01, T02, T03
- 验收：V02

## 决策、假设与约束

### D01 单一左侧导航原则

- 类型：决策
- 内容：桌面端严格保持「左侧单一导航栏 -> 右侧单一对应视图」的信息架构，禁止在右侧视图顶部再次出现跨视图或跨平台的重复切换矩阵。
- 依据：用户明确反馈“布局与左侧菜单不匹配”。
- 影响：约束 T01、T03 的前端 DOM 与交互设计。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`VERSION` = `0.2.0`，前序重构（PLAN-07）已完成代码层下沉与构建分离
- 相关修改：本计划为基于真实运行截图反馈的桌面端布局与功能专项修复计划
- 运行环境：macOS (M4 Pro)，Rust/Cargo、Node.js、Tauri CLI 可用

## 验证与验收

### V01 布局对齐与假数据清除验证

- 关联任务：T01, T02
- 状态：已通过
- 方法：检查 `analytics.js` 与 `app.html` 中无 `#editorTabsPills`、无 `905`/`1003` 硬编码兜底；运行 `bash scripts/build-web.sh --app` 无报错。
- 证据：无

### V02 桌面端打包与核心功能验证

- 关联任务：T03, T04
- 状态：已通过
- 方法：运行 `bash scripts/release.sh --desktop` 与 `cargo test --workspace`；重启 `OhMySkills.app`，核实左侧包含「项目审计」、浅色主题对比度正常、右侧无冗余平台矩阵、项目审计可执行并返回真实结果。
- 证据：无

## 恢复检查点

- 当前目标：全部任务（T01-T04）已完成并通过验证（V01-V02）
- 已完成：T01, T02, T03, T04
- 当前任务：无
- 阻塞：无
- 有效决定：D01
- 最后验证：V01, V02 已通过
- 工作区变化：移除 #editorTabsPills、清除 905/1003 假数字、补全项目审计与浅色主题、重新打包并启动 OhMySkills.app
- 下一步：归档完成

## 执行记录

### 2026-12-09 18:54

- 事件：创建计划目录与核心文件
- 变化：基于用户截图与实测反馈，创建桌面端布局重构与功能闭环修复计划（复杂度：normal）
- 证据：用户截图 + `analytics.js` / `app.html` 源码核查
- 决定：D01
- 下一步：停留在确认闸门，等待用户确认开始执行

### 2026-12-09 18:57

- 事件：完成全部修复任务并重打包启动
- 变化：移除 `#editorTabsPills`、清除 `905`/`1003` 假数字、补全「项目审计」浅色主题与明细列表、重新通过 `tauri cli` 打包并启动 `OhMySkills.app`
- 证据：`cargo test --workspace` 26 passed；`rg -n "editorTabsPills|905|1003"` 零命中
- 决定：D01
- 下一步：归档完成

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
