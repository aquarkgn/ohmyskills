---
规则版本: 4
计划编号: PLAN-17-20261213-1602
状态: 已完成
创建时间: 2026-12-13 16:02
更新时间: 2026-12-13 16:09
需求: 推广页与场景文案小白化改版
标签:
  - 官网文案
  - 使用场景
  - 去AI化
  - 小白体验
---

# 推广页与场景文案小白化改版

## 用户原始内容

> 我们这款产品的优势是什么，是多个ai助手，历史对话丢失，本机技能混乱。主页是解决这个问题
> 优势是免费使用，可视化，开源，本地运行，不上报数据，安全性更高。附加技能平台，方便下载技能，和同步技能到各个ai助手
> 切换到运营专家，重新梳理使用场景和提示词，以及推广页文案
> 追加需求，去文案AI 化，小白用户角度文案优化
> 执行计划

## 目标、范围与验收

- 目标：围绕「多个 AI 助手切换、历史对话易丢失、本机技能混乱」三大核心痛点，结合「免费、可视化、源码公开、纯本地运行不上报、附带技能平台下载并同步到各助手」的产品优势，对官网推广页与桌面端引导文案、场景提示词进行**去 AI 化**和**小白用户视角**改写，让非技术用户与轻度开发者打开首页或客户端就能看懂、会用。
- 受众：同时使用多个 AI 助手（Cursor、Claude Code、Codex、Antigravity、Windsurf、Qoder 等）的普通开发者及 AI 工具新手用户。
- 范围内：
  1. `web/shared/i18n.js`：重写官网中英文文案（Hero、痛点说明、4 项核心能力、技能平台说明、3 步上手、5 问 FAQ、页脚），删除“不仅…更…”、“告别…开启…”、空洞动词（赋能/治理/全链路/闭环/矩阵）与底层机制黑话（软链/AST/Meta-Router/遥测/冷库）。
  2. `web/landing/index.html`：同步调整首页区块结构（增加痛点对照卡、将能力区调整为 2x2 四宫格、补充「安全与免费承诺」及 5 条小白 FAQ），对齐 `data-i18n` 键值与默认占位文本。
  3. `web/shared/analytics.js`：重写 `GUIDE_UNIVERSAL_PROMPT_TEXT` 与 `GUIDE_COMMON_SCENES`，重构场景分类（多助手同步 / 找回历史对话 / 技能平台下载 / 日常高频效率），移除 `ohmyskills` `[未实现预览]` 干扰前缀展示，改为大白话、带明确结果的提示词模板。
  4. `web/app/app.html`：同步优化桌面端 `#tab-view-dashboard`（首次引导与核心数字卡）、`#tab-view-guide`（分类筛选按钮与提示文案）和 `#tab-view-faq`（小白视角问答），统一全端术语（「AI 助手」「技能」「对话记录」「技能平台」）。
- 范围外：不修改 Rust 核心引擎（`src/crates/`）、Tauri 原生壳代码、技能扫描或软链同步逻辑、现有样式视觉体系与配色布局框架；不提交 Git。
- 质量验收原则：QA 测试工程师角色严把质量关，严禁使用 mock 数据，必须通过真实静态构建脚本（`scripts/build-web.sh`）与本地真实 HTTP 服务加载产物验证完整页面渲染、中英文切换、场景筛选复制与无控制台脚本报错。
- 部署验证环境：本地静态构建产物目录 `dist-site/` 与 `dist-app/`，并通过 `python3 -m http.server` 本地预览验证 `index.html` 与 `app.html`。
- 成功标准：
  1. 首页首屏与核心区块无“治理/赋能/闭环/软链/冷库/AST/遥测”等晦涩词与典型 AI 腔句式，小白用户 3 秒内看懂产品解决“多助手、找不回对话、技能乱、不安全”问题。
  2. 客户端「快速上手 -> 使用场景」包含「多助手同步」「历史对话找回」「技能平台下载」等核心场景，无 `[未实现]` 提示干扰，点击复制按钮功能正常。
  3. `bash scripts/build-web.sh` 执行通过，`dist-site/index.html` 与 `dist-app/app.html` 关键 DOM 与多语言切换无报错。

## 已确认上下文

