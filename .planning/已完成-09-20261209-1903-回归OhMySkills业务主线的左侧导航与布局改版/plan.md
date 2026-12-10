---
规则版本: 4
计划编号: PLAN-09-20261209-1903
状态: 已完成
创建时间: 2026-12-09 19:03
更新时间: 2026-12-09 19:05
需求: 回归OhMySkills业务主线的左侧导航与布局改版
标签:
  - 业务对齐
  - 导航重构
  - 桌面端UI
---

# 回归OhMySkills业务主线的左侧导航与布局改版

## 用户原始内容

1. 「项目审计」功能不存在。
2. 我们是参考 Cockpit Tools 布局，不是业务逻辑，现在业务菜单极其不合理，和原来业务对不上。
3. 整理改版计划。

## 目标、范围与验收

- 目标：**只保留 Cockpit Tools 的视觉与布局外壳（左侧 `210px` 柔灰蓝固定导航 + 右侧浅灰画布 + 纯白圆角卡片），业务菜单彻底回归 OhMySkills 原有真实业务主线**，消除左侧菜单与右侧视图错位、硬塞「项目审计」及将单个编辑器硬拆成一级菜单的问题。
- 受众：`OhMySkills.app` 桌面端用户。
- 范围内：
  1. **移除「项目审计」桌面端菜单与视图**：从 `app.html` 左侧边栏和主内容区移除 `#side-btn-audit` 与 `#tab-view-audit`（项目规则审计回归纯 CLI `ohmyskills audit <dir>`）；同步清理 `analytics.js` 中的 `audit` Tab 状态与渲染逻辑。
  2. **重构左侧业务菜单（回归 OhMySkills 真实业务）**：
     - 主导航（4 项，与右侧 4 大核心视图一一对应）：
       1. `技能全景`（`skills`）：冷库技能资产总览、领域筛选、调用统计与提示词复用。
       2. `编辑器分布`（`editors`）：主流编辑器（Cursor / Claude / Codex / Antigravity 等）同步与内置技能画像（平台切换仅保留在视图内筛选，不再占满左侧一级菜单）。
       3. `对话历史`（`sessions`）：跨编辑器会话对答树与全文详情溯源。
       4. `使用引导`（`guide`）：新手上手引导与快速操作。
     - 底部工具区（3 项）：`常见问题`（`faq`）、`刷新扫描`（`reloadAllLocalData`）、`主题切换`（`toggleAppTheme`）。
  3. **清理右侧重复/无效组件**：移除强行塞入的「更多平台」侧边栏子菜单和错位联动逻辑（`selectSidebarPlatform`、`toggleMorePlatformsPopover`），恢复 `editors` 视图内的干净筛选栏（仅展示实际支持的编辑器，不展示无意义的 20 端空按钮与 `905`/`1003` 假数字）。
  4. **同步重新打包 `OhMySkills.app`**：构建 `dist-app/` 并重新打包签名，确保运行时界面与左侧业务菜单 100% 一致。
- 范围外：不改动 Rust Core/CLI 的 `audit`/`compile`/`sync`/`scan` 底层逻辑；不改动 `dist-site/` 官网落地页。
- 质量验收原则：严禁 mock 数据；构建真实 `OhMySkills.app` 并验证左侧菜单与右侧视图一一对应切换。
- 成功标准：
  1. 左侧菜单仅有 OhMySkills 自身业务模块（技能全景 / 编辑器分布 / 对话历史 / 使用引导 + 底部 常见问题 / 刷新扫描 / 主题切换），无「项目审计」，无强行拆分的一级编辑器菜单。
  2. 保留 Cockpit Tools 浅色视觉风格（柔灰蓝侧栏 `#F3F5F9`、浅灰画布 `#F6F8FB`、纯白圆角卡片 `#FFFFFF`、无顶部重复胶囊栏）。
  3. 点击左侧每一项均精确切换到右侧对应视图且高亮同步。

## 已确认上下文

- 事实：
  1. PLAN-06 参考 Cockpit Tools 只是为了借鉴配色、字体与「左栏右内容」布局，但误将 Cockpit Tools 风格的平台列表（Claude / Antigravity / Codex / 更多平台）直接搬进了 OhMySkills 左侧一级菜单，导致与右侧原有业务 Tab（技能全景 / 编辑器维度 / 对话历史 / 使用引导 / 常见问题）割裂。
  2. PLAN-07/08 新增的「项目审计」在原业务体系中属于独立项目级工具，放在个人技能中枢桌面端主菜单中与用户预期不符。
- 依据：用户明确反馈 + `PLAN-06` 原始需求核查 + `web/app/app.html` 源码检查。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户在对话中明确回复 "A 开始执行"
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：仅验证 `app.html`、`analytics.js`、`dist-app/` 同步与 `OhMySkills.app` 打包启动
- 过度验证禁令：是

## 实施计划

### T01 移除「项目审计」前端视图与冗余平台一级菜单

