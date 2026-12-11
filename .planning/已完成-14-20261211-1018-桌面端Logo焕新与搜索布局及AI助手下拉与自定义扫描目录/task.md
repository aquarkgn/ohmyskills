# 任务执行列表与验收目标 (task.md)

本文件定义本次任务的核心执行清单与终极验收目标（Goal）。宿主 AI 存在目标工具时，自动将本文件中的核心任务与验收标准挂载为验收 Goal。

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 更换桌面端应用 Logo 资产 | `src/desktop/tauri/icons/*`, `web/assets/favicon.svg` | 基于新版品牌 SVG 重新生成全套 Tauri PNG/`.icns`/`.ico` 图标 | 待执行 |
| **T02** | 补全平台矩阵、图标与双语 | `data/editors.json`, `web/shared/editors.js`, `web/shared/i18n.js` | 补齐国产平台、修复 `Qoder` 重复与图标缺失、增加中英文名称 | 待执行 |
| **T03** | 优化搜索布局与平台下拉组件 | `web/app/app.html`, `web/shared/analytics.js` | 收敛为紧凑 2 行筛选布局，实现带搜索/分组/图标的平台下拉列表 | 待执行 |
| **T04** | 后端支持自定义扫描目录 | `src/crates/ohmyskills-core/src/catalog.rs`, `src/desktop/tauri/src/lib.rs` | 持久化 `scan_dirs.json`、扩展多目录扫描、新增 Tauri 管理命令 | 待执行 |
| **T05** | 前端自定义扫描入口与构建 | `web/shared/bridge.js`, `web/app/app.html`, `web/shared/analytics.js`, `dist-app/` | 增加扫描目录管理入口弹窗、联动扫描刷新并构建 `dist-app/` | 待执行 |

## 二、验收标准 (Done Definition)

1. **[视觉与品牌一致]**：桌面端应用图标（`.icns`/`.ico`/PNG）已全部替换为新版黑底荧光绿圆环星芒 Logo，与界面内品牌图标一致。
2. **[搜索布局紧凑]**：技能库顶部筛选区从原有 6-7 行收紧至 2 行核心区，不再出现 4 行编辑器按钮墙。
3. **[平台下拉完备]**：AI 助手平台下拉列表具备玻璃态样式、快速搜索、分组与中英文名称；所有平台均有独立正确图标，无默认 `+` 圆圈占位，无重复 `Qoder`。
4. **[自定义扫描真实闭环]**：可在界面中添加/启停/删除自定义扫描目录，持久化至本机配置，并在“立即扫描”时真实扫描入库，严禁 mock 数据。
5. **[构建与测试通过]**：`bash scripts/build-web.sh --app`、`cargo test -p ohmyskills-core` 与 `cargo check --manifest-path src/desktop/tauri/Cargo.toml` 全部通过。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：一般（本地构建前端静态产物 + 编译运行 Tauri 桌面端）
- **预计耗时**：约 1-2 分钟
- **自动化建议**：使用脚本一键校验编辑器图标覆盖率与构建 `dist-app/`，再运行 Cargo 测试与 Tauri 桌面端验证。

### 2. 变更部分极简部署命令（待确认执行完成后运行）
```bash
bash scripts/build-web.sh --app && cargo test -p ohmyskills-core && cargo tauri dev --manifest-path src/desktop/tauri/Cargo.toml
```

### 3. 真实环境闭环验证项
1. 运行 Node 校验脚本确认 `data/editors.json` 所有平台具备 `name_en`、`name_zh` 且均在 `editors.js` 中拥有专属图标 URI/SVG。
2. 运行 `cargo test -p ohmyskills-core` 确认自定义扫描目录配置与多目录扫描真实解析临时目录中的 `SKILL.md`。
3. 启动 Tauri 桌面端，人工/截图核验 Dock 新图标、技能库顶部搜索布局、AI 助手平台下拉样式与自定义扫描目录入库结果。