- 事实：
  1. 现有官网主要面向极客宣传“Token 膨胀、AST 诊断、Meta-Router”，核心痛点未聚焦“多 AI 助手 + 历史对话丢失 + 本机技能混乱”。
  2. 现有客户端场景库（28 条）集中在办公/视频/图片，缺少产品主轴对应的“多助手同步”和“历史对话找回”场景，且页面存在 `ohmyskills` `[未实现]` 前缀标注。
  3. 项目许可为 BSL 1.1（个人与团队内部永久免费，源码公开于 GitHub，2030-01-01 转 Apache 2.0）；会话扫描当前支持 Antigravity、Claude Code、Codex、Qoder；`editors.js` 注册了 49 个助手/工具项。
- 依据：
  - `web/landing/index.html:270-563`（Hero、Showcase、Features、Architecture、FAQ）
  - `web/shared/i18n.js:8-559`（`I18N_TRANSLATIONS.en` 与 `I18N_TRANSLATIONS.zh`）
  - `web/shared/analytics.js:3074-3500`（`GUIDE_UNIVERSAL_PROMPT_TEXT`、`GUIDE_COMMON_SCENES`、`GUIDE_OHMYSKILLS_PREFIX`、`renderGuideCommonScenes`）
  - `web/app/app.html:1166-1278, 1330-1482, 1852-1975`（`#tab-view-dashboard`、`#tab-view-guide`、`#tab-view-faq`）
  - `LICENSE:1-40`、`scripts/build-web.sh:1-82`
- 未确认项：无

## 执行闸门

- 开始执行确认：已确认
- 执行许可：允许执行
- 确认依据：用户回复“A 开始执行”
- 确认失效条件：新增需求改变范围、顺序、验收、风险或验证边界时重新确认
- 验证等级：二级
- 验证边界：仅验证受本次改版影响的静态构建脚本（`scripts/build-web.sh`）、`dist-site/index.html` 与 `dist-app/app.html` 页面文本及脚本语法、中英文切换与场景筛选交互，不触及 Rust 后端与桌面打包流程
- 过度验证禁令：是

## 实施计划

### T01 重构客户端使用场景与去 AI 化提示词库

- 状态：已完成
- 目标文件：`web/shared/analytics.js`
- 关键符号：`GUIDE_UNIVERSAL_PROMPT_TEXT`、`GUIDE_COMMON_SCENES`、`GUIDE_OHMYSKILLS_PREFIX`、`getGuideSceneCopyText`、`renderGuideCommonScenes`
- 实施细则：
  1. 用小白大白话重写 `GUIDE_UNIVERSAL_PROMPT_TEXT`：去掉“调度管家 / 冷库 / 编排 / 软链”等术语，改为直接让 AI 检查本机已有技能 -> 优先复用 -> 找不到再去技能平台找并安全下载 -> 同步给本机其他助手。
  2. 重构 `GUIDE_COMMON_SCENES` 分类为：`sync`（多助手同步）、`history`（找回历史对话）、`download`（技能平台下载）、`dev`（写代码与查错）、`office`（日常办公与文档处理），全部采用“什么时候用 + 能得到什么结果 + 可直接复制的人话提示词”。
  3. 清理 `renderGuideCommonScenes` 与 `GUIDE_OHMYSKILLS_PREFIX` 中的 `[未实现预览]` 黄色提示块，改为可选的干净前置说明（默认不干扰小白阅读）。
  4. 更新 `catColorMap` 与筛选逻辑，兼容新的分类标识。
- 依赖：无
- 验收：V01

### T02 同步桌面端引导、仪表盘与常见问题小白化文案

- 状态：已完成
- 目标文件：`web/app/app.html`
- 关键符号：`#cold-start-onboarding`、`#tab-view-dashboard`、`#tab-view-guide`、`#guideSceneCategoryTabs`、`#tab-view-faq`
- 实施细则：
  1. 统一全页面术语为「AI 助手」「技能」「对话记录」「技能平台」，替换“冷库 / 软链 / 纳管 / 全景大盘 / 跨端透视 / 遥测”等研发词。
  2. 更新 `#guideSceneCategoryTabs` 分类按钮及计数与 `T01` 中 `GUIDE_COMMON_SCENES` 严格对齐，移除 `#guideScenePrefixToggle` 上的「未实现」徽标与报错感提示。
  3. 重写 `#cold-start-onboarding`（首次打开时的引导）与 `#tab-view-faq` 8 条问答，站在“刚装好软件、不懂命令行的小白”视角解释：不用一直开着软件、不会删掉原来的东西、如何去技能平台找技能、聊天记录和技能绝对不往外传。
- 依赖：T01
- 验收：V01

### T03 编写去 AI 化、小白视角的官网推广页中英文文案

