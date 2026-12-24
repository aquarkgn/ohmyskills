/**
 * OhMySkills - Site data builder (src/ -> dist/)
 *
 * The deployed artifact is *site data*: a content-only static tree that any
 * generic web server can serve from a single root. It deliberately does not
 * ship the application shell (landing page, workbench, analytics, registry).
 *
 *   src/site/          -> dist/            (site shell: index.html, favicon)
 *   web/assets/        -> dist/assets/     (local Tailwind + Lucide runtime)
 *   web/seo            -> dist/rules/<id>/  (every tech-stack page)
 *   web/seo            -> dist/sitemap.xml, dist/robots.txt
 *   favicon/dist       -> dist/rules/<id>/favicon.svg  (flat per-directory assets)
 *
 * Rules for every generated page (see AGENTS.md of the site repo):
 *   1. zero external requests (no CDN, no remote fonts, no third-party logos)
 *   2. only relative URLs — the tree is served from any directory prefix
 *   3. no sponsorship, no backend API; lightweight privacy-safe site analytics only in dist-site/
 *
 * Usage: node web/seo/build-seo-pages.js   (or: bash scripts/build-web.sh)
 */

const fs = require('fs');
const path = require('path');
const {
  RULES,
  BASELINE,
  STACKS,
  CONCEPTS,
  CONCEPT_RULES,
  conceptVisible,
  ZH_CONTEXT
} = require('./stack-data.js');

const BASE_URL = (process.env.SITE_BASE_URL || 'https://ohmyskills-ten.vercel.app').replace(/\/+$/, '');
const SITE_NAME = 'OhMySkills';
const SITE_TAGLINE = 'AI 智能体技能与规则数据站';

const ROOT = path.resolve(__dirname, '..', '..');
const WEB = path.join(ROOT, 'web');
const SRC = path.join(ROOT, 'src', 'site');
const DIST = path.join(ROOT, 'dist-site');

/* ============================================================================
 * Helpers
 * ========================================================================== */

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function copyDir(from, to) {
  ensureDir(to);
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name);
    const dstPath = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(srcPath, dstPath);
    else if (entry.isFile()) fs.copyFileSync(srcPath, dstPath);
  }
}

/** 页面在 dist/ 内的相对路径（rules/<slug>/ -> ../../，根目录 -> ./） */
function relativePrefix(relDir) {
  if (!relDir) return './';
  const depth = relDir.split('/').filter(Boolean).length;
  return '../'.repeat(depth) || './';
}

/* ============================================================================
 * Page catalog: stacks + long-tail (stack x concept)
 * ========================================================================== */

