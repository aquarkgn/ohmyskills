# 桌面端扫描规则布局与AI助手大盘重构 - 关联资源与背景演进 (base.md)

## 1. 初始问题与背景诉求

- **原始现象 / 用户痛点**：
  1. **扫描记录缺少目录配置规则管理（图1）**：`扫描记录` 页目前仅有自动扫描开关与周期选择，自定义的扫描目录入口分散在 `技能库` 的弹窗中，且缺少递归深度、文件模式、排除目录、AI 助手默认目录以及是否参与自动扫描的细粒度规则配置。
  2. **技能库顶部工具栏布局混乱（图2）**：搜索框、AI 助手应用下拉、排序、扫描目录、来源、领域（多个长中文标签）、双语对照、总数与分页全部挤在 2-3 个行内容器里，造成领域标签折行、分页空间被压缩。
  3. **对话历史技能选项与 AI 助手样式不统一（图3）**：`技能` 下拉仅显示技能 ID 与次数，缺少摘要与统一液态玻璃样式；`AI助手` 下拉在「技能库」叫 `AI助手应用`（显示调用数），在「对话历史」叫 `来源AI助手`（触发器显示调用数 `1407` 而面板显示会话数），且分组标签 `已探测` 语义不够直观（实为本机已安装）。
  4. **分页分散混排**：技能库、对话历史、扫描记录的分页均未独立成行展示。
  5. **概览仪表盘未以 AI 助手为核心维度（图4）**：顶部与右栏仍称「适配活跃编辑器」「编辑器调用分布」，AI 助手仅作为局部配角柱状图出现，缺少以 AI 助手为视角的全景大盘与交互联动。
- **复现步骤或现状描述**：
  1. 当前业务表现：打开桌面端 4 个主视图，存在工具栏挤压、文案不一致、技能选项无摘要、目录规则缺失以及仪表盘缺少 AI 助手维度洞察的问题。
  2. 期望目标表现：4 个主视图信息层级清晰、全站分页独立成行、AI 助手选择器与 `本机已安装` 文案全站统一、扫描规则在「扫描记录」可精细管控、仪表盘以 AI 助手大盘矩阵为核心并可联动下钻。
- **已知影响范围**：Rust Core（`ohmyskills-core` 模型、目录扫描与跟踪扫描）、Tauri 命令层（`ohmyskills-desktop`）、Web 桌面前端（`web/app/app.html`、`web/shared/analytics.js`、`web/shared/bridge.js`）及构建产物 `dist-app/`。

## 2. 关联资源与代码依赖

| 资源类别 | 物理路径 / 名称 | 关联职能 / 依赖说明 |
| :--- | :--- | :--- |
| 核心模型 | `src/crates/ohmyskills-core/src/models.rs` | 扩展扫描规则配置与明细结构体 |
| 目录扫描 | `src/crates/ohmyskills-core/src/catalog.rs` | 读写 `scan_rules.json`，兼容 `scan_dirs.json`，按规则递归解析技能 |
| 扫描调度 | `src/crates/ohmyskills-core/src/scanner/mod.rs` | `execute_tracked_scan` 区分自动/手动触发并应用规则 |
| 助手探测 | `src/crates/ohmyskills-core/src/skillsync.rs` | `default_targets()` 与 `detect_installed()`（本机已安装依据） |
| 桌面命令 | `src/desktop/tauri/src/lib.rs` | 注册 Tauri `get_scan_rules_config` / `set_scan_rules_config` / `get_default_scan_targets` |
| 前端桥接 | `web/shared/bridge.js` | `EngineBridge` 原生调用与 `localStorage` 降级封装 |
| 桌面视图 | `web/app/app.html` | 四视图 DOM 结构、`#tab-view-dashboard` / `skills` / `sessions` / `scans` |
| 前端逻辑 | `web/shared/analytics.js` | 下拉选择器、分页组件、扫描规则面板、仪表盘渲染逻辑 |
| 构建脚本 | `scripts/build-web.sh` | 校验 `data/editors.json` 并生成 `dist-app/` |

## 3. 外部资源链接

- 无（纯本地 Rust + Tauri + Vanilla JS 架构，不依赖外部新增服务）

## 4. 修改过程与演进记录

### [2026-12-12 19:17] 初始勘探与方案收敛
- **发现**：
  - 核实 `skillsync.rs:212-219` 中 `detect_installed` 检查 `target_dir.exists()` 或 `markers` 存在性，对应前端 `已探测` 确实表示「本机已安装」。
  - 核实 `analytics.js:1756-1774` 中 `renderSessionEditorFilterBar` 传 `totalCalls` 给触发器、传 `totalSess` 给 `renderSessionDropdownList`，导致按钮和下拉首项计数不一致。
- **尝试与结论**：通过 6 轮 `/grill-me` 与用户确认采用：全局默认规则+单目录覆写、技能库 3 行层次+全站独立分页行、技能下拉双行精简摘要+AI助手统一「本机已安装」文案、仪表盘 AI 助手全景大盘矩阵+焦点联动方案。