- 状态：已完成
- 目标文件：`web/shared/i18n.js`
- 关键符号：`I18N_TRANSLATIONS.zh`、`I18N_TRANSLATIONS.en`
- 实施细则：
  1. 彻底清除 `zh` 与 `en` 中的 AI 腔句式（如“告别…开启…”、“不是…而是…”、三段式虚词排比）和技术宣传语（“Token 膨胀、AST 诊断、Meta-Router 编译、软链对齐”）。
  2. 重写 `hero.*`：开门见山讲清“同时用好几个 AI 助手，聊过的记录容易丢、本机技能到处乱放，用 OhMySkills 在电脑本地一个窗口全部理清”。
  3. 新增 `pain.*`（3 个真实使用困扰：技能各自放一遍改完不生效、上周的对话换个工具找不着、网上找了好技能不会装还怕覆盖配置）。
  4. 重写 `features.*` 为 4 项平实能力卡：一处整理技能同步所有 AI 助手、集中存下各助手的聊天记录、自带技能平台方便找和下、免费开源纯本地不上报数据。
  5. 重写 `story.*`（三步上手）、`showcase.*`（四张真实界面图的大白话说明）、`faq.*`（5 条小白最关心的免费/隐私/不覆写/零命令/平台找技能问题）与 `footer.*`。
- 依赖：无
- 验收：V02

### T04 更新推广页结构以承接新痛点卡与 2x2 核心卖点

- 状态：已完成
- 目标文件：`web/landing/index.html`
- 关键符号：`#features`、`#showcase`、`#architecture`、`#faq`、`SHOWCASE_ITEMS`
- 实施细则：
  1. 对齐 HTML 静态兜底文本与 `data-i18n` 属性（包括 Hero 微标「免费使用 / 源码公开 / 纯本地不上报」和标题副标题）。
  2. 在 `#features` 前或内部增加痛点对照区（绑定 `pain.*` 键），并将 `#features` 由 3 列调整为均衡的 `grid-cols-1 md:grid-cols-2` 2x2 四宫格，完整展示「多助手同步」「对话记录不丢」「技能平台下载」「免费纯本地更安全」四大卖点。
  3. 更新 `#faq` 为 5 条问答结构并同步 `data-i18n` 键，确保英文/中文切换时每个区块文本和 `SHOWCASE_ITEMS` 标题完整映射，不出现空键或错位。
- 依赖：T03
- 验收：V02

## 决策、假设与约束

### D01 术语统一与去 AI 化写作口径

- 类型：已确认决定
- 内容：全站及客户端统一使用 4 个核心小白名词——「AI 助手」「技能」「对话记录」「技能平台」；禁止出现「冷库、软链、纳管、遥测、AST、Meta-Router、赋能、矩阵、闭环」等术语与 AI 套话；「开源」表述在 FAQ/页脚注明「源码公开（BSL 1.1），个人与团队内部永久免费，2030 年转为 Apache 2.0」。
- 依据：结合 `humanizer` 去 AI 味规范、`用户文案大师` 术语准则以及项目 `LICENSE` 真实条款。
- 影响：影响 `web/shared/i18n.js`、`web/landing/index.html`、`web/app/app.html`、`web/shared/analytics.js` 全部面向用户可见文本。

### D02 不改动底层功能逻辑，只升级文案与信息结构

- 类型：已确认决定
- 内容：本次计划仅重构页面文案、引导提示词与推广页卡片结构，不修改 Rust CLI/Core、Tauri 接口或既有功能交互契约。
- 依据：用户需求聚焦在「重新梳理使用场景、提示词、推广页文案、去 AI 化与小白视角优化」。
- 影响：变更控制在 `web/` 下 4 个文件，风险低，回归面可控。

## 当前工作现场

- 项目根目录：`/Users/mac/Project/OhMySkills`
- 当前分支：`main`
- 基线：`cef831c feat(release): 发布 v0.3.5 并修复技能筛选口径、端名错配与选项截断`
- 相关修改：工作区已有未提交变更（`src/crates/ohmyskills-core/`、`web/app/app.html`、`web/shared/`、`web/assets/editors/` 等）
- 运行环境：macOS 本地开发机，具备 `node`、`python3` 与 `bash scripts/build-web.sh` 静态构建链路

## 验证与验收

### V01 客户端场景库与桌面端构建验证

- 关联任务：T01、T02
- 状态：已通过
- QA 部署评估：
  - 部署复杂度：简单（纯前端静态文件更新与构建脚本拷贝）
  - 预计耗时：短（< 30 秒）
  - 自动化建议：执行 `node --check` 语法检查与 `bash scripts/build-web.sh --app`
