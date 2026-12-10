# 左侧侧边栏与右侧内容布局及浅色主题重构 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 浅色配色与字体系统 | `web/app/app.html` (`:root`, `html.light`) | 对齐参考图的柔灰蓝侧栏、浅灰画布、纯白卡片与系统字体栈 | 已完成 |
| **T02** | 左侧菜单 + 右侧内容重构 | `web/app/app.html` (`<aside>`, `<main>`, `<nav>`) | 重构为 `210px` 左侧固定侧边栏 + 右侧浮动胶囊与内容区 | 已完成 |
| **T03** | 渲染引擎浅色适配与联动 | `web/shared/analytics.js` (`renderSessionsTree`, `openSessionPage`) | 清除暗色硬编码，支持侧边栏平台菜单联动 | 已完成 |
| **T04** | 打包与真机启动验证 | `dist/`, `OhMySkills.app` | 同步 `dist/` 并执行 `scripts/release.sh --desktop` 启动验证 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：严禁使用 mock 数据；构建真实 `OhMySkills.app` 并连接 `127.0.0.1:39091` 真实数据启动运行。
2. **[视觉与布局一致性]**：左侧侧边栏、顶部居中浮动胶囊、右侧白卡浅色画布与独立会话对答页正常显示，无横向溢出或文字对比度缺失。
3. **[代码干净]**：`node --check web/shared/analytics.js` 无语法错误，无调试残留。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：简单（纯本地静态前端同步 + Tauri 本地增量打包）
- **预计耗时**：分钟级（`release.sh --desktop` 约 30-90 秒）
- **自动化建议**：`node --check` 校验 JS 语法 + `scripts/release.sh --desktop` 自动签名打包

### 2. 变更部分极简部署命令
```bash
cp web/app/app.html dist/app.html && cp web/shared/*.js dist/ && bash scripts/release.sh --desktop
```

### 3. AI 真实环境闭环验证
```bash
node --check web/shared/analytics.js
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:39091/health
ohmyskills open
```
