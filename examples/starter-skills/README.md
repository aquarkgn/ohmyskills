# Starter Skills 技能包

一组开箱即用的通用技能示例，配合 OhMySkills 使用。把它们放进技能库目录（默认识别 `~/Skills`），运行一次 `ohmyskills sync`，即可软链同步到 Cursor、Claude Code、Codex、Antigravity 等 AI 助手的全局技能目录。

## 使用方法

```bash
# 1. 将本目录下的技能文件夹复制到你的技能库（默认 ~/Skills）
cp -R examples/starter-skills/mermaid-skill ~/Skills/
cp -R examples/starter-skills/requirement-research ~/Skills/
cp -R examples/starter-skills/ai-model-download ~/Skills/

# 2. 预览同步计划
ohmyskills sync --dry-run

# 3. 正式同步（旧软链会先备份到 ~/.ohmyskills/backups/）
ohmyskills sync
```

## 包含技能

| 技能 | 用途 |
| :--- | :--- |
| `mermaid-skill` | 基于 Mermaid CLI 的中文图表技能：检查环境、生成源码、渲染图片、排查语法 |
| `skills/one-click-flowchart` | 一句话生成流程图 |
| `skills/one-click-mindmap` | 一句话生成思维导图 |
| `skills/one-click-uml` | 一句话生成 UML 图 |
| `skills/one-click-business-process` | 一句话生成业务流程图 |
| `requirement-research` | 需求调研：用公开可验证数据做产品方向判断，给出明确立场结论 |
| `ai-model-download` | AI 模型极速下载：断点续传、多线程、镜像切换 |

每个技能目录内都有 `SKILL.md` 说明触发条件与执行方式，建议先阅读再启用。

## 说明

- 本包内容来自作者的日常自用技能库，已做脱敏整理；技能中的脚本仅调用公开资源（如 Mermaid CLI、Hugging Face）。
- 未启用 `skills/` 下的 one-click 系列时，可只复制 `mermaid-skill` 主目录。
- 若需要按研发角色一次启用多技能与安全约束模板，请参见 [../starter-packs/README.md](../starter-packs/README.md)。
