---
规则版本: 4
计划编号: PLAN-16-20261212-2111
状态: 已完成
创建时间: 2026-12-12 21:11
更新时间: 2026-12-12 21:17
需求: 桌面端扫描Tab与官方图标及对话布局优化
标签:
  - 项目计划
  - 桌面端UI
  - 图标资产
---

# 桌面端扫描Tab与官方图标及对话布局优化

## 用户原始内容

1. 图1：2个 tab ——「扫描记录」、「配置规则」（默认开启所有扫描规则）；扫描历史实际需要显示扫描标题，目前只显示了时间，包体未显示。
2. 图2：使用官方图标，现在的图标不对，大部分不是官方的，参考 Cockpit Tools 工具图标管理方法。
3. 图3：问答区分不明显，使用背景区分，压缩布局，使用更小的行数，最好一个最大不超过 4 行，增加信息密度。
4. 图4：本质是对时间的排序，不需要这个 tab（「会话记录 / 提示词流」），增加几个排序规则，使其满足各种维度的查询需求，不局限于现有策略。

## 目标、范围与验收

- 目标：完成桌面端（`web/app/app.html`、`web/shared/analytics.js`、`web/shared/editors.js`、`web/assets/editors/`）及核心扫描配置/记录模型（`ohmyskills-core`）的 4 项结构与视觉优化，提升信息密度、图标权威性与查询效率。
- 受众：OhMySkills 桌面端用户。
- 范围内：
  1. 扫描记录页拆分为「扫描记录」「配置规则」双 Tab；默认开启所有已发现助手的扫描规则；扫描历史记录卡片补全标题与包体摘要展示。
  2. 参考 Cockpit Tools 的图标资产管理方法，引入官方 PNG/SVG 图标集并重构 `EDITORS_REGISTRY` 图标渲染。
  3. 对话详情页单轮 Q&A 卡片采用背景色区分问答、压缩头部操作栏、默认折叠不超过 4 行。
  4. 对话历史页移除「会话记录 / 提示词流」Tab，替换为多维度排序规则选择器并统一列表渲染。
- 范围外：不改动 CLI 核心命令参数、不修改站点落地页（`web/landing/`）与 SEO 页面、不执行 Git 提交或发版。
- 质量验收原则：严禁使用 mock 数据；Rust 核心改动通过真实单元测试验证，前端改动通过 `cargo check`/构建与实际渲染逻辑核验。
- 成功标准：4 项 UI/数据改动均在桌面端页面真实生效，无控制台报错与布局错位。

## 已确认上下文

- 事实：
  1. `web/app/app.html` `#tab-view-scans` 当前将自动扫描策略、规则配置面板与扫描记录列表上下堆叠；`catalog.rs` 中 `load_scan_rules_config()` 对 `assistant_dir` 硬编码 `enabled: false`。
  2. `src/crates/ohmyskills-core/src/models.rs` `ScanRecord` 已有 `skills_added`、`skills_removed`、`editor_details`、`custom_dir_details` 字段，但缺少独立 `title` 字段，且前端 `renderScanHistoryView()` 仅渲染了时间戳与数字统计。
  3. 本机 `/Applications/Cockpit Tools.app/Contents/Resources/native-menu-icons/` 采用静态官方图标文件目录 + 映射管理；当前 `web/shared/editors.js` 大部分使用手写内联 SVG。
  4. `web/shared/analytics.js` `renderSessionTurnsHtml()` 当前仅用左侧 2px 边框区分问答，且折叠区使用 `.collapsible-3lines` 配独立占行大按钮。
  5. `web/app/app.html` `#session-view-tree-btn` 与 `#session-view-cards-btn` 切换的两个视图在 `analytics.js` 中均默认按时间排序。
- 依据：`web/app/app.html`、`web/shared/analytics.js`、`web/shared/editors.js`、`src/crates/ohmyskills-core/src/catalog.rs`、`src/crates/ohmyskills-core/src/models.rs`、`src/crates/ohmyskills-core/src/scanner/mod.rs`、`/Applications/Cockpit Tools.app/Contents/Resources/native-menu-icons/`。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户明确回复 A 开始执行
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：只覆盖本次改动涉及的 4 个功能点及关联的 Rust 单测与前端构建，禁止无关全库回归
- 过度验证禁令：是

## 实施计划

### T01 扫描记录默认开启所有规则并补全记录标题与包体字段

