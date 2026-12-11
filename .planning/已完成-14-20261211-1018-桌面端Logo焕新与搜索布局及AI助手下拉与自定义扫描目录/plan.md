---
规则版本: 4
计划编号: PLAN-14-20261211-1018
状态: 已完成
创建时间: 2026-12-11 10:18
更新时间: 2026-12-11 10:42
需求: 桌面端Logo焕新与搜索布局及AI助手下拉与自定义扫描目录
标签:
  - 项目计划
  - 桌面端UI
  - 图标与品牌
  - 扫描配置
---

# 桌面端Logo焕新与搜索布局及AI助手下拉与自定义扫描目录

## 用户原始内容

1. 图1 更换为新的logo（当前 Dock / 应用图标仍为旧版深蓝闪电图标，需统一替换为新版黑底荧光绿圆环星芒 Logo）。
2. 图2 优化搜索布局（收紧技能库顶部筛选卡片的垂直空间占用，提升信息密度与视觉层次）。
3. AI助手平台使用下拉列表（设计样式），修复当前存在的问题：部分平台没有图标（显示默认 `+` 圆圈）、图标不对（如重复出现两个 `Qoder` 或图标错配）、国产平台缺失、缺少英文名称与双语切换支持。
4. 添加自定义扫描目录入口（支持用户添加/移除本机自定义技能扫描目录并在全量扫描时生效）。
5. 设计实现计划。

## 目标、范围与验收

- 目标：完成 OhMySkills 桌面端（Tauri + Web 前端 + Rust Core）四项体验升级：统一新版品牌应用图标、重构技能库搜索与筛选区紧凑布局、将 AI 助手平台筛选改造为支持分组/搜索/双语/完整图标的高颜值下拉列表、新增持久化自定义扫描目录入口。
- 受众：OhMySkills 桌面端用户（macOS / Windows / Linux）。
- 范围内：
  - `src/desktop/tauri/icons/*` 应用图标资产全量替换（基于 `web/assets/favicon.svg`）。
  - `data/editors.json`、`web/shared/editors.js`、`web/shared/i18n.js` 平台元数据、图标补全、国产平台补充与双语名称支持。
  - `web/app/app.html`、`web/shared/analytics.js` 搜索布局重构与 AI 助手平台下拉选择器样式及交互实现。
  - `src/crates/ohmyskills-core/src/catalog.rs`、`src/desktop/tauri/src/lib.rs`、`web/shared/bridge.js` 自定义扫描目录持久化与扫描接入。
  - `scripts/build-web.sh --app` 重新生成 `dist-app/` 离线桌面端产物。
- 范围外：不重构会话列表 Tab、不更改 `ohmyskills sync` 底层同步协议、不改动 Cloudflare 官网推广页（`dist-site/`）。
- 质量验收原则：严禁使用 mock 数据，必须通过 `cargo check` / `cargo test`、`build-web.sh --app` 与 Tauri 桌面端真实扫描/渲染验证。
- 部署验证环境：本地 macOS Tauri 桌面端构建与运行环境。
- 成功标准：
  1. `src/desktop/tauri/icons/` 所有尺寸 PNG、`.icns`、`.ico` 均为新版 Logo，Tauri 窗口与 Dock 显示新图标。
  2. 技能库顶部筛选区由原来的 6-7 行压缩至紧凑的 2-3 行，视觉层次清晰。
  3. AI 助手平台下拉列表支持分组（已探测/高频 vs 国际/国产全部平台）、搜索过滤、中英文名称显示，所有平台均有正确图标且无重复 `Qoder`。
  4. 用户可通过 UI 入口增删自定义扫描目录，点击“立即扫描”后新目录中的 `SKILL.md` / `.md` 技能能真实入库展示。

## 已确认上下文

