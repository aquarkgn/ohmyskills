---
name: mermaid-skill
description: 基于 Mermaid CLI 的中文图表技能，用于检查本机 mmdc 命令、引导安装或升级、生成 Mermaid 源码、渲染图片并排查图表语法问题。
---

# Mermaid 命令行图表技能

本技能用于通过 Mermaid CLI 生成、验证和导出 Mermaid 图表。技能重点不是堆叠大量 Markdown 语法文档，而是在真实使用前检查本机命令环境，并在可执行工具可用后完成图表生成、渲染和问题排查。

## 默认保存位置

技能默认保存到：

```text
~/.claude/skills/mermaid
```

如果用户没有指定安装目录、同步目录或技能目录，统一按该路径处理。当前仓库可作为该目录的内容来源，发布到公开仓库时不要写入个人隐私、机器路径、令牌或外部参考项目关联信息。

## 图表文件保存位置

生成图表时，先确定用户是否明确给出了保存位置：

- 用户明确指定文件或目录时，严格按用户要求保存。
- 用户未指定保存位置时，以当前项目根目录的 `docs/mermaid/` 作为默认输出目录；目录不存在时先创建。
- 默认同时保存 Mermaid 源码 `.mmd` 和渲染后的文件，例如 `业务流程.mmd` 与 `业务流程.svg`。
- 文件名应使用能够说明图表主题的中文短名称；同名文件已存在时，先询问是否覆盖，或改用不冲突的名称。
- 临时 Puppeteer 配置文件可放在系统临时目录；除非用户要求，不作为最终交付文件保存。

默认输出示例：

```text
当前项目/
└── docs/
    └── mermaid/
        ├── 业务流程.mmd
        └── 业务流程.svg
```

## 核心依赖

本技能依赖 Mermaid CLI，命令为：

```bash
npm install -g @mermaid-js/mermaid-cli
```

安装完成后应能使用：

```bash
mmdc --version
```

## 首次使用检查

每次会话中第一次执行 Mermaid 渲染、校验或导出任务前，先检查命令是否可用：

```bash
command -v mmdc
mmdc --version
```

处理规则：

- 如果 `mmdc` 不存在，不要继续承诺可渲染文件；先告知用户需要安装 Mermaid CLI。
- 引导用户执行 `npm install -g @mermaid-js/mermaid-cli`。
- 如果当前环境允许并且用户明确要求代为安装，再执行安装命令。
- 如果安装失败，说明失败原因，并给出下一步排查方向，例如 Node.js、npm 权限、网络或浏览器依赖问题。

## 浏览器依赖检查

Mermaid CLI 渲染图片时依赖 Puppeteer 浏览器。如果 `mmdc` 已安装但渲染失败，并出现 `chrome-headless-shell`、`puppeteer`、`executable` 或浏览器路径相关错误，按以下顺序处理：

1. 先读取错误输出，确认是否为浏览器依赖缺失。
2. 引导安装 Puppeteer 浏览器依赖：

```bash
npx puppeteer browsers install chrome-headless-shell
```

3. 如果全局 Mermaid CLI 自带 Puppeteer，可优先使用其本地入口安装匹配版本的浏览器。
4. 如果浏览器下载失败或缓存损坏，说明问题，不要把 Mermaid 源码误判为语法错误。
5. 如果本机已有 Chrome，可创建 Puppeteer 配置文件，指定系统 Chrome 作为渲染浏览器。

Puppeteer 配置示例：

```json
{
  "executablePath": "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "args": ["--no-sandbox"]
}
```

使用配置渲染：

```bash
mmdc -i diagram.mmd -o diagram.svg -p puppeteer.json
```

## 版本检查

当 `mmdc` 已安装时，检查本地版本和 npm 最新版本：

```bash
mmdc --version
npm view @mermaid-js/mermaid-cli version --json
npm view @mermaid-js/mermaid-cli versions --json
```

判断规则：

- 如果本地版本等于最新版本，直接使用本地版本。
- 如果本地版本不是最新版本，但在发布版本列表中距离最新版本不超过 3 个版本，默认继续使用本地版本，并简短提示存在新版本。
- 如果本地版本在发布版本列表中距离最新版本超过 3 个版本，先询问用户是升级到最新版本，还是继续使用旧版本。
- 如果无法获取 npm 版本列表，不阻塞图表生成；说明无法确认最新版本，并继续使用本地已安装版本。
- 不要在未询问用户的情况下主动升级已安装的全局命令。

版本距离计算方式：

1. 读取 `npm view @mermaid-js/mermaid-cli versions --json` 返回的版本数组。
2. 找到本地版本和最新版本在数组中的位置。
3. 用位置差判断是否超过 3 个发布版本。
4. 如果本地版本不在版本数组中，按“无法确认版本距离”处理。

## 工作流程

1. 理解用户要表达的流程、关系、状态、时间或架构。
2. 选择合适的 Mermaid 图表类型。
3. 确定保存位置：优先使用用户指定位置；未指定时使用当前项目的 `docs/mermaid/` 并创建该目录。
4. 生成 Mermaid 源码，保存为 `.mmd` 文件。
5. 首次渲染前执行 Mermaid CLI 安装与版本检查。
6. 使用 `mmdc` 渲染为 `svg`、`png` 或 `pdf`。
7. 如果渲染失败，根据错误信息修复 Mermaid 源码。
8. 将最终源码、导出文件的可点击绝对路径和必要说明交付给用户。

