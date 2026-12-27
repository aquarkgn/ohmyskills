# Starter Packs 通用角色包样板

一组面向日常工程场景的通用角色包清单（不依赖单一工作流套件，不包含任何明文密钥或个人本机路径），用于配合 OhMySkills 的技能库同步、规则体检与后续 `TeamPack` 打包/校验能力（`TEAM_PACK_SCHEMA_VERSION = 1`）。

## 包清单

| 文件 | 适用角色 | 核心技能与规则目标 | 预期收益 |
| :--- | :--- | :--- | :--- |
| [frontend-engineer.pack.json](frontend-engineer.pack.json) | 前端研发 | UI 规范、组件测试、构建性能、规则瘦身 | 将常驻样式与框架规则转为按需路由 |
| [backend-api.pack.json](backend-api.pack.json) | 后端接口 | 错误处理、迁移安全、接口契约与安全审查 | 降低跨语言规范混用与注入风险 |
| [code-review.pack.json](code-review.pack.json) | 代码审查 | Diff 评审、安全红线检查、最小改动原则 | 统一审查清单并支持跨助手复用 |
| [testing-qa.pack.json](testing-qa.pack.json) | 测试验收 | 单测边界、E2E 回归与真实验证策略 | 减少 mock 滥用与过度回归 |
| [product-research.pack.json](product-research.pack.json) | 产品调研 | 公开证据调研、流程图/UML 表达、结构化评审 | 统一输出结构与证据引用标准 |

## 安全约定

- 清单内 `recommended_mcp_tools` 仅声明工具名，**严禁保存 Token、Cookie、私钥或带凭据 URL**。
- `auth_env`（如后续扩展）仅允许填写环境变量名。
- 所有技能安装前均须通过 `ohmyskills skill check` / `scan_skill_security` 默认 Fail-Closed 检查。
