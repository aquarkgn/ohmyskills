# 回归OhMySkills业务主线的左侧导航与布局改版 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 重建左侧业务菜单并移除项目审计 | `web/app/app.html`（`<aside>`、`#tab-view-audit`） | 左侧改为 `技能全景`/`编辑器分布`/`对话历史`/`使用引导` + 底部工具，删除 `#tab-view-audit` 与平台一级菜单 | 已完成 |
| **T02** | 对齐 `analytics.js` 视图与筛选器 | `web/shared/analytics.js`（`switchTab`、`renderEditorSkillsView`） | 移除前端审计分支，在 `editors` 视图内恢复简洁主流编辑器筛选条 | 已完成 |
| **T03** | 重打包与重启验证 | `dist-app/`、`OhMySkills.app` | 构建 `dist-app/` 并通过 `tauri cli` 重新打包启动验证 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：重新打包后的 `OhMySkills.app` 启动后，左侧业务菜单与右侧内容一一对应，无「项目审计」和强拆平台菜单。
2. **[视觉一致性]**：保留 Cockpit Tools 浅色左栏右内容布局与卡片风格，无顶部重复导航。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：简单（前端静态同步 + 本地 Tauri 打包）
- **预计耗时**：约 30 秒
- **自动化建议**：`node --check web/shared/analytics.js && bash scripts/build-web.sh --app`

### 2. 变更部分极简部署命令
```bash
bash scripts/build-web.sh --app && bash scripts/release.sh --desktop
```

### 3. AI 真实环境闭环验证
```bash
node --check web/shared/analytics.js
rg -n "tab-view-audit|side-btn-audit|more-platforms-popover" web/app/app.html web/shared/analytics.js
```
