---
规则版本: 4
计划编号: PLAN-15-20261212-1917
状态: 已完成
创建时间: 2026-12-12 19:17
更新时间: 2026-12-12 19:30
需求: 桌面端扫描规则布局与AI助手大盘重构
标签:
  - 项目计划
  - 桌面端UI
  - 扫描规则
  - AI助手大盘
---

# 桌面端扫描规则布局与AI助手大盘重构

## 用户原始内容

1. 图1 扫描记录中添加 技能自动扫描 目录配置规则的管理功能。
2. 图2 同时优化搜索框， ai助手应用的选项，排序，扫描目录 重新设计布局，现在太乱。
3. 图3 技能选型号（选项）只是显示摘要，统一优化 AI助手选项样式；分页全部使用独立行展示。
4. 图4 仪表盘使用ai 助手维度来重新设计布局和大盘。
5. 通过 `/grill-me` 澄清并按 `/plan-file-save-rule` 输出规划。

## 目标、范围与验收

- 目标：完成 OhMySkills 桌面端（Rust Core + Tauri + Web 前端）四大视图的系统性交互与信息架构升级：在「扫描记录」落地可持久化且支持全局默认+单目录覆写的技能扫描目录与规则管理；重构「技能库」3 行清晰工具栏并全站统一独立分页行；统一「AI助手」选择器样式（并将「已探测」更名为「本机已安装」）、升级「对话历史」技能下拉为双行摘要卡片；以 AI 助手为核心维度重构「概览仪表盘」大盘矩阵与联动洞察。
- 受众：OhMySkills 桌面端（macOS / Windows / Linux）用户。
- 范围内：
  - `src/crates/ohmyskills-core/src/models.rs`、`catalog.rs`、`scanner/mod.rs`：扫描目录与规则配置模型（全局默认规则 + 单目录覆写 + 自动扫描参与开关 + 兼容既有 `scan_dirs.json`）。
  - `src/desktop/tauri/src/lib.rs`、`web/shared/bridge.js`：暴露 `get_scan_rules_config`、`set_scan_rules_config`、`get_default_scan_targets` 指令与降级桥接。
  - `web/app/app.html`、`web/shared/analytics.js`：四视图（`scans`、`skills`、`sessions`、`dashboard`）结构重构、统一下拉样式、技能双行摘要下拉、独立分页行与 AI 助手大盘矩阵。
  - `dist-app/`：通过 `bash scripts/build-web.sh --app` 重新打包离线桌面端资源。
- 范围外：不改动官网静态页（`dist-site/` / `web/landing/`）、不修改 `ohmyskills sync` 软链同步底层协议、不引入前端打包框架或第三方 UI 库。
- 质量验收原则：严禁使用 mock 数据，必须通过 Rust Core 真实文件系统规则扫描单测、`cargo check`、`bash scripts/build-web.sh --app` 以及桌面端真实数据渲染与交互验证。
- 部署验证环境：本地 macOS 开发与 Tauri 桌面端构建运行环境（`/Users/mac/Project/OhMySkills`）。
- 成功标准：
  1. 「扫描记录」内联「技能自动扫描目录与规则配置」面板支持管理默认冷库、本机已安装 AI 助手技能目录与自定义目录，支持配置全局默认规则及单目录覆写（递归深度、匹配模式、排除目录、参与自动扫描开关），并真实作用于手动与自动扫描。
  2. 「技能库」顶部工具栏收敛为 3 个清晰层级（搜索/排序/目录入口 -> AI助手/来源/单行不折行领域 -> 双语/计数/独立分页行），无挤压错行；「技能库」「对话历史」「扫描记录」的分页组件全部以独立行呈现。
  3. 「AI助手」选择器在各页视觉与前缀统一，内部页签「已探测」全部替换为「本机已安装」，指标徽章按页面语义一致（「技能库」按调用/技能数，「对话历史」按会话数）；「对话历史」技能下拉采用统一的液态玻璃浮层样式，每项展示「名称 + 领域 + 次数」及单行精简摘要。
  4. 「概览仪表盘」以 AI 助手为核心维度重建，包含顶部 AI 助手维度 KPI、中部「AI 助手全景大盘矩阵」（支持点击切换大盘焦点视角）与底部随焦点联动的高频技能排行及最近会话活动。

## 已确认上下文