- 事实：
  - 旧应用图标位于 `src/desktop/tauri/icons/`（`icon.png`, `icon.icns`, `icon.ico`, `32x32.png`, `128x128.png`, `128x128@2x.png` 等），而新版品牌图标已存在于 `web/assets/favicon.svg` 与 `web/assets/logo.svg`。
  - 技能库筛选面板位于 `web/app/app.html`（第 1291-1372 行），其中 `#skillEditorFilterBar` 由 `web/shared/analytics.js:renderSkillEditorFilterBar()`（第 1349-1411 行）动态渲染为多行平铺按钮墙，占用 4 行高度。
  - `data/editors.json` 共定义 41 个编辑器，其中 20 个在 `web/shared/editors.js` 中既无 `EDITORS_REGISTRY` 条目也无 `OFFICIAL_EDITOR_ICON_URIS` 图标，导致 `getEditorLogoSvg()`（第 422 行）回退为默认 `+` 圆圈；`qoder-cn` 缺失导致与 `qoder` 冲突或显示异常；`lingma`、`comate` 等缺少英文名与图标。
  - `src/crates/ohmyskills-core/src/catalog.rs:scan_and_rebuild_registry()`（第 329-365 行）目前仅扫描单一 `get_catalog_dir()`，尚无自定义扫描目录列表配置文件与 Tauri 管理命令。
- 依据：`src/desktop/tauri/tauri.conf.json:31-37`、`web/assets/favicon.svg`、`web/app/app.html:1291-1372`、`web/shared/analytics.js:1349-1455`、`web/shared/editors.js:373-434`、`src/crates/ohmyskills-core/src/catalog.rs:329-365`。
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户回复“编辑器识别，改为：AI助手应用”并确认“A开始执行”
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：覆盖图标构建产物检查、Rust 编译与扫描单测、前端语法与 `build-web.sh --app` 构建、桌面端真实界面与自定义目录扫描验证
- 过度验证禁令：是

## 实施计划

### T01 更换桌面端应用 Logo 资产

- 状态：待执行
- 目标文件：`src/desktop/tauri/icons/`（`icon.png`, `icon.icns`, `icon.ico`, `32x32.png`, `128x128.png`, `128x128@2x.png` 等）与 `web/assets/apple-touch-icon.png`、`web/assets/favicon.png`
- 关键符号：`tauri.conf.json:bundle.icon`、源图标 `web/assets/favicon.svg`
- 实施细则：
  1. 以 `web/assets/favicon.svg`（128x128 黑底圆角矩形 + 荧光绿 `#d1fe17` / `#e4ff54` 断环与星芒）为唯一视觉源，导出 1024x1024 高清主 PNG。
  2. 使用 `cargo tauri icon`（或 `sips` + `iconutil` + `python3/Pillow`）重新生成 `src/desktop/tauri/icons/` 全套多分辨率 PNG、`icon.icns`（macOS Dock）与 `icon.ico`（Windows），同步刷新 `web/assets/favicon.ico` 与 `apple-touch-icon.png`。
- 依赖：无
- 验收：V01

### T02 补全 AI 助手平台矩阵、图标与双语元数据

