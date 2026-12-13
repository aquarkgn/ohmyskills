# OhMySkills 项目全景与运维发布手册

> [!IMPORTANT]
> **Source-Available 与轻量工具属性**：本项目许可为 BSL 1.1（source-available，2030-01-01 转为 Apache 2.0）。核心交付面为浏览器客户端工作台（Client-side Web Workbench），无服务端；Rust CLI 与 Tauri 桌面端只做本地能力，不引入托管后端。

---

## 1. 项目说明 (Project Overview)

OhMySkills 是专为现代 AI 编程助手（Cursor、Claude Code、Antigravity、Windsurf、Copilot、Copilot CLI 及 DeepSeek Harness）打造的**AI 技能与规则全流程治理工具**。

对标 `oh-my-zsh` 统一终端配置的心智，OhMySkills 解决开发者在规则库爆发期面临的**上下文窗口膨胀（Context Window Bloat）、规则相互冲突（Rules Collision）、配置碎片化（Configuration Drift）及缺乏可视化索引（Lack of Catalog）**三大痛点。

### 四个交付面（共享同一 Rust 核心）

| 交付面 | 位置 | 说明 |
| :--- | :--- | :--- |
| 落地页 | `web/landing/` | 公开托管于 Cloudflare Pages |
| 工作台与分析 | `web/app/` | 本地三维度会话分析、技能画像、规则体检 |
| 原生 CLI | `src/crates/` | `ohmyskills scan / compile / tokens / sponsor` |
| 桌面端 | `src/desktop/` | Tauri 2 打包的工作台 |
| DSH 插件 | `integrations/dsh-plugin/` | 输入框内的技能路由面板 |

### 核心特性
- **100% 浏览器客户端零隐私泄露**：File System Access API 与 HTML5 拖拽，纯本地内存解析，不上传任何私有规则。
- **智能体检与 Token 膨胀量化 (Doctor & Linter)**：frontmatter 语法、死链、重名、模糊指令诊断，并给出 A~F 健康评级。
- **交互式技能卡片广场 (Interactive Catalog)**：领域标签、意图关键词、场景提示词，全文模糊检索。
- **单点动态路由编译器 (Meta-Router Compiler)**：将 50+ 分散长尾规则合成 1 条按需加载的路由 Prompt。
- **全格式双向导出 (Universal Exporter)**：`.cursor/rules` / `.skills` ZIP 归档，或单文件离线 HTML 看板。

---

## 2. 目录架构说明 (Directory Structure)

```
OhMySkills/
├── VERSION                 # 唯一版本号来源（Cargo / Tauri / 插件构建时读取）
├── Cargo.toml              # Rust workspace（crates + desktop）
├── README.md
├── LICENSE                 # BSL 1.1
├── docs/                   # 本手册、路线图、部署指南
│   ├── PROJECT_INFO.md
│   ├── PROJECT_PLAN.md
│   └── DEPLOY.md
├── web/                    # ── 纯前端交付面 ──
│   ├── landing/index.html  # 落地页
│   ├── app/app.html        # 工作台与分析平台
│   ├── shared/             # parser / doctor / router / i18n / registries /
│   │                       # presets / samples / editors / changelog / analytics / bridge
│   ├── seo/                # build-seo-pages.js（生成 rules/changelog/sitemap）
│   └── assets/             # logo / favicon / 编辑器图标
├── src/
│   ├── crates/             # ohmyskills-core、ohmyskills-cli
│   └── desktop/tauri/      # Tauri 桌面端
├── integrations/
│   └── dsh-plugin/         # DeepSeek Harness 客户端插件
│       ├── src/            # client.js / session-guard.js / index.js / 清单模板
│       ├── stage1/         # 内置技能快照 data.js
│       ├── reference/      # 改造前的 prompt-peek 原始插件（回滚用）
│       └── build/          # 构建产物（可直接安装到 DSH profile）
├── data/                   # registry.json / sponsor.json（可发布元数据）
├── scripts/                # build-web.sh / release.sh / install-dsh-plugin.sh
├── tests/fixtures/         # 引擎测试用样例规则
└── .planning/              # 阶段性开发计划归档
```

**不进入版本库的内容**：`dist-site/`、`dist-app/`、`dist/`、`rules/`、`changelog/`、`sitemap.xml`、`robots.txt`、`target/`、`desktop/tauri/gen/`，以及 `data/analytics.json`、`data/history.json`（属于 `~/.ohmyskills/` 的运行时数据）。

---

## 3. 部署与环境拓扑 (Deployment & Topology)

| 环境类型 | 访问端点 (URL) | 部署载体 | 状态 |
| :--- | :--- | :--- | :--- |
| **正式生产环境（当前）** | [https://ohmyskills-ten.vercel.app](https://ohmyskills-ten.vercel.app) | Vercel（Build output: `dist-site`） | 已上线 |
| **正式主域名（规划）** | [https://ohmyskills.dev](https://ohmyskills.dev) | Cloudflare Pages / Vercel 自定义域名 | 规划绑定 |
| **本地预览服务** | [http://localhost:39090](http://localhost:39090) | `python3 -m http.server 39090 -d dist-site` | 可用 |
| **本地插件服务** | `127.0.0.1:39091` | `ohmyskills serve`（面板自动回退内置快照） | 插件侧实现 |

---

## 4. 本地启动与调试命令

```bash
# 1) 构建静态站点与桌面端前端（web/ -> dist-site/ & dist-app/）
bash scripts/build-web.sh

# 2) 本地预览官网与 SEO 目录
python3 -m http.server 39090 -d dist-site
open http://localhost:39090/

# 3) 构建 CLI 并分别执行个人扫描与项目规则审计
cargo build --release -p ohmyskills-cli
./target/release/ohmyskills scan
./target/release/ohmyskills audit tests/fixtures/rules

# 4) 构建并安装 DSH 插件
bash scripts/install-dsh-plugin.sh

# 5) 版本一致性检查
bash scripts/release.sh --check
```