- 部署与交付：
  - 增量部署命令：`bash scripts/build-web.sh --app`
  - 人工协同提示：如后续需要预览 Tauri 桌面端效果，启动桌面客户端或本地服务访问 `dist-app/app.html` 即可
- 真实验证方法：
  - 使用 `node --check web/shared/analytics.js` 校验脚本无语法错误
  - 执行 `bash scripts/build-web.sh --app` 生成真实构建产物 `dist-app/app.html` 与 `dist-app/analytics.js`
  - 启动本地静态服务加载 `dist-app/app.html` 验证控制台零错误、场景分类筛选切换与提示词复制逻辑正常
- 证据：`node --check web/shared/analytics.js` 退出码 0；`bash scripts/build-web.sh --all` 构建成功；校验 `dist-app/analytics.js` 中 `GUIDE_COMMON_SCENES` 共 22 条（`{"sync":4,"history":4,"download":4,"dev":4,"office":6}`），`dist-app/app.html` 无「未实现」残留

### V02 推广页多语言脚本与站点构建验证

- 关联任务：T03、T04
- 状态：已通过
- QA 部署评估：
  - 部署复杂度：简单（静态站点脚本生成与文件拷贝）
  - 预计耗时：短（< 30 秒）
  - 自动化建议：执行 `node --check web/shared/i18n.js` 与 `bash scripts/build-web.sh --site`
- 部署与交付：
  - 增量部署命令：`bash scripts/build-web.sh --site`
  - 人工协同提示：本地可通过 `python3 -m http.server 39090 -d dist-site` 访问首页核对中英文视图与 4 宫格卡片
- 真实验证方法：
  - 使用 Node 脚本校对 `web/landing/index.html` 中所有 `data-i18n` / `data-i18n-html` 键在 `I18N_TRANSLATIONS.zh` 与 `I18N_TRANSLATIONS.en` 中 100% 存在（零遗漏键）
  - 执行 `bash scripts/build-web.sh --site` 并检查生成的 `dist-site/index.html` 与 `dist-site/i18n.js`
  - 使用正则表达式检查最终产物中不存在禁用黑话词（`冷库`、`软链`、`遥测`、`AST`、`Meta-Router`、`赋能`）
- 证据：`node --check web/shared/i18n.js` 退出码 0；`dist-site/index.html`（93 个 `data-i18n` 键）与 `dist-site/changelog/index.html`（5 个键）中英文 100% 覆盖且 0 禁用词命中

## 恢复检查点

- 当前目标：完成全部文案改版、真实静态构建与校对验收
- 已完成：T01、T02、T03、T04、V01、V02
- 当前任务：无（全部完成）
- 阻塞：无
- 有效决定：D01、D02
- 最后验证：V01 已通过、V02 已通过
- 工作区变化：更新 `web/shared/analytics.js`、`web/app/app.html`、`web/shared/i18n.js`、`web/landing/index.html`，并重新构建 `dist-site/` 与 `dist-app/`
- 下一步：交付结果，不执行未授权的 Git 提交

## 执行记录

### 2026-12-13 16:09

- 事件：完成全部实施与构建验收
- 变化：完成 T01~T04 修改，并通过 `node --check`、`bash scripts/build-web.sh --all`、i18n 键全量覆盖与禁用词校对，目录切换为 `已完成-17-20261213-1602-推广页与场景文案小白化改版`
- 证据：`dist-site/index.html` 93 键与 `dist-site/changelog/index.html` 5 键均通过检查；`GUIDE_COMMON_SCENES` 共 22 条且与 `app.html` 分类一致
- 决定：D01、D02
- 下一步：任务完成

### 2026-12-13 16:03

- 事件：用户确认开始执行
- 变化：目录重命名为 `执行中-17-20261213-1602-推广页与场景文案小白化改版`，更新执行闸门为已确认/允许执行
- 证据：用户回复 `A 开始执行`
- 决定：D01、D02
- 下一步：实施 T01

### 2026-12-13 16:02

- 事件：创建计划目录与核心文件
- 变化：建立规则版本 4 计划目录（含 `plan.md`、`base.md`、`task.md`）
- 证据：已核对 `web/landing/index.html`、`web/shared/i18n.js`、`web/app/app.html`、`web/shared/analytics.js`、`scripts/build-web.sh` 源码行号与符号
- 决定：D01、D02
- 下一步：停在执行闸门，等待用户确认开始执行

## 关联文件与资源

- 关联背景资源见同级：`base.md`
- 任务执行与验收目标见同级：`task.md`
