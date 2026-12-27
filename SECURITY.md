# 安全策略 (Security Policy)

OhMySkills 坚持 **100% 零后端纯本地** 与 **MIT 开源** 架构原则。所有规则体检、会话扫描、跨编辑器软链同步与私有技能源管理均在用户本机执行，不上传私有代码、规则或会话内容。

## 支持的版本

| 版本系列 | 安全修复支持状态 |
| :--- | :--- |
| `0.6.x`（当前最新） | 支持 |
| `<= 0.5.x` | 不再单独维护，请升级至最新 `0.6.x` |

## 核心安全边界与防护机制

- **私有源凭据脱敏**：`~/.ohmyskills/sources.json` 严禁保存明文 Token，仅允许通过 `auth_env` 引用环境变量名。
- **默认 Fail-Closed 安装拦截**：`ohmyskills source sync` 与 `skill check` 默认调用 `scan_skill_security` 检查危险 Shell、明文密钥与提示词注入风险，`error` 级风险默认拦截。
- **客户端更新双校验**：Tauri 桌面端自动更新采用真实字节下载、SHA-256 哈希校验、Ed25519 minisign 签名校验与两段式手动确认安装。
- **最小权限 WebView 与子进程调用**：桌面端与 VS Code / Cursor 扩展强制 `script-src-attr 'none'`；IDE 扩展调用本地 CLI 一律使用 `execFile` 参数数组，禁止 shell 拼接。
- **无秘密遥测与可关闭安装统计**：CLI 与桌面端零远程遥测；仅 `install.sh` 在安装成功后发送单次匿名统计（`os`、`arch`、`version`），可通过 `OHMYSKILLS_NO_TELEMETRY=1` 或 `DO_NOT_TRACK=1` 完全关闭。
- **安全自动修复约束**：`ohmyskills audit --fix` 仅对确定性、幂等的规则元信息问题生成补丁，支持 `--dry-run` 预览，绝不静默修改规则正文或消除安全告警。

## 漏洞报告方式

若发现安全漏洞、凭据泄露风险、命令注入或签名校验绕过问题，请勿直接提交包含利用细节的公开 Issue，建议通过以下渠道私下反馈：

1. GitHub Security Advisories：`https://github.com/aquarkgn/ohmyskills/security/advisories/new`
2. 报告内容建议包含：受影响版本、操作系统与架构、最小复现步骤、预期与实际行为、以及影响评估。

我们会在确认收悉后尽快评估并优先发布补丁版本（目标 7 个工作日内给出初步响应）。
