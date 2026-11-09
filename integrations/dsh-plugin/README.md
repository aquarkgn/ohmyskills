# integrations/dsh-plugin — OhMySkills 面板 for DeepSeek Harness

输入框内的 OhMySkills 技能路由面板：当前草稿匹配的技能建议、历史会话检索、场景提示词，默认折叠为一条建议横条，`⌘K` / `Ctrl+K` 展开。

本目录随核心仓库一起版本化；版本号来自仓库根部的 `VERSION`，许可证与仓库一致为 BSL 1.1（`src/package.json` 的 `license` 字段随仓库统一）。

---

## 目录

| 路径 | 内容 |
| :--- | :--- |
| `src/client.js` | 面板源码（草稿监听、路由、历史检索、场景提示词、键盘交互），构建时与 `session-guard.js`、`stage1/data.js` 拼接成 `lib/client.js` |
| `src/session-guard.js` | 面板注册前的会话守卫 |
| `src/index.js` | Host 侧入口（纯客户端插件，Host 保持 inert） |
| `src/package.json` | 插件清单模板，`version` 由 `VERSION` 覆盖 |
| `src/cordis.patch.yml` | Loader patch，插入 `ohmyskills-peek` 一行 |
| `src/icon.svg` | 插件图标 |
| `stage1/data.js` | 内置快照（112 技能 + 400 会话），由 `regen-data.py` 重新生成 |
| `reference/prompt-peek.orig/` | 改造前的原始 `prompt-peek` 插件，回滚参考 |
| `docs/*.png` | 面板各状态渲染截图 |
| `build/` | 构建产物，可直接安装 |

> `src/catalog.rs` / `src/server.rs` 是插件依赖的 `ohmyskills serve` 实现（路由、检索、SKILL.md 预览），目前尚未并入 `src/crates/ohmyskills-core`；后续应把 `get_catalog_dir()` / `get_ohmyskills_dir()` / `dirs_home()` 上收到 core，消除两套路由实现。

---

## 构建与安装

```bash
# 在仓库根目录执行
node integrations/dsh-plugin/build.cjs      # -> integrations/dsh-plugin/build/
bash scripts/install-dsh-plugin.sh          # 构建并拷入 DSH profile 的链接目录
```

安装目标默认为 `~/Documents/deepseek-harness/default-workspace/prompt-peek`（profile 用 `link:` 指向该路径的 `dsh-plugin-prompt-peek` 包名，包内自报 `dsh-plugin-ohmyskills-peek`）。换机器或换 profile 时把目标目录作为第一个参数传入。

安装后刷新 DSH Web 页面即可加载新的客户端 bundle。

---

## 验证记录

| 项 | 结果 |
| :--- | :--- |
| `lib/client.js` 与迁移前旧产对比 | 字节一致（迁移前后行为不变） |
| 查询解码、JSON 转义、路径穿越、重叠匹配单测 | 6 passed |
| `/health` `/route` `/search` `/skill/:name/doc` `POST /record` | 全部 200 |
| 面板 → 服务 | `remoteRoute` / `remoteSearch` / `fetchDoc` / `recordUsage` 打通 |
| 内置快照 | 112 技能 + 400 会话，81 KB raw / 35 KB gzip |
| 边界 | 输入 `/` 或 `@` 时面板让位给原生菜单；`@[chip](...)` 草稿自动归一化 |

## 已知限制

- 紧凑横条形态下 `↑↓` / `⏎` 不接管键盘（仅在展开后的宽面板中生效），需要先点开横条或按 `⌘K` 再用方向键。
- 服务 `ohmyskills serve`（`127.0.0.1:39091`）非常驻；未运行时面板自动回退内置快照，页脚显示「内置快照」。