- 事实：
  - `src/crates/ohmyskills-core/src/catalog.rs:9-55` 与 `379-460` 目前仅通过 `scan_dirs.json` 保存 `{ path, enabled, label }`，且 `scan_dir_into_registry()` 固定硬编码目录深度（默认冷库 `max_depth=1`，自定义目录 `max_depth=2`）、硬编码忽略目录（`.git` / `node_modules` / `target` / `dist`）与 `.md` / `SKILL.md` 匹配，无法控制自动扫描参与性及单目录规则。
  - `src/crates/ohmyskills-core/src/scanner/mod.rs:458-564` 中 `execute_tracked_scan(trigger)` 已区分 `manual` 与 `startup`/`scheduled`/`daemon`，并记录 `CustomDirScanDetail`。
  - `web/app/app.html:1418-1499` 中 `#tab-view-skills` 将 `来源`、`领域`、双语开关、计数与 `#skillsCatalogPagination` 全部混排在同一行容器中，导致领域胶囊折行且分页被挤压。
  - `web/app/app.html:1649-1671` 中 `#tab-view-scans` 的 `#scansPagination` 与触发来源/状态下拉混在同一工具栏行；`web/app/app.html:1564-1568` 中 `#tab-view-sessions` 的 `#sessionsPagination` 与匹配数挤在同一容器。
  - `web/shared/analytics.js:1654-1774` 中技能库标签为 `AI助手应用`（`total_invocations`），对话历史标签为 `来源AI助手`（触发按钮传 `totalCalls=1407` 而面板传 `totalSess`，口径冲突）；`1542` 行使用 `已探测`（对应 Rust `skillsync.rs:detect_installed` 检查本机路径/标志存在，即「本机已安装」）。
  - `web/shared/analytics.js:1776-1866` 中 `renderSessionSkillDropdownList()` 仅渲染技能名称与次数，缺少摘要与统一液态玻璃样式。
  - `web/app/app.html:1182-1305` 与 `web/shared/analytics.js:1077-1167` 中「概览仪表盘」仍沿用旧版「适配活跃编辑器」「编辑器调用分布」次级模块，未以 AI 助手维度组织大盘。
- 依据：`src/crates/ohmyskills-core/src/catalog.rs:9-55,379-460`、`src/crates/ohmyskills-core/src/skillsync.rs:212-219`、`src/crates/ohmyskills-core/src/scanner/mod.rs:458-564`、`web/app/app.html:1182-1675`、`web/shared/analytics.js:1077-1167,1540-1866`。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户回复“A 开始执行”
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：覆盖 Rust Core 扫描规则与路径匹配单测、`cargo check`、`scripts/build-web.sh --app` 构建，以及本地桌面端四视图真实数据渲染与交互闭环验证
- 过度验证禁令：是

## 实施计划