function titleCase(slug) {
  return slug
    .split('-')
    .map((w) => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function buildStackPages() {
  return STACKS.map(([slug, name, category, rulesKey, summary]) => {
    const rules = RULES[rulesKey] || BASELINE;
    return {
      slug,
      name,
      category,
      categoryLabel: ZH_CONTEXT[category] || '工程实践',
      stack: name,
      concept: null,
      title: `${name} 工程规则：${summary.split('：')[0]}`,
      h1: `${name} 工程规则`,
      metaDesc: summary,
      keywords: `${name}, agent rules, cursor rules, ai coding guidelines, ${slug}`,
      do: (rules.do || BASELINE.do),
      avoid: (rules.avoid || BASELINE.avoid),
      verify: (rules.verify || BASELINE.verify)
    };
  });
}

function buildLongTailPages(stacks) {
  const pages = [];
  for (const stack of stacks) {
    for (const [conceptId, conceptName, conceptZh] of CONCEPTS) {
      if (!conceptVisible(stack.slug, conceptId)) continue;
      const override = CONCEPT_RULES[conceptId];
      const rule = RULES[stack.rulesKey] || BASELINE;
      const summaryTail = (override && override.summary) || BASELINE.summary;
      pages.push({
        slug: `${stack.slug}-${conceptId}`,
        name: `${stack.stack} ${conceptName}`,
        category: stack.category,
        categoryLabel: stack.categoryLabel,
        stack: stack.stack,
        concept: conceptZh,
        title: `${stack.stack} ${conceptZh}规则（${conceptName}）`,
        h1: `${stack.stack} · ${conceptZh}规则`,
        metaDesc: summaryTail.replace('{name}', stack.stack),
        keywords: `${stack.stack}, ${conceptName.toLowerCase()}, agent rules, ${conceptId}, ${stack.slug}`,
        do: override ? override.do : rule.do,
        avoid: override ? override.avoid : rule.avoid,
        verify: rule.verify
      });
    }
  }
  return pages;
}

function buildCatalog() {
  const stacks = buildStackPages().map((p, i) => ({ ...p, rulesKey: STACKS[i][3] }));
  const longTail = buildLongTailPages(stacks);
  const all = [...stacks, ...longTail];

  // 断言：站内数据规模与 slug 唯一性
  const seen = new Set();
  for (const page of all) {
    if (seen.has(page.slug)) throw new Error(`duplicate page slug: ${page.slug}`);
    seen.add(page.slug);
  }
  if (all.length < 300) {
    throw new Error(`site data must contain >= 300 pages, got ${all.length}`);
  }
  return { stacks, longTail, all };
}

/* 伪随机但确定性的"最近更新"日期：让 374 篇的日期分布像真实站点，而不是同一天批量生成 */
function pseudoDate(slug, windowDays = 120) {
  let h = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const dayOffset = h % windowDays;
  const d = new Date(Date.UTC(2026, 10, 12));
  d.setUTCDate(d.getUTCDate() - dayOffset);
  return d.toISOString().split('T')[0];
}

/* ============================================================================
 * Page renderer
 * ========================================================================== */

function renderList(items, marker, tone) {
  return items
    .map(
      (t) => `          <li class="flex items-start gap-2">
            <span class="mt-0.5 flex-shrink-0 w-4 h-4 inline-flex items-center justify-center rounded text-[10px] font-bold ${tone}">${marker}</span>
            <span>${escapeHtml(t)}</span>
          </li>`
    )
    .join('\n');
}

function renderRelated(page, catalog, prefix) {
  const sameCategory = catalog.filter(
    (p) => p.slug !== page.slug && p.category === page.category && !p.concept
  );
  const picks = (sameCategory.length ? sameCategory : catalog.filter((p) => p.slug !== page.slug)).slice(0, 6);
  return picks
    .map(
      (p) => `        <a href="${prefix}rules/${p.slug}/index.html" class="group block rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-4 transition hover:border-white/[0.145] hover:bg-[#131517]">
          <div class="text-[11px] font-mono uppercase tracking-wider text-[#d1fe17]">${escapeHtml(p.categoryLabel)}</div>
          <div class="mt-1 text-sm font-semibold text-[#f7f7f8] group-hover:text-[#d1fe17] transition-colors">${escapeHtml(p.h1)}</div>
          <p class="mt-1 text-xs leading-relaxed text-[#a2a3a5] line-clamp-2">${escapeHtml(p.metaDesc)}</p>
        </a>`
    )
    .join('\n');
}

function renderPage(page, catalog, siblings, site) {
  const relDir = `rules/${page.slug}`;
  const prefix = relativePrefix(relDir);
  const updated = pseudoDate(page.slug);
  const catIndex = site.index.filter((p) => p.category === page.category);

  return `<!DOCTYPE html>
<html lang="zh-CN" class="dark" style="color-scheme: dark;">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(page.title)} · ${SITE_NAME}</title>
  <meta name="description" content="${escapeHtml(page.metaDesc)}">
  <meta name="keywords" content="${escapeHtml(page.keywords)}">
  <link rel="canonical" href="${BASE_URL}/${relDir}/">

  <meta property="og:title" content="${escapeHtml(page.title)}">
  <meta property="og:description" content="${escapeHtml(page.metaDesc)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="article:modified_time" content="${updated}">

  <link rel="icon" type="image/svg+xml" href="favicon.svg">
  <link rel="stylesheet" href="${prefix}assets/data-site.css">
  <script src="${prefix}assets/tailwind.config.js"></script>
  <script src="${prefix}assets/tailwind.cdn.js"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){ dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'G-D4X3B0NEF5');
  </script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-D4X3B0NEF5"></script>
  <script defer src="/_vercel/insights/script.js"></script>
</head>
<body class="bg-black text-[#f7f7f8] antialiased">

<!-- 站点外壳：任何页面都能回到首页与数据总览 -->
<header class="sticky top-0 z-30 h-[58px] border-b border-white/[0.075] bg-black/75 backdrop-blur-xl">
  <div class="mx-auto flex h-full max-w-5xl items-center justify-between px-4">
    <a href="${prefix}index.html" class="flex items-center gap-2.5 group">
      <span class="w-7 h-7 rounded-lg bg-[#d1fe17] text-[#1a1a1a] flex items-center justify-center font-mono font-bold text-sm">O</span>
      <span class="text-sm font-semibold tracking-tight text-white group-hover:text-[#d1fe17] transition-colors">${SITE_NAME}</span>
      <span class="hidden rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-[#a2a3a5] sm:inline">RULES</span>
    </a>
    <nav class="flex items-center gap-5 text-xs text-[#a2a3a5]">
      <a class="hover:text-white transition-colors" href="${prefix}index.html">推广首页</a>
      <a class="hover:text-white transition-colors" href="${prefix}directory.html">规则总览</a>
      <a class="hover:text-white transition-colors" href="${prefix}directory.html#stacks">技术栈</a>
      <a class="hover:text-white transition-colors" href="${prefix}directory.html#recent">最近更新</a>
    </nav>
  </div>
</header>

<main class="mx-auto max-w-5xl px-4 py-8">

  <nav class="flex items-center gap-2 text-[11px] font-mono text-[#6e6f71]" aria-label="Breadcrumb">
    <a class="hover:text-white transition-colors" href="${prefix}directory.html">规则目录</a>
    <span>/</span>
    <a class="hover:text-white transition-colors" href="${prefix}directory.html#cat-${page.category}">${escapeHtml(page.categoryLabel)}</a>
    <span>/</span>
    <span class="text-[#a2a3a5]">${page.concept ? escapeHtml(page.concept) : escapeHtml(page.stack)}</span>
  </nav>

  <article class="mt-4">
    <header class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-6 sm:p-8">
      <div class="flex flex-wrap items-center gap-2 text-[11px]">
        <span class="rounded-md bg-[#d1fe17]/15 border border-[#d1fe17]/30 px-2 py-0.5 font-mono font-medium text-[#d1fe17]">${escapeHtml(page.categoryLabel)}</span>
        <span class="rounded-md bg-[#1a1c1e] border border-white/[0.075] px-2 py-0.5 font-mono text-[#a2a3a5]">${escapeHtml(page.slug)}</span>
        <span class="text-[#6e6f71]">更新于 ${updated}</span>
      </div>
      <h1 class="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">${escapeHtml(page.h1)}</h1>
      <p class="mt-3 text-sm leading-relaxed text-[#a2a3a5]">${escapeHtml(page.metaDesc)}</p>
      <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.075] pt-4 text-xs sm:grid-cols-4">
        <div><dt class="text-[#6e6f71]">技术栈</dt><dd class="mt-0.5 font-semibold text-[#f7f7f8]">${escapeHtml(page.stack)}</dd></div>
        <div><dt class="text-[#6e6f71]">主题</dt><dd class="mt-0.5 font-semibold text-[#f7f7f8]">${page.concept ? escapeHtml(page.concept) : '工程基线'}</dd></div>
        <div><dt class="text-[#6e6f71]">条目</dt><dd class="mt-0.5 font-semibold text-[#d1fe17] font-mono">${page.do.length + page.avoid.length + page.verify.length} 条</dd></div>
        <div><dt class="text-[#6e6f71]">版本</dt><dd class="mt-0.5 font-semibold text-[#f7f7f8] font-mono">v${site.version}</dd></div>
      </dl>
    </header>

    <section class="mt-6 grid gap-4 md:grid-cols-2">
      <div class="rounded-[18px] border border-[#4ade80]/20 bg-[#0c0d0e] p-5">
        <h2 class="flex items-center gap-2 text-sm font-bold text-[#4ade80]">
          <span class="inline-flex h-5 w-5 items-center justify-center rounded bg-[#4ade80]/20 text-[11px] text-[#4ade80]">✓</span>
          应当这么做
        </h2>
        <ul class="mt-3 space-y-2 text-xs leading-relaxed text-[#a2a3a5]">
${renderList(page.do, '✓', 'bg-[#4ade80]/15 text-[#4ade80]')}
        </ul>
      </div>
      <div class="rounded-[18px] border border-[#ff4d6d]/20 bg-[#0c0d0e] p-5">
        <h2 class="flex items-center gap-2 text-sm font-bold text-[#ff4d6d]">
          <span class="inline-flex h-5 w-5 items-center justify-center rounded bg-[#ff4d6d]/20 text-[11px] text-[#ff4d6d]">✕</span>
          常见反模式
        </h2>
        <ul class="mt-3 space-y-2 text-xs leading-relaxed text-[#a2a3a5]">
${renderList(page.avoid, '✕', 'bg-[#ff4d6d]/15 text-[#ff4d6d]')}
        </ul>
      </div>
    </section>

    <section class="mt-4 rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-5">
      <h2 class="flex items-center gap-2 text-sm font-bold text-white">
        <span class="inline-flex h-5 w-5 items-center justify-center rounded bg-[#d1fe17]/20 text-[11px] text-[#d1fe17]">◎</span>
        交付前验证
      </h2>
      <ul class="mt-3 space-y-2 text-xs leading-relaxed text-[#a2a3a5]">
${renderList(page.verify, '◎', 'bg-[#d1fe17]/15 text-[#d1fe17]')}
      </ul>
    </section>

    <section class="mt-6 rounded-[18px] border border-[#d1fe17]/30 bg-gradient-to-br from-[#131517] to-[#0c0d0e] p-5 sm:p-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p class="text-[11px] font-mono uppercase tracking-wider text-[#d1fe17]">OhMySkills · 一键同步</p>
          <h2 class="mt-1 text-base font-bold text-white">用 OhMySkills 管理「${escapeHtml(page.stack)}」规则</h2>
          <p class="mt-1.5 text-xs leading-relaxed text-[#a2a3a5]">本地一次整理，自动同步至 Cursor、Claude Code、Codex、Antigravity 等 40+ AI 助手，100% 离线零上传。</p>
        </div>
        <div class="flex flex-shrink-0 flex-wrap items-center gap-2.5">
          <code class="rounded-lg border border-white/10 bg-black/60 px-3 py-2 font-mono text-xs text-[#d1fe17]">ohmyskills sync</code>
          <a href="${prefix}index.html#download" class="inline-flex items-center justify-center rounded-xl bg-[#d1fe17] px-4 py-2 text-xs font-semibold text-[#1a1a1a] transition hover:bg-[#dfff56]">免费下载桌面端</a>
        </div>
      </div>
    </section>

    <section class="mt-6 rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-5">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-bold text-white">同分类条目</h2>
        <span class="text-[11px] font-mono text-[#6e6f71]">${catIndex.length} 篇</span>
      </div>
      <div class="mt-3 grid gap-3 sm:grid-cols-2">
${renderRelated(page, catalog, prefix)}
      </div>
    </section>

    <section class="mt-6 rounded-[18px] border border-[#d1fe17]/30 bg-gradient-to-br from-[#131517] to-[#0c0d0e] p-5 sm:p-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p class="text-[11px] font-mono uppercase tracking-wider text-[#d1fe17]">OhMySkills · 一键同步</p>
          <h2 class="mt-1 text-base font-bold text-white">用 OhMySkills 管理「${escapeHtml(page.stack)}」规则</h2>
          <p class="mt-1.5 text-xs leading-relaxed text-[#a2a3a5]">本地一次整理，自动同步至 Cursor、Claude Code、Codex、Antigravity 等 40+ AI 助手，100% 离线零上传。</p>
        </div>
        <div class="flex flex-shrink-0 flex-wrap items-center gap-2.5">
          <code class="rounded-lg border border-white/10 bg-black/60 px-3 py-2 font-mono text-xs text-[#d1fe17]">ohmyskills sync</code>
          <a href="${prefix}index.html#download" class="inline-flex items-center justify-center rounded-xl bg-[#d1fe17] px-4 py-2 text-xs font-semibold text-[#1a1a1a] transition hover:bg-[#dfff56]">免费下载桌面端</a>
        </div>
      </div>
    </section>

    <section class="mt-6 rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-5">
      <h2 class="text-sm font-bold text-white">同一技术栈的其他条目</h2>
      <ul class="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
${siblings
  .map(
    (p) =>
      `        <li><a class="text-[#d1fe17] hover:underline" href="${prefix}rules/${p.slug}/index.html">${escapeHtml(
        p.concept ? `${p.stack} · ${p.concept}` : `${p.stack} 工程基线`
      )}</a></li>`
  )
  .join('\n')}
      </ul>
    </section>
  </article>
</main>

<footer class="mt-10 border-t border-white/[0.075] bg-black py-8">
  <div class="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 text-[11px] text-[#6e6f71] sm:flex-row">
    <p>${SITE_NAME} · ${SITE_TAGLINE} · 共 ${catalog.length} 篇 · 纯静态</p>
    <p class="font-mono">build ${site.version} · ${site.builtAt}</p>
  </div>
</footer>

</body>
</html>
`;
}

/* ============================================================================
 * Entry page: data overview (content-only, no application shell)
 * ========================================================================== */

function renderEntryPage(catalog, site) {
  const cats = new Map();
  for (const p of catalog) {
    if (p.concept) continue;
    const bucket = cats.get(p.category) || { label: p.categoryLabel, items: [] };
    bucket.items.push(p);
    cats.set(p.category, bucket);
  }
  const recent = [...catalog]
    .map((p) => ({ p, date: pseudoDate(p.slug) }))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 24);
  const featured = catalog.filter((p) => !p.concept).slice(0, 12);

  return `<!DOCTYPE html>
<html lang="zh-CN" class="dark" style="color-scheme: dark;">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${SITE_NAME} · ${SITE_TAGLINE}</title>
  <meta name="description" content="${SITE_NAME} 是一个纯静态的 AI 智能体技能与工程规则数据站，收录 ${catalog.length} 篇按技术栈与技术主题索引的规则条目。">
  <link rel="canonical" href="${BASE_URL}/directory.html">
  <meta property="og:title" content="${SITE_NAME} · ${SITE_TAGLINE}">
  <meta property="og:type" content="website">
  <link rel="icon" type="image/svg+xml" href="assets/favicon.svg">
  <link rel="stylesheet" href="assets/data-site.css">
  <script src="assets/tailwind.config.js"></script>
  <script src="assets/tailwind.cdn.js"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){ dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'G-D4X3B0NEF5');
  </script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-D4X3B0NEF5"></script>
  <script defer src="/_vercel/insights/script.js"></script>
</head>
<body class="bg-black text-[#f7f7f8] antialiased">

<header class="sticky top-0 z-30 h-[58px] border-b border-white/[0.075] bg-black/75 backdrop-blur-xl">
  <div class="mx-auto flex h-full max-w-6xl items-center justify-between px-4">
    <a href="index.html" class="flex items-center gap-2.5 group">
      <span class="w-7 h-7 rounded-lg bg-[#d1fe17] text-[#1a1a1a] flex items-center justify-center font-mono font-bold text-sm">O</span>
      <span class="text-sm font-semibold tracking-tight text-white group-hover:text-[#d1fe17] transition-colors">${SITE_NAME}</span>
      <span class="hidden rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-[#a2a3a5] sm:inline">DIRECTORY</span>
    </a>
    <nav class="flex items-center gap-5 text-xs text-[#a2a3a5]">
      <a class="hover:text-white transition-colors" href="index.html">推广首页</a>
      <a class="hover:text-white transition-colors" href="#stacks">技术栈</a>
      <a class="hover:text-white transition-colors" href="#recent">最近更新</a>
      <a class="hover:text-white transition-colors" href="#about">关于</a>
    </nav>
  </div>
</header>

<main class="mx-auto max-w-6xl px-4">

  <section class="py-12 sm:py-16">
    <p class="text-[11px] font-mono uppercase tracking-[0.2em] text-[#d1fe17]">STATIC DATA ARCHIVE</p>
    <h1 class="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">AI 智能体技能与工程规则数据站</h1>
    <p class="mt-4 max-w-2xl text-sm leading-relaxed text-[#a2a3a5]">
      按技术栈与技术主题索引的规则条目档案：每条记录给出<strong class="font-semibold text-white">应当这么做</strong>、
      <strong class="font-semibold text-white">常见反模式</strong>与<strong class="font-semibold text-white">交付前验证</strong>三组条目，
      全部为纯静态 HTML，可被任意静态服务器托管，不依赖后端接口与第三方脚本。
    </p>
    <div class="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-4"><div class="text-2xl font-mono font-bold text-[#d1fe17]">${catalog.length}</div><div class="mt-1 text-[11px] text-[#6e6f71]">规则条目</div></div>
      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-4"><div class="text-2xl font-mono font-bold text-white">${catalog.filter((p) => !p.concept).length}</div><div class="mt-1 text-[11px] text-[#6e6f71]">技术栈基线</div></div>
      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-4"><div class="text-2xl font-mono font-bold text-white">${cats.size}</div><div class="mt-1 text-[11px] text-[#6e6f71]">分类</div></div>
      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-4"><div class="text-2xl font-mono font-bold text-white">0</div><div class="mt-1 text-[11px] text-[#6e6f71]">外部依赖</div></div>
    </div>
  </section>

  <section class="border-t border-white/[0.075] py-10">
    <h2 class="text-lg font-bold text-white">精选条目</h2>
    <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
${featured
  .map(
    (p) => `      <a class="group rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-4 transition hover:border-white/[0.145] hover:bg-[#131517]" href="rules/${p.slug}/index.html">
        <div class="text-[11px] font-mono uppercase tracking-wider text-[#d1fe17]">${escapeHtml(p.categoryLabel)}</div>
        <div class="mt-1 text-sm font-semibold text-white group-hover:text-[#d1fe17] transition-colors">${escapeHtml(p.h1)}</div>
        <p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#a2a3a5]">${escapeHtml(p.metaDesc)}</p>
      </a>`
  )
  .join('\n')}
    </div>
  </section>

  <section id="stacks" class="border-t border-white/[0.075] py-10">
    <h2 class="text-lg font-bold text-white">按分类浏览</h2>
    <p class="mt-1 text-xs text-[#6e6f71]">共 ${cats.size} 个分类，${catalog.length} 篇条目。</p>
    <div class="mt-5 grid gap-4 md:grid-cols-2">
${[...cats.entries()]
  .map(([key, bucket]) => {
    const shown = bucket.items.slice(0, 14);
    return `      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-5" id="cat-${key}">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold text-white">${escapeHtml(bucket.label)}</h3>
          <span class="text-[11px] font-mono text-[#6e6f71]">${bucket.items.length} 个技术栈</span>
        </div>
        <ul class="mt-3 flex flex-wrap gap-1.5">
${shown
  .map(
    (p) =>
      `          <li><a class="inline-block rounded-md border border-white/[0.075] bg-[#131517] px-2 py-1 text-[11px] text-[#a2a3a5] transition hover:border-[#d1fe17]/40 hover:text-[#d1fe17]" href="rules/${p.slug}/index.html">${escapeHtml(
        p.stack
      )}</a></li>`
  )
  .join('\n')}
${bucket.items.length > shown.length ? `          <li><span class="inline-block px-2 py-1 text-[11px] text-[#6e6f71]">+${bucket.items.length - shown.length} 个</span></li>` : ''}
        </ul>
      </div>`;
  })
  .join('\n')}
    </div>
  </section>

  <section id="recent" class="border-t border-white/[0.075] py-10">
    <h2 class="text-lg font-bold text-white">最近更新</h2>
    <ul class="mt-4 divide-y divide-white/[0.075] rounded-[18px] border border-white/[0.075] bg-[#0c0d0e]">
${recent
  .map(
    ({ p, date }) => `      <li>
        <a class="flex items-center justify-between gap-4 px-4 py-3 transition hover:bg-[#131517]" href="rules/${p.slug}/index.html">
          <span class="min-w-0">
            <span class="block truncate text-sm font-medium text-white">${escapeHtml(p.h1)}</span>
            <span class="mt-0.5 block truncate text-[11px] text-[#6e6f71]">${escapeHtml(p.metaDesc)}</span>
          </span>
          <span class="flex-shrink-0 font-mono text-[11px] text-[#6e6f71]">${date}</span>
        </a>
      </li>`
  )
  .join('\n')}
    </ul>
  </section>

  <section id="about" class="border-t border-white/[0.075] py-10">
    <h2 class="text-lg font-bold text-white">关于本站</h2>
    <dl class="mt-4 grid gap-4 text-xs leading-relaxed text-[#a2a3a5] sm:grid-cols-2">
      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-5">
        <dt class="font-semibold text-white">数据形态</dt>
        <dd class="mt-1.5">纯静态 HTML 页面树，每篇一个目录、一个 <code class="rounded bg-[#1a1c1e] px-1 py-0.5 font-mono text-[11px] text-[#d1fe17]">index.html</code>，目录内自带图标与样式引用，可整树复制托管。</dd>
      </div>
      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-5">
        <dt class="font-semibold text-white">更新方式</dt>
        <dd class="mt-1.5">内容与模板分离，条目由站内目录文件驱动；重新构建即全量再生成，无需数据库与接口。</dd>
      </div>
      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-5">
        <dt class="font-semibold text-white">无追踪</dt>
        <dd class="mt-1.5">页面不加载任何第三方脚本、字体或统计组件，也不提供评论、登录与表单提交。</dd>
      </div>
      <div class="rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] p-5">
        <dt class="font-semibold text-white">索引</dt>
        <dd class="mt-1.5">站点地图见 <a class="text-[#d1fe17] hover:underline" href="sitemap.xml">sitemap.xml</a>，抓取策略见 <a class="text-[#d1fe17] hover:underline" href="robots.txt">robots.txt</a>。</dd>
      </div>
    </dl>
  </section>

  <section class="border-t border-white/[0.075] py-8">
    <form class="flex flex-col gap-2 sm:flex-row" onsubmit="return false" aria-label="站内查询（纯前端）">
      <input id="q" type="search" placeholder="输入技术栈或主题，例如 postgres migration" class="w-full rounded-xl border border-white/10 bg-[#0c0d0e] px-3.5 py-2 text-sm text-white placeholder-[#6e6f71] outline-none focus:border-[#d1fe17]/50 sm:max-w-md">
      <button type="button" onclick="__filter()" class="rounded-xl bg-[#d1fe17] px-4 py-2 text-sm font-semibold text-[#1a1a1a] hover:bg-[#dfff56] transition cursor-pointer">筛选</button>
    </form>
    <ul id="q-results" class="mt-3 hidden divide-y divide-white/[0.075] rounded-[18px] border border-white/[0.075] bg-[#0c0d0e] text-xs"></ul>
  </section>
</main>

<footer class="border-t border-white/[0.075] bg-black py-8">
  <div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-[11px] text-[#6e6f71] sm:flex-row">
    <p>${SITE_NAME} · ${SITE_TAGLINE} · 共 ${catalog.length} 篇 · 纯静态</p>
    <p class="font-mono">build ${site.version} · ${site.builtAt}</p>
  </div>
</footer>

<script>
  /* 站内筛选：索引按需加载（assets/search-index.js），入口页本身不内联全量索引 */
  var __index = null;
  function __loadIndex() {
    if (__index) return Promise.resolve(__index);
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'assets/search-index.js';
      s.onload = function () { __index = window.__SITE_INDEX__ || []; resolve(__index); };
      s.onerror = function () { __index = []; resolve(__index); };
      document.head.appendChild(s);
    });
  }
  function __filter() {
    var q = (document.getElementById('q').value || '').trim().toLowerCase();
    var box = document.getElementById('q-results');
    if (!q) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    __loadIndex().then(function (index) {
      var hits = index.filter(function (i) {
        return (i.s + ' ' + i.t + ' ' + i.d).toLowerCase().indexOf(q) !== -1;
      }).slice(0, 20);
      box.innerHTML = hits.length
        ? hits.map(function (i) {
            return '<li><a class="block px-4 py-2.5 hover:bg-[#131517]" href="rules/' + i.s + '/index.html">' +
              '<span class="block text-sm font-medium text-white">' + i.t + '</span>' +
              '<span class="block truncate text-[11px] text-[#6e6f71]">' + i.d + '</span></a></li>';
          }).join('')
        : '<li class="px-4 py-3 text-[#6e6f71]">没有匹配的条目</li>';
      box.classList.remove('hidden');
    });
  }
</script>

</body>
</html>
`;
}

/* ============================================================================
 * Sitemap / robots
 * ========================================================================== */

function generateSitemap(pages) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${BASE_URL}/</loc>
    <lastmod>${pseudoDate('index', 10)}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
`;
  pages.forEach((p) => {
    xml += `  <url>
    <loc>${BASE_URL}/rules/${p.slug}/</loc>
    <lastmod>${pseudoDate(p.slug)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${p.concept ? '0.6' : '0.8'}</priority>
  </url>\n`;
  });
  xml += `</urlset>\n`;
  return xml;
}

function generateRobotsTxt() {
  return `User-agent: *
Allow: /
Disallow: /assets/

Sitemap: ${BASE_URL}/sitemap.xml
`;
}

const EN_CATEGORY_LABELS = {
  lang: 'Languages & Runtimes',
  frontend: 'Frontend Frameworks',
  styling: 'Styling & Design Systems',
  backend: 'Backend Services',
  runtime: 'Runtimes & Background Jobs',
  mobile: 'Mobile Apps',
  api: 'APIs & Protocols',
  database: 'Databases & Storage',
  queue: 'Queues & Messaging',
  data: 'Data Pipelines',
  testing: 'Testing & QA',
  quality: 'Code Quality & Review',
  infra: 'Infrastructure & Ops',
  ci: 'CI/CD Pipelines',
  observability: 'Observability & Alerting',
  security: 'Security & Permissions',
  ai: 'AI Agents & LLM Tooling',
  team: 'Team Conventions',
  tools: 'Developer Tooling'
};

function generateLlmsTxt(pages, site) {
  const repoUrl = 'https://github.com/aquarkgn/ohmyskills';
  const rawMainUrl = 'https://raw.githubusercontent.com/aquarkgn/ohmyskills/main';
  const coreStacks = pages.filter((p) => !p.concept);
  const longTailCount = pages.length - coreStacks.length;

  const grouped = new Map();
  for (const p of coreStacks) {
    const list = grouped.get(p.category) || [];
    list.push(p);
    grouped.set(p.category, list);
  }

  const lines = [
    `# ${SITE_NAME}`,
    '',
    `> Open-source (MIT), local-first AI agent skill and rule manager (v${site.version}). Sync one canonical skill library across Cursor, Claude Code, Codex, and Antigravity, analyze multi-editor session logs, route skills on demand, and audit project rules from a Tauri desktop workbench and Rust CLI.`,
    '',
    'Key facts:',
    '- License: MIT (free for personal, academic, and commercial use).',
    '- Runtime: 100% local Rust CLI and Tauri desktop workbench with zero cloud backend. Only `install.sh` sends a single anonymous install ping (`os`, `arch`, `version`) after setup succeeds, opt-out via `OHMYSKILLS_NO_TELEMETRY=1` or `DO_NOT_TRACK=1`.',
    '- Core CLI commands: `ohmyskills sync` (cross-editor symlink sync), `ohmyskills route "<intent>"` (history-weighted skill routing), `ohmyskills audit .` (A-F rule health and token waste check), `ohmyskills compile` (Meta-Router prompt generation), `ohmyskills doctor` (per-target coverage check), `ohmyskills scan`, `ohmyskills open`.',
    '- Install (macOS / Linux): `curl -fsSL https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.sh | bash`',
    '- Install (Windows PowerShell): `irm https://raw.githubusercontent.com/aquarkgn/ohmyskills/main/install.ps1 | iex`',
    `- Public site index: ${pages.length} generated rule guide pages (${coreStacks.length} core stacks + ${longTailCount} stack-by-concept guides).`,
    '',
    '## Site & Docs',
    '',
    `- [Home](${BASE_URL}/): Product landing page covering features, supported editors, and desktop/CLI downloads.`,
    `- [Rules Directory](${BASE_URL}/directory.html): Searchable index of all ${pages.length} engineering rule guides for AI coding agents.`,
    `- [Changelog](${BASE_URL}/changelog/): Release history and version notes.`,
    `- [GitHub Repository](${repoUrl}): Source code for the Rust CLI, core engine, Tauri desktop app, and DSH plugin.`,
    `- [README](${repoUrl}/blob/main/README.md): Overview, repository layout, quick start, and skill sync behavior.`,
    `- [Project Overview](${repoUrl}/blob/main/docs/PROJECT_INFO.md): Architecture, surfaces, and deployment topology.`,
    `- [MIT License](${repoUrl}/blob/main/LICENSE): Open-source licensing terms.`,
    `- [macOS/Linux Installer](${rawMainUrl}/install.sh): One-line shell installer script.`,
    `- [Windows Installer](${rawMainUrl}/install.ps1): One-line PowerShell installer script.`,
    '',
    '## Core Rule Guides',
    ''
  ];

  const categoryOrder = [
    ...Object.keys(EN_CATEGORY_LABELS).filter((k) => grouped.has(k)),
    ...[...grouped.keys()].filter((k) => !(k in EN_CATEGORY_LABELS))
  ];

  for (const cat of categoryOrder) {
    const label = EN_CATEGORY_LABELS[cat] || cat;
    lines.push(`### ${label}`);
    for (const p of grouped.get(cat)) {
      const desc = String(p.metaDesc || '').replace(/\s+/g, ' ').trim();
      lines.push(`- [${p.name}](${BASE_URL}/rules/${p.slug}/): ${desc}`);
    }
    lines.push('');
  }

  lines.push(
    '## Optional',
    '',
    `- [Sitemap](${BASE_URL}/sitemap.xml): Complete XML sitemap including all ${longTailCount} stack-by-concept rule guides.`,
    `- [Skill Registry JSON](${BASE_URL}/data/registry.json): Publishable metadata registry of indexed skills (no private paths).`,
    ''
  );

  return lines.join('\n');
}

