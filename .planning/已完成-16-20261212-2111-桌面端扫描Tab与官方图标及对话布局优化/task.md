# 桌面端扫描Tab与官方图标及对话布局优化 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 扫描默认全开启与记录标题包体模型 | `catalog.rs` (`load_scan_rules_config`), `models.rs` (`ScanRecord`), `scanner/mod.rs` (`execute_tracked_scan`) | 助手目录默认 `enabled: true`；`ScanRecord` 新增 `title` 并填充包体摘要 | 待执行 |
| **T02** | 扫描记录页双 Tab 与包体展示 | `app.html` (`#tab-view-scans`), `analytics.js` (`renderScanHistoryView`, `switchScanSubTab`) | 拆分为「扫描记录」「配置规则」双 Tab，列表显示标题与包体变化徽章 | 待执行 |
| **T03** | 官方图标资产库与注册表重构 | `web/assets/editors/`, `editors.js` (`EDITORS_REGISTRY`, `getEditorLogoSvg`) | 参考 Cockpit Tools 引入官方图标并统一映射渲染 | 待执行 |
| **T04** | 对话详情问答背景区分与 4 行压缩 | `app.html` (`.collapsible-4lines`), `analytics.js` (`renderSessionTurnsHtml`, `renderCollapsibleBox`) | 问答独立背景色区分、操作按钮内联头部、默认最多 4 行折叠 | 待执行 |
| **T05** | 对话历史去 Tab 改多维度排序 | `app.html` (`#sessionSortSelect`), `analytics.js` (`renderSessionsView`, `setSessionSortBy`) | 移除「会话记录/提示词流」Tab，新增 6 种时间与维度排序规则 | 待执行 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：严禁使用 mock 数据；Rust 核心单测真实通过，前端图标资源路径与排序/渲染逻辑经真实构建与检查验证。
2. **[代码干净与脱敏]**：无调试残留，无明文凭据。
3. **[向后兼容]**：历史 `scan_history.json` 无 `title` 字段时正常降级渲染标题与包体。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：低（纯桌面端本地前端与 Rust Core 构建，无需远程部署）
- **预计耗时**：2-5 分钟
- **自动化建议**：`cargo test -p ohmyskills-core` + 图标路径校验脚本 + `cargo check` / Tauri 资源打包检查

### 2. 变更部分极简部署命令
```bash
# 本地验证即可，无需远程部署
```

### 3. AI 真实环境闭环验证
```bash
cargo test -p ohmyskills-core
cargo check --workspace
```