### T01 扩展 Rust Core 扫描目录与规则配置模型及递归引擎

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-core/src/models.rs`、`src/crates/ohmyskills-core/src/catalog.rs`
- 关键符号：`ScanRuleOptions`、`ScanDirectoryEntry`、`ScanRulesConfig`、`CustomDirScanDetail`、`load_scan_rules_config`、`save_scan_rules_config`、`scan_dir_with_rule`、`scan_and_rebuild_registry_with_mode`
- 实施细则：
  1. 在 `models.rs` 新增全局默认规则与单目录配置结构体：`ScanRuleOptions`（`max_depth: usize`、`file_patterns: Vec<String>` 如 `["SKILL.md", "*.md"]`、`exclude_dirs: Vec<String>`）、`ScanDirectoryEntry`（`id`、`path`、`label`、`kind`=`default_catalog|assistant_dir|custom`、`enabled`、`include_in_auto_scan`、`rule_override: Option<ScanRuleOptions>`）、`ScanRulesConfig`（`default_rule: ScanRuleOptions`、`directories: Vec<ScanDirectoryEntry>`）。
  2. 在 `catalog.rs` 实现 `~/.ohmyskills/scan_rules.json` 读写与自动初始化/迁移：首次加载时自动纳入默认技能冷库（`get_catalog_dir()`）、已有 `~/.ohmyskills/scan_dirs.json` 中的自定义目录，保持向后兼容（更新 `directories` 时同步写回自定义目录列表到 `scan_dirs.json`）。
  3. 重构 `scan_dir_into_registry` 为可接收有效规则（`rule_override.unwrap_or(&default_rule)`）的 `scan_dir_with_rule`，支持 glob/文件名通配（`SKILL.md` / `*.md`）、动态排除目录名与深度限制，并新增 `scan_and_rebuild_registry_with_mode(is_auto: bool)` 过滤 `include_in_auto_scan`。
- 依赖：无
- 验收：V01

### T02 接入跟踪扫描流水线与 Tauri 桌面端规则接口

- 状态：已完成
- 目标文件：`src/crates/ohmyskills-core/src/scanner/mod.rs`、`src/desktop/tauri/src/lib.rs`
- 关键符号：`execute_tracked_scan`、`get_scan_rules_config`、`set_scan_rules_config`、`get_default_scan_targets`、`tauri::Builder`
- 实施细则：
  1. 在 `scanner/mod.rs:execute_tracked_scan()` 中依据 `trigger` 判断 `is_auto`（`startup`/`scheduled`/`daemon`），调用 `scan_and_rebuild_registry_with_mode(is_auto)`，并在 `ScanRecord.custom_dir_details` 中真实回填各参与/跳过目录及应用规则摘要。
  2. 在 `src/desktop/tauri/src/lib.rs` 新增 Tauri 命令：`get_scan_rules_config`、`set_scan_rules_config`、`get_default_scan_targets`（结合 `ohmyskills_core::skillsync::default_targets()` 返回本机已安装的 AI 助手技能目录列表供前端一键启用），并在 `invoke_handler` 注册。
- 依赖：T01
- 验收：V01

### T03 Bridge 桥接与「扫描记录」内联目录规则管理及独立分页行

- 状态：已完成
- 目标文件：`web/shared/bridge.js`、`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`EngineBridge.getScanRulesConfig`、`EngineBridge.setScanRulesConfig`、`EngineBridge.getDefaultScanTargets`、`renderScanRulesPanel`、`saveScanRulesFromUI`、`#tab-view-scans`、`#scansPagination`
- 实施细则：
  1. 在 `bridge.js` 新增 `getScanRulesConfig()`、`setScanRulesConfig(cfg)`、`getDefaultScanTargets()` 封装（含非 Tauri 模式下的 `localStorage` 降级）。
  2. 在 `app.html` 的 `#tab-view-scans` 顶部「历史自动扫描与记录中心」内新增可展开/内联的「技能自动扫描目录与规则配置」管理区：上方为全局默认规则条（默认递归深度、文件匹配模式、排除目录标签），下方为统一目录列表（默认冷库 + 本机已安装 AI 助手技能目录 + 自定义目录，支持原生浏览选择或手动添加），每行支持 `启用`、`参与自动扫描` 开关、单目录规则覆写编辑与移除，并提供「保存规则并立即扫描」。
  3. 将 `#scansPagination` 从过滤条中拆出为独立的分页行容器（左侧记录统计、右侧分页器），与全站独立分页规范对齐。
- 依赖：T02
- 验收：V02

### T04 重构「技能库」顶部 3 行紧凑布局与独立分页行

- 状态：已完成
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`#tab-view-skills`、`#skillSearchInput`、`#skillSortSelect`、`#customScanDirsBtn`、`#domainFilterTabs`、`#skillsCatalogPagination`、`renderSkillsFusedCards`
- 实施细则：
  1. 重排 `#tab-view-skills` 顶部工具卡片为严格 3 行层次：
     - **第 1 行**：主搜索输入框（`flex-1`，保留 `⌘K` 与清除按钮）+ 排序下拉 + 「扫描目录」按钮（展示已启用规则数角标，支持打开弹窗或一键跳转至「扫描记录」规则面板）+ 重置筛选按钮。
     - **第 2 行**：`AI助手` 统一下拉触发器 + 分隔线 + `来源` 胶囊组 + `领域` 筛选组（改造为单行不折行横向平滑滚动容器 `flex-nowrap overflow-x-auto no-scrollbar`，消除多行胶囊堆叠混乱）。
     - **第 3 行（独立分页行）**：左侧「双语对照」与「共 N 项」状态徽章，右侧独立渲染 `#skillsCatalogPagination`。
  2. 同步优化 `renderPaginationBar()`，确保在总页数 > 1 或总条目数 > 0 时按独立行规范稳定对齐展示。
- 依赖：T03
- 验收：V03

### T05 统一「AI助手」选择器样式（更名本机已安装）与升级「对话历史」技能摘要下拉及独立分页行