- 状态：待执行
- 目标文件：`data/editors.json`、`web/shared/editors.js`、`web/shared/i18n.js`
- 关键符号：`EDITORS_REGISTRY`、`OFFICIAL_EDITOR_ICON_URIS`、`findEditorRecord`、`getEditorLogoSvg`、`getEditorDisplayName`
- 实施细则：
  1. 梳理并补齐国产主流 AI 编码/助手平台（核对并完善 `qoder` / `qoder-cn`、`qwenworkcn` / Qwen Code、`lingma` / Tongyi Lingma、`comate` / Baidu Comate、`codegeex` / Zhipu CodeGeeX、`codearts` / Huawei CodeArts Snap、`workbuddy`、`codebuddy` / `codebuddy-cn`、`doubao` / Doubao MarsCode、`trae` / `trae-cn` / `trae-solo` / `trae-solo-cn`、`kimi-cli`、`deepseek`、`minimax`，并补充缺失的国内热门平台如 `iflycode` 讯飞 iFlyCode、`marscode` 等）。
  2. 为 `data/editors.json` 中每个平台补充 `name_en` 与 `name_zh` 字段（如 `通义灵码` <-> `Tongyi Lingma`，`文心快码 Comate` <-> `Baidu Comate`），并在 `getEditorDisplayName(id, lang)` 中依据当前语言或双语模式返回对应名称。
  3. 修复 `findEditorRecord()` 精确匹配逻辑，确保 `qoder` 与 `qoder-cn`、`vscode` 与 `copilot` 不再出现重复渲染或错误回退；消除 `analytics.js` 中 `baseVendors` 的重复 `vscode` 与 `copilot` 冲突。
  4. 为所有 40+ 个平台补齐专属 SVG/PNG 品牌图标（写入 `web/assets/editors/` 并内联或映射至 `OFFICIAL_EDITOR_ICON_URIS` / `EDITORS_REGISTRY`），彻底消灭默认 `+` 圆圈占位图标。
- 依赖：无
- 验收：V02

### T03 重构技能库搜索区布局与 AI 助手平台下拉组件

- 状态：待执行
- 目标文件：`web/app/app.html`、`web/shared/analytics.js`
- 关键符号：`#skillEditorFilterBar`、`renderSkillEditorFilterBar`、`renderSkillEditorMetaStrip`、`setSkillTypeFilter`、`setDomainFilter`
- 实施细则：
  1. **搜索区紧凑化布局（3 行收敛为 2 行）**：
     - **第 1 行（主检索与操作栏）**：搜索输入框（占主宽度，`⌘K` 快捷键提示） + **AI助手应用下拉选择器**（标签为“AI助手应用”，带当前选中平台图标、名称、技能数徽章及展开箭头） + 排序下拉（调用次数/最近使用/名称） + 自定义扫描目录入口按钮 + 重置条件按钮。
     - **第 2 行（轻量化次级筛选条）**：左侧 `来源` 胶囊（全部 / 官方内置 / 自定义技能） + 分隔线 + `领域` 紧凑胶囊组（支持横向滚动或紧凑换行） + 右侧 `双语对照模式` 开关与 `已纳管 共 N 项` 计数徽章。
     - 选中具体平台时，在下方按需展开紧凑的 `#skillEditorMetaStrip`（显示探测状态、配置路径、协议格式、快速清除按钮）。
  2. **AI 助手平台下拉列表样式与交互设计（Liquid Glass / Mica 风格）**：
     - 触发器：圆角玻璃态按钮（`prism-glass-inner`），展示 `[平台图标] 平台名称 (数)` + 下拉箭头，支持一键清除回“全部平台”。
     - 浮层面板（`max-w-[420px] sm:w-[440px]`，玻璃态毛玻璃背景 + 细腻描边阴影）：
       - 顶部内置快速检索框（支持按中英文名称、厂商、ID 过滤平台）+ 区域快捷 Tab（`全部` / `已探测本机` / `国际平台` / `国产平台`）。
       - 列表项双列或紧凑单列分组展示：每项包含 `[18x18 专属图标]` + `[中/英文名称]` + `[本机已探测绿点]` + `[右侧调用/技能计数]`；支持键盘 `Esc` 关闭与点击外部自动收起。
- 依赖：T02
- 验收：V02

### T04 后端支持自定义扫描目录持久化与多目录扫描

