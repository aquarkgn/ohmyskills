# 合并技能库与编辑器菜单及快捷上手下移 - 任务执行列表与验收目标 (task.md)

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 边栏导航调整与去重 | `web/app/app.html` (`#sidebarNavShell`, `#side-btn-guide`, `#side-btn-editors`, `syncSidebarDroplet`) | 将「快速上手」挪至底部「常见问题」上方，移除「编辑器环境」菜单及子菜单，兼容水滴药丸与仪表盘跳转 | 已完成 |
| **T02** | 重构技能库搜索与筛选区 | `web/app/app.html` (`#tab-view-skills`, `#skillSearchInput`, `#skillEditorFilterBar`, `#tab-view-editors`) | 移除 `#tab-view-editors`，重新设计技能库顶部搜索区（主搜索框+清空+排序+重置、编辑器识别筛选条、来源与领域筛选） | 已完成 |
| **T03** | 合并编辑器识别与检索逻辑 | `web/shared/analytics.js` (`buildFusedSkills`, `renderSkillsFusedCards`, `setSkillEditorFilter`, `switchTab`) | 在技能库融合模型中完善编辑器识别，实现编辑器筛选条与单端信息条渲染、多条件组合过滤及 `#editors` 路由兼容 | 已完成 |
| **T04** | 构建桌面端产物并验证 | `dist-app/`, `scripts/build-web.sh` | 执行 `--app` 构建并对改动后的 JS/HTML 进行语法与真实数据闭环验证 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[真实环境验证]**：严禁使用 mock 数据；使用 `scripts/build-web.sh --app` 构建真实 `dist-app/`，结合真实 `analytics.json` 验证筛选与渲染逻辑。
2. **[布局与交互达成]**：
   - 「快速上手」位于左下角底部工具栏「常见问题」上方，点击可正常切换且水滴指示器无错位。
   - 「编辑器环境」独立菜单与视图已合并至「技能库」，主导航清爽无冗余。
   - 技能库顶部搜索区支持关键词检索（带清空与重置）、排序、编辑器识别筛选（全部/活跃与已探测端/更多支持端）、来源筛选与领域筛选组合。
3. **[代码干净与脱敏]**：无调试残留，无明文凭据，浅色/深色双主题视觉正常。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：简单（前端静态资源修改与本地构建，无后端服务或数据库迁移）
- **预计耗时**：短（约 10-30 秒）
- **自动化建议**：通过 `node --check` 与 `bash scripts/build-web.sh --app` 一键验证

### 2. 变更部分极简部署命令
```bash
bash scripts/build-web.sh --app
```

### 3. AI 真实环境闭环验证
```bash
node --check web/shared/analytics.js
bash scripts/build-web.sh --app
```