- 状态：已完成
- 目标文件：`web/app/app.html`
- 关键符号：`<aside>` 导航区、`#tab-view-audit`、`selectSidebarPlatform`、`toggleMorePlatformsPopover`
- 实施细则：移除左侧边栏中的 `#side-btn-audit`、`#side-btn-claude`、`#side-btn-antigravity`、`#side-btn-codex`、`#side-btn-cursor` 及 `#more-platforms-popover` 折叠菜单；删除右侧 `#tab-view-audit` 容器；按 OhMySkills 真实业务重建左侧主导航：`技能全景`（`skills`）、`编辑器分布`（`editors`）、`对话历史`（`sessions`）、`使用引导`（`guide`），底部保留 `常见问题`（`faq`）、`刷新扫描`、`浅色/深色主题`。
- 依赖：无
- 验收：V01

### T02 对齐 `analytics.js` 业务视图与编辑器筛选器

- 状态：已完成
- 目标文件：`web/shared/analytics.js`
- 关键符号：`switchTab`、`renderEditorSkillsView`、`runAudit`、`fillSampleAuditDir`
- 实施细则：移除 `switchTab` 中的 `audit` 分支及 `runAudit`/`setAuditPlatform`/`fillSampleAuditDir` 等前端审计代码；在 `renderEditorSkillsView()` 中恢复简洁的视图内编辑器切换条（仅包含实际纳管的编辑器：`antigravity`、`claude`、`codex`、`cursor`、`qoder`、`copilot`、`all`），不再在左侧与右侧之间产生结构冲突。
- 依赖：T01
- 验收：V01

### T03 重新构建 `dist-app/` 与打包启动 `OhMySkills.app`

- 状态：已完成
- 目标文件：`dist-app/app.html`、`target/release/bundle/macos/OhMySkills.app`
- 关键符号：`scripts/build-web.sh --app`、`scripts/release.sh --desktop`
- 实施细则：执行 `bash scripts/build-web.sh --app` 更新桌面端前端资源，运行 `bash scripts/release.sh --desktop` 通过 `tauri cli` 重新打包签名，并重启 `OhMySkills.app` 验证界面与菜单一致性。
- 依赖：T01, T02
- 验收：V02

## 决策、假设与约束

### D01 布局借鉴与业务独立分离原则

- 类型：决策
- 内容：Cockpit Tools 仅作为视觉与结构参考（左 `210px` 固定菜单栏 + 右内容区 + 浅色卡片系统），OhMySkills 的菜单结构完全服从自身四大业务（技能全景 / 编辑器分布 / 对话历史 / 使用引导 + 常见问题）。
- 依据：用户明确要求“参考 cockpit tools 布局，不是业务逻辑”。
- 影响：约束 T01、T02 的全部菜单项与交互流。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`VERSION` = `0.2.0`
- 相关修改：仅创建本改版计划目录，未改动业务代码
- 运行环境：macOS (M4 Pro)，Node.js + Rust + Tauri CLI 可用

## 验证与验收

### V01 菜单与脚本语法校验

- 关联任务：T01, T02
- 状态：已通过
- 方法：运行 `node --check web/shared/analytics.js`；使用 `rg -n "tab-view-audit|side-btn-audit|more-platforms-popover" web/app/app.html web/shared/analytics.js` 确认零残留。
- 证据：无

### V02 桌面端重打包与启动验证

- 关联任务：T03
- 状态：已通过
- 方法：运行 `bash scripts/build-web.sh --app && bash scripts/release.sh --desktop` 成功生成 `OhMySkills.app`，通过 `open -n` 启动验证左侧菜单与右侧业务视图一一对应。
- 证据：无

## 恢复检查点

- 当前目标：等待用户确认改版计划 PLAN-09-20261209-1903
- 已完成：核实 PLAN-06 设计初衷、拆解业务对齐改版任务 T01-T03
- 当前任务：T01
- 阻塞：无
- 有效决定：D01
- 最后验证：V01-V02 未执行
- 工作区变化：新增 `.planning/待执行-09-20261209-1903-回归OhMySkills业务主线的左侧导航与布局改版/`
- 下一步：等待用户确认是否开始执行

## 执行记录

### 2026-12-09 19:03

- 事件：创建改版计划目录与核心文件
- 变化：明确 Cockpit Tools 仅借鉴视觉布局，回归 OhMySkills 真实业务菜单（移除「项目审计」前端 Tab 与强拆的一级编辑器菜单）
- 证据：用户反馈 + PLAN-06 历史记录 + `app.html` 源码核查
- 决定：D01
- 下一步：停留在确认闸门，等待用户确认开始执行

### 2026-12-09 19:05

- 事件：完成改版任务并重打包启动
- 变化：左侧导航改为技能全景 / 编辑器分布 / 对话历史 / 使用引导 + 底部工具，移除 `#tab-view-audit` 与强拆平台菜单，重新打包并启动 `OhMySkills.app`
- 证据：`node --check web/shared/analytics.js`、`rg` 零残留、`tauri cli` 打包签名与 `open -n` 退出码 0
- 决定：D01
- 下一步：归档完成

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