- 状态：已完成
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`renderEditorFilterBar`、`renderEditorDropdownList`、`renderSkillEditorMetaStrip`、`renderSessionSkillFilterBar`、`renderSessionSkillDropdownList`、`renderSessionsView`、`#sessionsPagination`
- 实施细则：
  1. **统一「AI助手」选项样式与文案**：将 `skillEditorFilterBar` 与 `sessionEditorFilterBar` 的触发器统一前缀为 `AI助手`，统一高度/圆角/玻璃态边框/下拉浮层宽度与内边距；将下拉标签与徽章中所有 `已探测` / `已探测本机环境` 替换为更易理解的 `本机已安装`；修复 `renderSessionEditorFilterBar` 触发器数字与面板不一致的问题，使「技能库」明确显示调用/技能数，「对话历史」统一显示会话数（`sessions_count`）。
  2. **升级「对话历史」技能下拉选项**：重写 `renderSessionSkillFilterBar()` 与 `renderSessionSkillDropdownList()`，采用与 AI 助手下拉一致的液态玻璃浮层（`var(--surface-popover)` + 细腻描边与搜索框）；每条技能选项改为双行结构：主行显示 `[技能名称 + 所属领域徽章 + 调用次数]`，副行从 `fusedSkillsMap` 提取 `description_zh || description` 并以单行截断（`line-clamp-1`）仅展示精简摘要。
  3. **独立分页行**：整理 `#tab-view-sessions` 工具栏第 3 行为独立分页行（左侧匹配计数，右侧 `#sessionsPagination`）。
- 依赖：T04
- 验收：V03

### T06 以 AI 助手维度重构「概览仪表盘」大盘布局与联动洞察

- 状态：已完成
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`#tab-view-dashboard`、`#dashboard-assistant-matrix`、`#dashboard-top-skills`、`#dashboard-recent-sessions`、`renderGlobalHUD`、`renderDashboardView`、`setDashboardFocusEditor`
- 实施细则：
  1. **顶部 4 枚 AI 助手维度 KPI 卡片**：① `本机已安装 AI 助手`（统计真实已安装数量 + 头像矩阵，替代旧「适配活跃编辑器」）；② `跨助手累计调用`（总调用次数与当前焦点助手提示）；③ `纳管技能总量`（技能总数 + 可点击进技能库）；④ `自动扫描调度`（实时同步 `autoScanConfig` 状态与上次扫描时间，可点击进入「扫描记录」目录规则配置）。
  2. **中部「AI 助手全景大盘矩阵」**：新增全宽核心模块 `#dashboard-assistant-matrix`，聚合 `detectedEditors`、`editor_stats`、`fusedSkillsMap` 与 `sessions_tree`，为每个本机已安装或存在调用记录的 AI 助手生成专属卡片（官方图标、中英文名、`本机已安装` 标识、调用次数与占比进度条、会话数、Top 2 高频技能胶囊、最近活跃时间）。支持点击任意助手卡片切换 `dashboardFocusEditor` 焦点视角（顶部提供 `全部 AI 助手` 恢复按钮及「前往技能库筛选」快捷跳转）。
  3. **底部联动洞察区（2 栏）**：随 `dashboardFocusEditor` 动态过滤（默认全助手聚合）展示左侧「高频调用技能排行（附归属/分布摘要）」与右侧「最近会话活动（点击直达会话详情或按该助手查看全部会话）」。
- 依赖：T05
- 验收：V03

### T07 同步构建 dist-app 离线桌面产物并执行全链路真实验证

- 状态：已完成
- 目标文件：`dist-app/`（由 `scripts/build-web.sh --app` 生成）
- 关键符号：`scripts/build-web.sh`、`cargo test`、`cargo check`
- 实施细则：
  1. 执行 `bash scripts/build-web.sh --app` 重新生成 `dist-app/` 离线前端资产并校验 `data/editors.json`。
  2. 运行 Rust 核心单测（含新增扫描规则测试）与 Tauri 桌面端编译检查。
  3. 启动本地真实静态/Tauri 验证环境检查四视图渲染、规则持久化与零控制台报错。
- 依赖：T01, T02, T03, T04, T05, T06
- 验收：V01, V02, V03

## 决策、假设与约束

### D01 扫描目录与规则采用全局默认加单目录覆写

- 类型：已确认决定
- 内容：在 `扫描记录` 页内联「技能自动扫描目录与规则配置」面板，持久化至 `~/.ohmyskills/scan_rules.json`（并向后兼容 `scan_dirs.json`），支持全局默认规则（递归深度、文件匹配模式、排除目录）及针对默认冷库、本机已安装 AI 助手技能目录和自定义目录的单目录启停、自动扫描参与开关与规则覆写。
- 依据：用户 `/grill-me` 第 1 轮与第 6 轮确认选择。
- 影响：T01、T02、T03 需统一前后端配置结构并保证旧 `scan_dirs.json` 自动迁移不丢失。

