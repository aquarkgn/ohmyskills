# 桌面端扫描规则布局与AI助手大盘重构 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 扫描规则模型与递归引擎 | `src/crates/ohmyskills-core/src/models.rs`、`catalog.rs` | 新增全局默认规则与单目录覆写模型，实现 `scan_rules.json` 读写与规则化目录递归扫描 | 已完成 |
| **T02** | 跟踪扫描与 Tauri 指令暴露 | `src/crates/ohmyskills-core/src/scanner/mod.rs`、`src/desktop/tauri/src/lib.rs` | 按自动/手动模式过滤扫描目录，暴露规则配置与默认助手目录查询指令 | 已完成 |
| **T03** | 扫描记录规则面板与独立分页 | `web/shared/bridge.js`、`web/app/app.html`、`web/shared/analytics.js` | 在「扫描记录」新增内联「技能自动扫描目录与规则配置」面板，并将扫描分页独立成行 | 已完成 |
| **T04** | 技能库 3 行重构与独立分页 | `web/app/app.html`、`web/shared/analytics.js` | 拆分为搜索/排序/目录入口、AI助手/来源/单行领域、双语/计数/独立分页 3 层布局 | 已完成 |
| **T05** | 统一样式与技能双行摘要下拉 | `web/app/app.html`、`web/shared/analytics.js` | 统一「AI助手」样式与「本机已安装」文案、修复会话计数口径、升级技能下拉为双行摘要、分页独立成行 | 已完成 |
| **T06** | AI 助手维度重构仪表盘大盘 | `web/app/app.html`、`web/shared/analytics.js` | 重构 4 枚 AI 助手维度 KPI、新增「AI 助手全景大盘矩阵」及点击焦点联动排行/会话 | 已完成 |
| **T07** | 离线打包与全链路真实验证 | `scripts/build-web.sh`、`dist-app/` | 执行 `build-web.sh --app`、Rust 单测编译检查及四视图真实渲染交互核验 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：严禁使用 mock 数据；Rust Core 规则扫描使用真实临时目录树验证，桌面端页面使用 `dist-app/` 与真实本地扫描数据进行全链路交互验证。
2. **[功能完整达成]**：
   - 「扫描记录」内联目录规则管理可持久化读写并控制手动/自动扫描范围、深度、匹配模式与忽略目录。
   - 「技能库」「对话历史」「扫描记录」的分页均以独立行展现，布局不折行错乱。
   - 跨页「AI助手」选择器外观统一、「已探测」全部替换为「本机已安装」、「对话历史」技能下拉展示单行摘要。
   - 「概览仪表盘」按 AI 助手大盘矩阵组织，支持点击助手切换焦点联动下方高频技能与最近会话。
3. **[无回归破坏]**：现有 `ohmyskills-core` 测试与 `ohmyskills-desktop` 编译检查 100% 通过。
4. **[代码干净与脱敏]**：无调试残留，无明文凭据。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：简单（本地 Rust 编译测试 + `scripts/build-web.sh --app` 前端产物生成）
- **预计耗时**：约 1-2 分钟
- **自动化建议**：命令可连续自动执行验证

### 2. 变更部分极简部署命令
```bash
# 生成最新桌面端离线前端资产并校验 Rust 编译与核心单测
bash scripts/build-web.sh --app && cargo test -p ohmyskills-core && cargo check -p ohmyskills-desktop
```

### 3. AI 真实环境闭环验证
```bash
# 1. 前端语法与编辑器配置校验
node --check web/shared/bridge.js && node --check web/shared/analytics.js
# 2. Rust 核心扫描规则单测与桌面端检查
cargo test -p ohmyskills-core catalog && cargo check -p ohmyskills-desktop
# 3. 桌面端离线资产打包验证
bash scripts/build-web.sh --app
```
