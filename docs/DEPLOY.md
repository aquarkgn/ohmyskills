# OhMySkills 部署运维指南 (Cloudflare Pages)

本项目为纯静态架构，静态官网产物由 `scripts/build-web.sh --site` 从 `web/` 生成到 `dist-site/`，无任何动态 API 或后端服务器依赖，推荐通过 **Cloudflare Pages** 进行全球 CDN 分发。桌面端应用前端则由 `scripts/build-web.sh --app` 独立输出至 `dist-app/`。

---

## 1. Cloudflare Pages 部署流程

### 方式 A：通过 GitHub 仓库自动持续集成 (推荐)
1. 在 GitHub 上创建仓库 `aquarkgn/ohmyskills`；
2. 登录 Cloudflare Dashboard -> **Workers & Pages** -> **Create application** -> **Pages** -> **Connect to Git**；
3. 选择 `ohmyskills` 仓库与 `main` 分支；
4. 构建配置：
   - **Framework preset**: `None`
   - **Build command**: `bash scripts/build-web.sh --site`
   - **Build output directory**: `dist-site`
5. 点击 **Save and Deploy** 即可完成全球发布。

### 方式 B：使用 Wrangler CLI 极速部署
```bash
bash scripts/build-web.sh --site

# 登录 Cloudflare 后部署构建产物
npx wrangler login
npx wrangler pages deploy dist-site --project-name=ohmyskills
```

> `dist/` 不入库：规则页（`rules/`）、`changelog/`、`sitemap.xml`、`robots.txt` 全部在构建时生成，避免源与产物分叉。

---

## 2. 发布前自检

```bash
bash scripts/release.sh --check   # 校验 VERSION 与各清单一致
bash scripts/build-web.sh         # 本地构建 dist-site/ 与 dist-app/，确认无报错
open dist-site/index.html         # 或 python3 -m http.server 39090 -d dist-site
```

桌面端（`OhMySkills.app`）中的工作台（`app.html`）通过 Tauri 原生 IPC 直接读取并扫描 `~/.ohmyskills/` 与本机各 AI 编辑器会话日志，不再依赖静态 HTML 回退。

---

## 3. 自定义域名绑定 (Custom Domains)
- 在 Cloudflare Pages 项目后台进入 **Custom domains**；
- 绑定 `ohmyskills.dev` (或 `ohmyskills.com` / `ohmyskills.org`)；
- 自动生成免费 SSL/TLS 证书并开启全球 HTTP/3 与 Brotli 极速压缩。
- 域名变更时同步修改：
  - `web/seo/build-seo-pages.js` 的 `BASE_URL`（canonical / sitemap / robots）
  - `web/landing/index.html` 与 `web/app/app.html` 中的绝对链接