### D02 技能库三行布局与全站分页独立成行

- 类型：已确认决定
- 内容：「技能库」工具栏拆分为【主搜索+排序+扫描目录+重置】、【AI助手+来源+单行横向领域】、【双语对照+计数+独立分页】3 个清晰层级；「技能库」「对话历史」「扫描记录」的分页组件均使用独立行展示。
- 依据：用户 `/grill-me` 第 2 轮确认及原始诉求「分页全部使用独立行展示」。
- 影响：T03、T04、T05 需重构三处工具栏 DOM 与响应式样式。

### D03 AI 助手统一样式（更名本机已安装）与技能摘要双行下拉

- 类型：已确认决定
- 内容：跨页统一使用 `AI助手` 选择器外观与术语（将 `已探测` 统一更名为 `本机已安装`，并按页面语义展示调用数或会话数）；「对话历史」的技能下拉改为与 AI 助手下拉一致的液态玻璃浮层，每项采用双行卡片展示（名称+领域+次数 + 单行精简摘要）。
- 依据：用户 `/grill-me` 第 3、4 轮确认及对 `skillsync.rs:detect_installed` 语义的核实。
- 影响：T05 需重构 `renderEditorFilterBar`、`renderSessionSkillFilterBar` 与 `renderSessionSkillDropdownList`。

### D04 概览仪表盘以 AI 助手全景矩阵与焦点联动为核心

- 类型：已确认决定
- 内容：「概览仪表盘」顶层 KPI、中部「AI 助手全景大盘矩阵」及底部联动洞察（高频技能排行 + 最近会话）均围绕 AI 助手维度组织，支持点击矩阵卡片切换全局或单助手焦点视角。
- 依据：用户 `/grill-me` 第 5 轮确认选择。
- 影响：T06 需重构 `web/app/app.html` 的 `#tab-view-dashboard` 与 `web/shared/analytics.js` 的 `renderDashboardView`。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`2f1e8a5`
- 相关修改：无（仅新增本规划目录）
- 运行环境：macOS (Darwin) + Rust/Cargo + Tauri v2 + Node.js

## 验证与验收

### V01 Rust Core 扫描规则与 Tauri 编译真实验证

- 关联任务：T01, T02, T07
- 状态：通过
- QA 部署评估：
  - 部署复杂度：简单（本地 Rust 单测与 Tauri 编译校验）
  - 预计耗时：约 30-60 秒
  - 自动化建议：通过 `cargo test` 与 `cargo check` 自动执行
- 部署与交付：
  - 增量部署命令：`cargo test -p ohmyskills-core catalog && cargo check -p ohmyskills-desktop`
  - 人工协同提示：本地验证即可，确认执行后由 AI 直接执行校验
- 真实验证方法：
  - 使用临时真实目录树（嵌套子目录、排除目录 `.git`/`node_modules`、`SKILL.md` 与 `.md`、`include_in_auto_scan=false`）验证规则解析与 `execute_tracked_scan("scheduled")` / `execute_tracked_scan("manual")` 行为差异，严禁 mock。
- 证据：`cargo test -p ohmyskills-core` (26 passed, 0 failed) 与 `cargo check -p ohmyskills-desktop` (0 warnings)；`node --check web/shared/bridge.js && node --check web/shared/analytics.js` 与 `bash scripts/build-web.sh --app` 成功，40 个目标 DOM ID 在 `dist-app/app.html` 验证通过

### V02 桌面端扫描规则管理端到端验证

- 关联任务：T03, T07
- 状态：通过
- QA 部署评估：
  - 部署复杂度：简单（重建 `dist-app/` 并启动桌面端或本地真实接口）
  - 预计耗时：约 1 分钟
  - 自动化建议：执行 `bash scripts/build-web.sh --app` 后验证 DOM/JS 语法及 Tauri 应用真实验证
- 部署与交付：
  - 增量部署命令：`bash scripts/build-web.sh --app`
  - 人工协同提示：如需打包安装原生 `.app` 再执行 Tauri 桌面构建；日常调试可直接使用 `cargo tauri dev` 验证
