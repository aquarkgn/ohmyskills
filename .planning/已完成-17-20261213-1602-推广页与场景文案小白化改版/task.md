# 任务执行列表与验收目标 (task.md)

本文件定义本次「推广页与场景文案小白化改版」的核心任务清单与验收标准。

## 一、核心任务列表

| 任务编号 | 任务名称 | 目标文件与关键符号 | 核心改动描述 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **T01** | 重构客户端使用场景与去 AI 化提示词库 | `web/shared/analytics.js:GUIDE_UNIVERSAL_PROMPT_TEXT, GUIDE_COMMON_SCENES, renderGuideCommonScenes` | 用小白大白话重写万能接入提示词；重构场景分类为多助手同步、找回历史对话、技能平台下载、写代码查错、日常办公；去除 `[未实现]` 干扰块 | 已完成 |
| **T02** | 同步桌面端引导、仪表盘与常见问题文案 | `web/app/app.html:#tab-view-dashboard, #tab-view-guide, #tab-view-faq` | 统一全端白话术语；更新 `#guideSceneCategoryTabs` 与计数；去掉未实现标记；按小白视角重写首启引导与 8 条 FAQ | 已完成 |
| **T03** | 编写去 AI 化、小白视角官网中英文文案 | `web/shared/i18n.js:I18N_TRANSLATIONS.zh, I18N_TRANSLATIONS.en` | 清除 AI 腔与技术术语；重写 Hero、新增痛点卡词条、4 项核心优势（同步/对话记录/技能平台/免费安全本地）、3 步流程与 5 条 FAQ | 已完成 |
| **T04** | 更新推广页布局结构承接新卖点 | `web/landing/index.html:#features, #architecture, #faq, SHOWCASE_ITEMS` | 补充痛点对照区块；将 `#features` 调整为 2x2 四宫格并对齐新卖点；扩展 FAQ 至 5 项；同步 HTML 静态兜底文本与 `data-i18n` 映射 | 已完成 |

## 二、验收标准 (Done Definition)

1. **[去 AI 化与小白可读性]**：`web/landing/index.html`、`web/shared/i18n.js`、`web/app/app.html`、`web/shared/analytics.js` 中面向用户的文案不再出现「冷库、软链、纳管、遥测、AST、Meta-Router、赋能、闭环、矩阵」等黑话和AI排比句式；小白能一眼看懂产品解决多助手、找不回对话、技能乱、不安全问题。
2. **[核心卖点完整覆盖]**：官网与客户端清晰传达「免费使用、可视化操作、源码公开（BSL 1.1 个人永久免费）、纯本地运行不上报、附带技能平台方便下载并同步给各助手」。
3. **[多语言键零缺失]**：`web/landing/index.html` 内所有 `data-i18n` / `data-i18n-html` 键在 `I18N_TRANSLATIONS.zh` 与 `I18N_TRANSLATIONS.en` 中均存在有效翻译。
4. **[真实构建与运行零报错]**：执行真实构建脚本生成 `dist-site/` 与 `dist-app/`，JS 语法校验与本地 HTTP 页面加载检查全部通过，严禁 mock 数据或跳过真实构建验证。

## 三、验证通过路径 (How to Verify)

### 1. QA 部署评估与自动化建议
- **部署复杂度**：简单（纯静态前端资源构建）
- **预计耗时**：约 10-20 秒
- **自动化建议**：直接执行仓库内置构建脚本与 Node 校验脚本

### 2. 变更部分极简部署命令（构建真实交付物）
```bash
bash scripts/build-web.sh --all
```

### 3. 真实环境闭环验证（实施完成后由 AI 执行）
```bash
# 1) 校验 JS 文件语法无误
node --check web/shared/i18n.js
node --check web/shared/analytics.js

# 2) 构建完整站点与桌面端真实产物
bash scripts/build-web.sh --all

# 3) 检查 dist-site/index.html 中所有 data-i18n 键在 zh/en 字典中完整存在
node -e '
const fs = require("fs");
const html = fs.readFileSync("dist-site/index.html", "utf8");
const i18nCode = fs.readFileSync("dist-site/i18n.js", "utf8") + "\nmodule.exports = I18N_TRANSLATIONS;";
const m = new (require("module"))();
m._compile(i18nCode, "i18n.js");
const dict = m.exports;
const keys = [...html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)].map(x => x[1]);
const missing = keys.filter(k => !dict.zh[k] || !dict.en[k]);
if (missing.length) { console.error("Missing i18n keys:", missing); process.exit(1); }
console.log("Verified i18n keys:", keys.length);
'
```
- **预期结果**：
  - `node --check` 退出码为 0。
  - `bash scripts/build-web.sh --all` 顺利输出 `dist-site` 与 `dist-app`。
  - 所有 `data-i18n` 键在 `zh` 与 `en` 下零缺失，且构建产物中无禁用黑话与 `[未实现预览]` 残留。