- 状态：待执行
- 目标文件：`src/crates/ohmyskills-core/src/paths.rs`、`src/crates/ohmyskills-core/src/catalog.rs`、`src/desktop/tauri/src/lib.rs`
- 关键符号：`get_custom_scan_dirs_path`、`load_custom_scan_dirs`、`save_custom_scan_dirs`、`scan_and_rebuild_registry`、`get_custom_scan_dirs`、`set_custom_scan_dirs`、`pick_scan_directory`
- 实施细则：
  1. 在 `ohmyskills-core` 中新增自定义扫描目录配置读写（持久化至 `~/.ohmyskills/scan_dirs.json`），结构包含 `path: String`、`enabled: bool`、`label: Option<String>`。
  2. 扩展 `scan_and_rebuild_registry()`：除默认 `get_catalog_dir()` 外，遍历所有启用的自定义扫描目录（支持识别子目录 `SKILL.md` 及根级 `.md` 规则文件，避免无限递归，限制安全深度如 max_depth=3 并跳过 `.git`/`node_modules`/`target`），并去重合并入 `Registry`（保留目录来源路径标记）。
  3. 在 `src/desktop/tauri/src/lib.rs` 注册 Tauri 命令：`get_custom_scan_dirs`、`set_custom_scan_dirs`、`pick_scan_directory`（macOS 通过 `osascript` 原生选择文件夹对话框或纯路径校验，无需额外重型插件依赖即可跨平台降级兼容）并在 `tauri::Builder::invoke_handler` 中挂载。
- 依赖：无
- 验收：V03

### T05 前端接入自定义扫描目录入口与管理弹窗并构建离线产物

- 状态：待执行
- 目标文件：`web/shared/bridge.js`、`web/app/app.html`、`web/shared/analytics.js`、`dist-app/`
- 关键符号：`Bridge.getCustomScanDirs`、`Bridge.setCustomScanDirs`、`Bridge.pickScanDirectory`、`openCustomScanDirsModal`、`scripts/build-web.sh`
- 实施细则：
  1. 在 `web/shared/bridge.js` 封装 `getCustomScanDirs()`、`setCustomScanDirs(dirs)`、`pickScanDirectory()` 方法，非 Tauri 环境下提供清晰降级提示。
  2. 在技能库搜索栏右侧及顶部扫描按钮旁增加“扫描目录”入口按钮（带已配置目录数量角标），点击打开“自定义扫描目录管理”玻璃态弹窗：支持点击选择文件夹或手动输入路径添加、启用/停用开关、删除目录、保存后自动触发一次 `runFullScan()` 刷新技能列表。
  3. 运行 `bash scripts/build-web.sh --app` 将所有更新同步至 `dist-app/`。
- 依赖：T03, T04
- 验收：V03, V04

## 决策、假设与约束

### D01 应用图标视觉源选择

- 类型：已确认决定
- 内容：直接采用项目现有的 `web/assets/favicon.svg` 作为新版桌面端应用 Logo 的唯一设计源，保持软件内侧边栏左上角与 macOS Dock / Windows 任务栏图标完全一致。
- 依据：`web/assets/favicon.svg` 与图 2 左上角展示的新 Logo 一致。
- 影响：T01 无需额外设计新图形，可直接高精度栅格化并打包为 `.icns` / `.ico`。

### D02 AI 助手平台下拉组件实现方式

- 类型：已确认决定
- 内容：使用原生 DOM + Tailwind + `Prism` 玻璃态样式自研可搜索分组下拉组件，替代原生 `<select>`（原生 `<select>` 无法渲染 SVG/PNG 品牌图标与分组徽章）和原有的 4 行平铺按钮墙。
- 依据：`web/app/app.html` 已采用纯 Vanilla JS + Tailwind + Lucide，无额外前端框架。
- 影响：T02/T03 需注意下拉面板 `z-index`、外部点击关闭与键盘可访问性。

### D03 原生目录选择器与 Rust 依赖边界

