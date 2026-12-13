# Contributing to OhMySkills

感谢关注并参与 OhMySkills 的共建。请遵循以下简洁规范以保持跨端体验与本地隐私承诺的一致性。

## 开发环境要求

- **Rust Toolchain**（用于 `ohmyskills-core`、`ohmyskills-cli` 与 Tauri 2 桌面端）
- **Node.js 18+**（用于构建 `dist-site/` 静态官网与 `dist-app/` 桌面端前端）

## 常用本地构建与验证

```bash
# 构建静态官网与桌面端前端
bash scripts/build-web.sh --all

# 构建与测试 Rust Core / CLI
cargo test --workspace
```

## 提交规范与隐私红线

1. **禁止提交运行时个人数据**：`~/.ohmyskills/`、`analytics.json`、`history.json` 及本机绝对路径（如 `/Users/...`）严禁写入仓库。
2. **桌面端零外部依赖**：`dist-app/` 必须保持 100% 离线可用，严禁向 `web/app/app.html` 注入第三方统计脚本或外部 CDN。
3. **单一真源（SSOT）**：编辑器列表以 `data/editors.json` 为准，修改后请执行 `bash scripts/build-web.sh` 校验。
4. **Release Notes 规范**：每个版本说明请聚焦「解决了什么实际痛点」与「受影响的端（Desktop / CLI / Site）」。
