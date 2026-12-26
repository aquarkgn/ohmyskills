# OhMySkills 部署运维指南 (Vercel + GitHub Releases + Homebrew)

静态官网产物由 `scripts/build-web.sh --site` 从 `web/` 生成到 `dist-site/`，通过 **Vercel** Git 集成自动构建部署；桌面端应用离线前端由 `scripts/build-web.sh --app` 独立输出至 `dist-app/`，全架构桌面端与 CLI 由 `.github/workflows/release.yml` 发布至 **GitHub Releases**。

---

## 1. 静态官网部署（Vercel）

1. Vercel 关联 `aquarkgn/ohmyskills` `main` 分支，自动执行 `bash scripts/build-web.sh --site` 并发布 `dist-site/`。
2. 线上核验：`https://ohmyskills-ten.vercel.app/`、`/changelog`、`/sitemap.xml`、`/robots.txt`、`/llms.txt`、`/release-fallback.js` 均应返回 HTTP `200`。
3. `dist-site/` 与 `dist-app/` 不入库：规则页（`rules/`）、`changelog/`、`sitemap.xml`、`robots.txt`、`llms.txt` 全部在构建时生成。

---

## 2. 发布前与发布后真实验证

```bash
bash scripts/release.sh --check                                   # 校验 VERSION 与 44 编辑器 SSOT
bash scripts/release.sh --gate                                    # 校验版本递增、有效变更与 CHANGELOG
bash scripts/build-web.sh --all                                   # 构建 dist-site/ 与 dist-app/
bash scripts/verify-release.sh --binary target/release/ohmyskills # 本地 CLI 全链路真实验证
bash scripts/verify-release.sh --tag v0.5.4 --require-signatures  # 下载线上发布包并核验 SHA256、Ed25519 签名与全部命令
```

## 3. Homebrew Formula 模板生成

```bash
bash scripts/gen-homebrew-formula.sh 0.5.4 ./SHA256SUMS.txt ./Formula/ohmyskills.rb
```

省略第二个参数时会自动拉取对应 GitHub Release 的 `SHA256SUMS.txt`。

## 4. 签名与公证 Secrets

- **Tauri 自动更新签名**（已配置）：`TAURI_SIGNING_PRIVATE_KEY`、`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`（`release.yml` 自动生成 `.sig` 并填入 `latest.json`）。
- **macOS 公证钩子**（可选）：`APPLE_CERTIFICATE`、`APPLE_CERTIFICATE_PASSWORD`、`APPLE_SIGNING_IDENTITY`、`APPLE_API_KEY`、`APPLE_API_ISSUER`、`APPLE_API_KEY_CONTENT`（或 `APPLE_ID` / `APPLE_PASSWORD` / `APPLE_TEAM_ID`）；未配置时自动回退至 ad-hoc 签名。

---

## 5. 自定义域名绑定

域名变更时同步修改 `web/seo/build-seo-pages.js` 的 `BASE_URL` 以及 `web/landing/index.html` 与 `web/app/app.html` 中的绝对链接。