- 类型：已确认决定
- 内容：后端优先提供路径输入校验 + `osascript`（macOS 原生文件夹选择弹窗）或轻量目录选择实现，避免引入重型 Tauri dialog 插件权限配置变更风险（如用户希望引入 `tauri-plugin-dialog` 可在确认阶段调整）。
- 依据：`src/desktop/tauri/Cargo.toml` 当前仅依赖 `tauri = "2"`、`serde`、`serde_json`、`ohmyskills-core`。
- 影响：T04 保持最小依赖面，编译快且无额外 capabilities 权限风险。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：待执行阶段只读，未改动工作区
- 基线：存在未结束的历史计划 `.planning/执行中-11-20261210-1709-全球前30大厂AI助手全矩阵支持与跨平台路径适配`（本次计划聚焦前端下拉交互、图标双语补全、Logo 替换与自定义扫描目录）
- 相关修改：无
- 运行环境：macOS (Apple Silicon)，Rust/Cargo + Node.js

## 验证与验收

### V01 图标资产验证

- 关联任务：T01
- 状态：未执行
- QA 部署评估：
  - 部署复杂度：简单（本地构建产物更新）
  - 预计耗时：短（< 30 秒）
  - 自动化建议：脚本检查文件尺寸与魔数
- 真实验证方法：
  - 检查 `src/desktop/tauri/icons/128x128@2x.png`（256x256）、`icon.icns`、`icon.ico` 更新时间戳与非空有效性。
- 证据：无

### V02 平台元数据、图标完整性与搜索布局验证

- 关联任务：T02, T03
- 状态：未执行
- QA 部署评估：
  - 部署复杂度：简单（`bash scripts/build-web.sh --app`）
  - 预计耗时：短（< 10 秒）
- 真实验证方法：
  - 运行 Node 校验脚本检查 `data/editors.json` 所有平台均具备 `name_en`、`name_zh` 及在 `web/shared/editors.js` 中的对应图标（无回退 `+` 圆圈、无重复 `qoder`）。
  - 执行 `bash scripts/build-web.sh --app` 返回退出码 0。
- 证据：无

### V03 Rust Core 自定义扫描目录与 Tauri 命令验证

- 关联任务：T04, T05
- 状态：未执行
- QA 部署评估：
  - 部署复杂度：简单（本地 `cargo test` 与 `cargo check`）
  - 预计耗时：短（< 1 分钟）
- 真实验证方法：
  - 执行 `cargo test -p ohmyskills-core` 验证自定义目录配置读写与 `scan_and_rebuild_registry` 真实扫描临时目录中的 `SKILL.md`。
  - 执行 `cargo check --manifest-path src/desktop/tauri/Cargo.toml` 通过。
- 证据：无

### V04 桌面端端到端真实界面与功能验收

- 关联任务：T01, T02, T03, T04, T05
- 状态：未执行
- QA 部署评估：
  - 部署复杂度：一般（需启动 Tauri 桌面端 `cargo tauri dev` 或构建 `.app`）
  - 预计耗时：约 1-2 分钟
  - 自动化建议：输出增量启动命令由用户确认运行后观察真实界面
- 部署与交付：
  - 增量部署命令：`bash scripts/build-web.sh --app && cargo tauri dev --manifest-path src/desktop/tauri/Cargo.toml`
  - 人工协同提示：启动后核对 Dock 新图标、技能库搜索区紧凑布局、AI 助手下拉列表图标/中英文及自定义扫描目录真实入库结果。
- 证据：无

## 恢复检查点

- 当前目标：全部任务与本地构建单测验收已完成
- 已完成：T01, T02, T03, T04, T05
- 当前任务：无
- 阻塞：无
- 有效决定：D01, D02, D03
- 最后验证：V01-V03 已通过（44/44 平台图标与双语覆盖，build-web.sh --app 通过，cargo test 25/25 通过，cargo check 通过）
- 工作区变化：icons/*、data/editors.json、web/shared/editors.js、web/app/app.html、web/shared/analytics.js、web/shared/bridge.js、catalog.rs、lib.rs、dist-app/
- 下一步：用户可启动桌面端核验真实界面与 Dock 图标效果

## 执行记录

### 2026-12-11 10:18

- 事件：创建计划目录与核心文件
- 变化：建立规则版本 4 计划目录
- 证据：无
- 决定：D01, D02, D03
- 下一步：等待用户确认计划

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