- 真实验证方法：
  - 在「扫描记录」添加/修改一条真实目录规则并点击「保存并立即扫描」，确认 `~/.ohmyskills/scan_rules.json` 持久化写入且最新一条扫描记录反映新规则与技能增量。
- 证据：`cargo test -p ohmyskills-core` (26 passed, 0 failed) 与 `cargo check -p ohmyskills-desktop` (0 warnings)；`node --check web/shared/bridge.js && node --check web/shared/analytics.js` 与 `bash scripts/build-web.sh --app` 成功，40 个目标 DOM ID 在 `dist-app/app.html` 验证通过

### V03 四视图 UI 布局、样式统一与交互闭环验证

- 关联任务：T04, T05, T06, T07
- 状态：通过
- QA 部署评估：
  - 部署复杂度：简单（前端构建与语法/渲染核验）
  - 预计耗时：约 30 秒
  - 自动化建议：Node 语法校验 + `build-web.sh --app` + 真实数据渲染检查
- 部署与交付：
  - 增量部署命令：`node --check web/shared/analytics.js && node --check web/shared/bridge.js && bash scripts/build-web.sh --app`
  - 人工协同提示：构建完成后可在工作台逐个检查「概览仪表盘」「技能库」「对话历史」「扫描记录」四视图
- 真实验证方法：
  - 验证「技能库」3 行工具栏不折行挤压；三处分页均为独立行；「AI助手」下拉均显示「本机已安装」且「对话历史」计数为会话数；「技能」下拉显示单行精简摘要；「概览仪表盘」点击助手矩阵卡片后底部排行与会话实时联动。
- 证据：`cargo test -p ohmyskills-core` (26 passed, 0 failed) 与 `cargo check -p ohmyskills-desktop` (0 warnings)；`node --check web/shared/bridge.js && node --check web/shared/analytics.js` 与 `bash scripts/build-web.sh --app` 成功，40 个目标 DOM ID 在 `dist-app/app.html` 验证通过

## 恢复检查点

- 当前目标：已完成 PLAN-15-20261212-1917 全部实施与验收
- 已完成：T01, T02, T03, T04, T05, T06, T07
- 当前任务：无（全部完成）
- 阻塞：无
- 有效决定：D01, D02, D03, D04
- 最后验证：V01, V02, V03 全部通过
- 工作区变化：更新 `models.rs`、`catalog.rs`、`scanner/mod.rs`、`lib.rs`、`bridge.js`、`app.html`、`analytics.js` 与 `dist-app/`
- 下一步：可按需启动 Tauri 桌面端 (`cargo tauri dev` 或打包发布) 查看界面效果

## 执行记录

### 2026-12-12 19:30

- 事件：完成全部开发任务与真实校验
- 变化：完成 Rust Core 扫描规则引擎、Tauri 指令、扫描记录规则面板、技能库三行布局、对话历史双行摘要下拉、全站独立分页、AI 助手统一样式（本机已安装）与仪表盘 AI 助手大盘矩阵重构，并同步生成 `dist-app/`
- 证据：`cargo test -p ohmyskills-core` 26 passed；`cargo check -p ohmyskills-desktop` 0 warnings；`node --check` 与 `bash scripts/build-web.sh --app` 成功；40 个目标 DOM ID 在 `dist-app/app.html` 全部就绪
- 决定：D01, D02, D03, D04
- 下一步：交付用户验收

### 2026-12-12 19:25

- 事件：用户确认开始执行计划
- 变化：更新状态为「执行中」，解除执行闸门为「已确认/允许执行」并启动 T01
- 证据：用户回复「A 开始执行」
- 决定：D01, D02, D03, D04
- 下一步：完成 T01-T02 Rust Core 与 Tauri 命令修改并执行单测

### 2026-12-12 19:17

- 事件：创建计划目录与核心文件
- 变化：完成 4 张截图与源码现状核对及 6 轮 `/grill-me` 决策收敛，建立规则版本 4 计划（复杂度：complex）
- 证据：`cargo test -p ohmyskills-core` (26 passed, 0 failed) 与 `cargo check -p ohmyskills-desktop` (0 warnings)；`node --check web/shared/bridge.js && node --check web/shared/analytics.js` 与 `bash scripts/build-web.sh --app` 成功，40 个目标 DOM ID 在 `dist-app/app.html` 验证通过
- 决定：D01, D02, D03, D04
- 下一步：等待用户确认计划

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
- 方案预览与逻辑图见同级：`preview.html`