## 常用命令

将 Mermaid 源码渲染为 SVG：

```bash
mmdc -i docs/mermaid/业务流程.mmd -o docs/mermaid/业务流程.svg
```

使用 Puppeteer 配置渲染 SVG：

```bash
mmdc -i docs/mermaid/业务流程.mmd -o docs/mermaid/业务流程.svg -p puppeteer.json
```

将 Mermaid 源码渲染为 PNG：

```bash
mmdc -i docs/mermaid/业务流程.mmd -o docs/mermaid/业务流程.png
```

指定主题：

```bash
mmdc -i docs/mermaid/业务流程.mmd -o docs/mermaid/业务流程.svg -t default
```

指定背景色：

```bash
mmdc -i docs/mermaid/业务流程.mmd -o docs/mermaid/业务流程.png -b transparent
```

## 图表类型选择

- 流程、审批、判断、任务流：使用流程图。
- 接口调用、登录认证、异步消息、用户操作链路：使用时序图。
- 订单、任务、设备、审批生命周期：使用状态图。
- 类、模块、接口、依赖关系：使用类图。
- 数据库表、字段、实体关系：使用实体关系图。
- 项目排期、里程碑、阶段计划：使用甘特图。
- 事件历史、版本路线、时间演进：使用时间线。
- 知识结构、主题拆解、方案目录：使用思维导图。
- 任务分栏、需求流转、工作进度：使用看板图。
- 系统边界、服务依赖、组件关系：使用架构图或流程图。
- 占比、象限、趋势或分类数据：使用 Mermaid 支持的数据图。

## Mermaid 源码规范

- 代码块使用 `mermaid` 标记。
- 节点展示文字优先使用中文。
- 节点标识符使用短标识，避免空格、中文标点和特殊符号。
- 节点文本中包含冒号、括号、斜杠或长句时，优先加引号。
- 流程图默认使用 `flowchart TD`，需要横向结构时使用 `flowchart LR`。
- 复杂图表优先拆分，不把所有内容塞进一张图。
- 输出给用户前检查括号、引号、缩进、关系符和代码块闭合。

## 常用模板

流程图：

```mermaid
flowchart TD
  A[开始] --> B{是否通过}
  B -- 是 --> C[执行处理]
  B -- 否 --> D[返回修改]
  C --> E[结束]
```

时序图：

```mermaid
sequenceDiagram
  participant 用户
  participant 前端
  participant 服务端
  participant 数据库
  用户->>前端: 发起请求
  前端->>服务端: 提交数据
  服务端->>数据库: 查询或写入
  数据库-->>服务端: 返回结果
  服务端-->>前端: 返回响应
  前端-->>用户: 展示结果
```

状态图：

```mermaid
stateDiagram-v2
  [*] --> 待处理
  待处理 --> 处理中: 开始
  处理中 --> 已完成: 成功
  处理中 --> 已失败: 失败
  已失败 --> 处理中: 重试
  已完成 --> [*]
```

实体关系图：

```mermaid
erDiagram
  用户 ||--o{ 订单 : 创建
  订单 ||--|{ 订单明细 : 包含
  商品 ||--o{ 订单明细 : 被购买
```

甘特图：

```mermaid
gantt
  title 项目排期
  dateFormat  YYYY-MM-DD
  section 准备
  需求整理 :a1, 2026-07-22, 2d
  section 实施
  功能开发 :a2, after a1, 5d
  验证发布 :a3, after a2, 2d
```

## 渲染失败处理

如果 `mmdc` 渲染失败：

- 先读取错误输出，不凭空猜测。
- 检查图表类型声明是否正确。
- 检查节点文本中的特殊符号是否需要引号。
- 检查关系符、冒号、逗号、日期格式和缩进。
- 如果错误指向浏览器可执行文件或 Puppeteer 缓存，按浏览器依赖问题处理。
- 只改 Mermaid 源码中必要的部分。
- 修复后重新运行 `mmdc` 验证。

## 交付要求

普通图表生成任务至少交付：

- Mermaid 源码。
- 如已渲染，提供源码和全部导出文件的可点击绝对路径链接。
- 明确说明实际保存位置；用户未指定时，说明使用了当前项目的 `docs/mermaid/`。
- 使用的 `mmdc` 版本。

链接格式示例：

```markdown
[Mermaid 源码](/绝对路径/docs/mermaid/业务流程.mmd)
[SVG 图表](/绝对路径/docs/mermaid/业务流程.svg)
```

安装或升级引导任务至少交付：

- 本机是否已安装 `mmdc`。
- 本机版本和 npm 最新版本。
- 是否建议安装或升级。
- 用户需要执行或已执行的命令。

## 公开仓库要求

- 项目内容使用中文编写。
- 不写入未获用户授权的外部参考项目名称、链接、克隆命令或关联说明。
- 用户明确要求时，README 可以展示 Mermaid 官方项目的公开图标、徽章、宣传图片和项目链接；这些内容必须直接指向官方资源。
- 不保留与本项目无关的第三方技能项目名称、链接、克隆命令或关联说明。
- 不写入本机用户隐私、临时文件路径、访问令牌或账号凭据。
- `README.md` 应说明安装位置、依赖命令和使用流程。
- 提交前检查 `git status`，确认只包含本项目需要的文件。
