# 桌面端布局重构与功能闭环修复 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 移除右侧重复平台矩阵 | `web/app/app.html`、`web/shared/analytics.js`（`#editorTabsPills`、`renderEditorSkillsView`） | 删除右侧 20 平台冗余切换按钮，严格对齐左侧菜单选中平台 | 已完成 |
| **T02** | 清除残留假数字 | `web/shared/analytics.js`（`renderEditorSkillsView`、`renderGlobalHUD`） | 删除 `905`/`1003` 硬编码兜底，真实展示本地扫描数据 | 已完成 |
| **T03** | 补全浅色主题与审计交互 | `web/app/app.html`、`web/shared/analytics.js`（`#tab-view-audit`、`#cold-start-onboarding`） | 补全 `html.light` 浅色样式与审计明细展示 | 已完成 |
| **T04** | 重打包与重启验证 | `scripts/build-web.sh`、`scripts/release.sh` | 重新构建 `dist-app/` 与 `OhMySkills.app`，关闭旧进程后重启实测 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：所有界面展示与审计结果均来自真实打包后的 `OhMySkills.app` 与本地数据，无 mock/假数字。
2. **[代码干净与脱敏]**：无冗余重复导航容器，浅色/深色主题均清晰可读。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：低（纯本地桌面端前端与 Tauri 打包）
- **预计耗时**：约 1~2 分钟
- **自动化建议**：`bash scripts/build-web.sh --app && bash scripts/release.sh --desktop`

### 2. 变更部分极简部署命令
```bash
bash scripts/build-web.sh --app
bash scripts/release.sh --desktop
```

### 3. AI 真实环境闭环验证
```bash
cargo test --workspace
rg -n "editorTabsPills|905|1003" web/app/app.html web/shared/analytics.js
```