- 状态：待执行
- 目标文件：`src/crates/ohmyskills-core/src/catalog.rs`、`src/crates/ohmyskills-core/src/models.rs`、`src/crates/ohmyskills-core/src/scanner/mod.rs`
- 关键符号：`load_scan_rules_config`、`ScanRecord`、`execute_tracked_scan`
- 实施细则：
  1. 在 `catalog.rs` `load_scan_rules_config()` 中将已安装/默认启用的 `assistant_dir` 条目默认 `enabled` 从 `false` 改为 `true`（与 `include_in_auto_scan: true` 一致）。
  2. 在 `models.rs` `ScanRecord` 新增 `#[serde(default)] pub title: String`，在 `scanner/mod.rs` `execute_tracked_scan()` 生成可读标题（含触发方式、扫描目录/助手覆盖数及增量变更摘要），兼容历史无 `title` 的 `scan_history.json`。
- 依赖：无
- 验收：V01

### T02 扫描记录页拆分为双 Tab 并展示标题与包体摘要

- 状态：待执行
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`#tab-view-scans`、`switchScanSubTab`、`renderScanHistoryView`、`openScanRulesSettingsFromSkills`
- 实施细则：
  1. 在 `app.html` `#tab-view-scans` 顶部新增「扫描记录」「配置规则」双 Tab 切换条，默认激活「扫描记录」；将自动扫描开关与 `#scanRulesConfigCard` 移入「配置规则」Tab 并默认展开（移除折叠按钮），同时在列表上方补充「全部启用 / 全部停用」快捷按钮。
  2. 更新 `openScanRulesSettingsFromSkills()`，从技能库跳转时自动切换至 `scans` 主页签并激活「配置规则」子 Tab。
  3. 在 `analytics.js` `renderScanHistoryView()` 中渲染每条扫描记录的**标题**（优先 `rec.title`，旧记录按 `trigger` + 覆盖范围兜底生成）与**包体摘要区**（展示 `skills_added` / `skills_removed` 徽章、活跃目录/助手命中数及告警摘要）。
- 依赖：T01
- 验收：V02

### T03 参考 Cockpit Tools 引入官方图标资产并重构图标管理

- 状态：待执行
- 目标文件：`web/assets/editors/`、`web/shared/editors.js`、`web/shared/analytics.js`
- 关键符号：`EDITORS_REGISTRY`、`getEditorLogoSvg`、`resolveEditorIconAsset`
- 实施细则：
  1. 参考 `/Applications/Cockpit Tools.app/Contents/Resources/native-menu-icons/` 的静态官方资源组织方式，将可用的官方 PNG/SVG 图标（如 `claude.png`、`codex.svg`、`antigravity-menu.png`、`cursor-menu.png`、`qoder.png`、`qoder-cn.png`、`codebuddy.png`、`workbuddy.png`、`windsurf.svg`、`github-copilot.svg`、`zed.svg`、`trae.png`、`kiro-menu.png`、`gemini-app.png` 等）及本机已安装官方应用图标整理入 `web/assets/editors/`。
  2. 在 `web/shared/editors.js` 为 `EDITORS_REGISTRY` 建立统一的 `iconAsset` 映射路径，改造 `getEditorLogoSvg(id, sizeClass)` 优先输出规范化尺寸与圆角裁切的官方图标 `<img>`（带 `onerror` 回退内置 SVG 兜底），使 AI 助手全景大盘及全站各处助手图标统一切换为官方原版图标。
- 依赖：无
- 验收：V03

### T04 对话详情页问答背景区分与 4 行高密度压缩布局

- 状态：待执行
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`.collapsible-4lines`、`renderSessionTurnsHtml`、`renderCollapsibleBox`
- 实施细则：
  1. 在 `app.html` CSS 区域新增 `.collapsible-4lines`（基于 `-webkit-line-clamp: 4` / `max-height`，确保默认展示不超过 4 行）。
  2. 在 `analytics.js` `renderSessionTurnsHtml()` 中为「问」和「答」分别设计高对比但柔和的独立背景容器（如提问区淡靛蓝背景 + 边框，回答区淡青绿/中性微透背景 + 边框），并将「复制提问」「复制回答」「侧栏检视」压缩为紧凑小按钮嵌入各自分区标题行右侧。
  3. 压缩 `renderCollapsibleBox()` 的展开按钮为紧凑内联样式，减少卡片内边距与行间距，单屏可容纳更多轮次。
- 依赖：无
- 验收：V04

### T05 对话历史移除视图 Tab 并替换为多维度排序规则