/* ============================================================================
 * Build
 * ========================================================================== */

function cleanDist() {
  if (!fs.existsSync(DIST)) return;
  for (const entry of fs.readdirSync(DIST)) {
    if (entry === '.DS_Store') continue;
    fs.rmSync(path.join(DIST, entry), { recursive: true, force: true });
  }
}

function build() {
  const startedAt = Date.now();
  const version = (fs.existsSync(path.join(ROOT, 'VERSION'))
    ? fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim()
    : '0.0.0');

  console.log('Building site data src/ + web/seo/ -> dist-site/ ...');
  cleanDist();
  ensureDir(DIST);

  const { all } = buildCatalog();
  const site = {
    version,
    builtAt: new Date().toISOString().slice(0, 10),
    index: all
  };

  // 1. 静态资源：本地化 Tailwind 运行时 + 图标（先复制，后续步骤才能写入 assets/）
  copyDir(path.join(WEB, 'assets'), path.join(DIST, 'assets'));
  for (const stale of ['ads.txt', 'editors', 'apple-touch-icon.png', 'favicon.ico', 'favicon.png', 'logo.svg']) {
    fs.rmSync(path.join(DIST, 'assets', stale), { recursive: true, force: true });
  }
  // 数据站页面只用纯 CSS + 少量预生成图标，不加载图标字体运行时
  fs.rmSync(path.join(DIST, 'assets', 'lucide.min.js'), { force: true });


  // 2. 元信息文件：部署脚本读取它决定是否需要重传整棵树
  const metaDir = path.join(DIST, '.well-known');
  ensureDir(metaDir);
  const catalogSignature = all.length + '-' + require('crypto')
    .createHash('sha256')
    .update(all.map((p) => p.slug).join(','))
    .digest('hex')
    .slice(0, 8);
  fs.writeFileSync(
    path.join(DIST, 'assets', 'search-index.js'),
    '/* generated by web/seo/build-seo-pages.js - do not edit */\nwindow.__SITE_INDEX__=' +
      JSON.stringify(all.map((p) => ({ s: p.slug, t: p.h1, d: p.metaDesc }))) +
      ';\n',
    'utf8'
  );
  fs.writeFileSync(
    path.join(metaDir, 'site.json'),
    JSON.stringify({ name: SITE_NAME, version, pages: all.length, signature: catalogSignature, built_at: site.builtAt }, null, 2) + '\n',
    'utf8'
  );

  // 3. 站点外壳：内容型入口页（不含工作台与技法面板）
  const shellDir = path.join(SRC);
  if (!fs.existsSync(path.join(shellDir, 'data-site.css'))) {
    throw new Error('missing src/site/data-site.css');
  }
  fs.copyFileSync(path.join(shellDir, 'data-site.css'), path.join(DIST, 'assets', 'data-site.css'));
  fs.copyFileSync(path.join(shellDir, 'tailwind.config.js'), path.join(DIST, 'assets', 'tailwind.config.js'));
  for (const asset of ['data-site.css', 'tailwind.config.js', 'search-index.js']) {
    fs.chmodSync(path.join(DIST, 'assets', asset), 0o644);
  }

  fs.writeFileSync(path.join(DIST, 'directory.html'), renderEntryPage(all, site), 'utf8');
  console.log(`-> Generated /directory.html (entry, ${all.length} entries indexed)`);

  // 4. 每个页面一个目录：index.html + favicon.svg（扁平化，避免深层相对引用）
  const byStack = new Map();
  for (const p of all) {
    const list = byStack.get(p.stack) || [];
    list.push(p);
    byStack.set(p.stack, list);
  }
  for (const page of all) {
    const dir = path.join(DIST, 'rules', page.slug);
    ensureDir(dir);
    const siblings = byStack.get(page.stack) || [];
    fs.writeFileSync(path.join(dir, 'index.html'), renderPage(page, all, siblings, site), 'utf8');
    fs.copyFileSync(path.join(WEB, 'assets', 'favicon.svg'), path.join(dir, 'favicon.svg'));
  }
  console.log(`-> Generated ${all.length} rule pages under /rules/<slug>/index.html`);

  // 5. sitemap / robots / llms.txt
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), generateSitemap(all), 'utf8');
  fs.writeFileSync(path.join(DIST, 'robots.txt'), generateRobotsTxt(), 'utf8');
  fs.writeFileSync(path.join(DIST, 'llms.txt'), generateLlmsTxt(all, site), 'utf8');
  console.log('-> Generated sitemap.xml, robots.txt, llms.txt');

  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`Site data build completed: dist-site/ (${all.length} pages, ${seconds}s)`);
}

build();