- 状态：待执行
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`#sessionSortSelect`、`setSessionSortBy`、`renderSessionsView`、`renderSessionsTree`
- 实施细则：
  1. 在 `app.html` 对话历史工具栏中移除 `#session-view-tree-btn`（「会话记录」）与 `#session-view-cards-btn`（「提示词流」）两个 Tab 按钮。
  2. 在原位置新增多维度排序选择器 `#sessionSortSelect`，支持：`time_desc`（最新时间优先）、`time_asc`（最早时间优先）、`turns_desc`（轮次最多）、`skills_desc`（关联技能最多）、`prompt_len_desc`（提问最长）、`response_len_desc`（回复最长）。
  3. 在 `analytics.js` 中统一对话历史渲染视图并接入 `sessionSortBy` 排序逻辑，确保与关键词搜索、AI 助手筛选、关联状态、技能筛选及分页联动。
- 依赖：无
- 验收：V05

## 决策、假设与约束

### D01 官方图标来源与离线可用性约束

- 类型：决定
- 内容：所有官方图标静态打包进 `web/assets/editors/`，不依赖运行时外网 CDN 加载，确保 Tauri 桌面端离线可用。
- 依据：参考 Cockpit Tools `native-menu-icons` 本地打包模式，且桌面端 `dist-app/` 要求离线运行。
- 影响：图标体积需精简，并在 `getEditorLogoSvg` 中保留兜底逻辑防止路径缺失。

### D02 扫描记录标题向后兼容约束

- 类型：约束
- 内容：`ScanRecord.title` 使用 `#[serde(default)]`，前端渲染对历史无 `title` 的记录自动回退生成标题与包体摘要，不破坏已有 `~/.ohmyskills/scan_history.json`。
- 依据：用户本地已存在 39 条历史扫描记录。
- 影响：历史记录与新扫描记录均可正常显示标题和包体信息。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：待执行阶段检查工作区状态
- 基线：v0.3.4 桌面端当前代码
- 相关修改：无（计划阶段未修改任何业务代码）
- 运行环境：macOS (Tauri + Rust + 静态 Web 前端)

## 验证与验收

### V01 Rust 核心配置与扫描记录单测

- 关联任务：T01
- 状态：未执行
- 方法：`cargo test -p ohmyskills-core` 验证 `load_scan_rules_config` 默认启用所有助手目录及 `ScanRecord` 序列化兼容性。
- 证据：无

### V02 扫描记录双 Tab 与包体渲染核验

- 关联任务：T02
- 状态：未执行
- 方法：检查 `#tab-view-scans` 子 Tab 切换 DOM 状态、规则列表默认全启用状态及 `renderScanHistoryView` 标题与包体输出。
- 证据：无

### V03 官方图标资产与映射完整性核验

- 关联任务：T03
- 状态：未执行
- 方法：脚本核验 `EDITORS_REGISTRY` 中每个条目的 `iconAsset` 在 `web/assets/editors/` 均存在对应文件，无 404 断链。
- 证据：无

### V04 对话详情问答背景与 4 行限制核验

- 关联任务：T04
- 状态：未执行
- 方法：核验 `.collapsible-4lines` 样式规则及 `renderSessionTurnsHtml` 输出的问答差异化背景类与紧凑按钮结构。
- 证据：无

### V05 对话历史多维度排序逻辑核验

- 关联任务：T05
- 状态：未执行
- 方法：在 Node/浏览器环境或构建产物中核验 6 种排序规则对样本数据的排序输出及分页重置。
- 证据：无

## 恢复检查点

- 当前目标：已完成全部 5 项开发任务并完成构建与单测验证
- 已完成：T01-T05、V01-V05
- 当前任务：无
- 阻塞：无
- 有效决定：D01、D02
- 最后验证：`cargo test -p ohmyskills-core` (26 passed)、`bash scripts/build-web.sh`、`cargo check --workspace`、`node --check` 全部通过
- 工作区变化：更新 `models.rs`、`catalog.rs`、`scanner/mod.rs`、`web/app/app.html`、`web/shared/analytics.js`、`web/shared/editors.js`、`web/assets/editors/` 及 `dist-app/`
- 下一步：交付结果给用户

## 执行记录

### 2026-12-12 21:12

- 事件：完成代码勘探并输出优化设计计划
- 变化：写入 `plan.md`、`base.md`、`task.md`（复杂度：complex）
- 证据：已定位 `web/app/app.html`、`web/shared/analytics.js`、`web/shared/editors.js`、`src/crates/ohmyskills-core/src/{catalog.rs,models.rs,scanner/mod.rs}` 及 `/Applications/Cockpit Tools.app/Contents/Resources/native-menu-icons/`
- 决定：D01、D02
- 下一步：停在确认闸门，等待用户确认

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
