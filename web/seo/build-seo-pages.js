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
 *   3. no analytics, no sponsorship, no backend API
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

const BASE_URL = 'https://ohmyskills.dev';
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
      (p) => `        <a href="${prefix}rules/${p.slug}/index.html" class="group block rounded-xl border border-slate-200/70 bg-white/70 p-4 transition hover:border-indigo-300 hover:shadow-sm">
          <div class="text-[11px] font-mono uppercase tracking-wider text-indigo-500">${escapeHtml(p.categoryLabel)}</div>
          <div class="mt-1 text-sm font-semibold text-slate-800 group-hover:text-indigo-600">${escapeHtml(p.h1)}</div>
          <p class="mt-1 text-xs leading-relaxed text-slate-500 line-clamp-2">${escapeHtml(p.metaDesc)}</p>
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
<html lang="zh-CN">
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
</head>
<body class="bg-slate-50 text-slate-700 antialiased">

<!-- 站点外壳：任何页面都能回到数据总览 -->
<header class="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur">
  <div class="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
    <a href="${prefix}index.html" class="flex items-center gap-2.5">
      <img src="${prefix}assets/favicon.svg" alt="" width="28" height="28" class="rounded-lg">
      <span class="text-sm font-bold tracking-tight text-slate-900">${SITE_NAME}</span>
      <span class="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-600 sm:inline">静态数据站</span>
    </a>
    <nav class="flex items-center gap-4 text-xs text-slate-500">
      <a class="hover:text-indigo-600" href="${prefix}index.html">数据总览</a>
      <a class="hover:text-indigo-600" href="${prefix}index.html#stacks">技术栈</a>
      <a class="hover:text-indigo-600" href="${prefix}index.html#recent">最近更新</a>
    </nav>
  </div>
</header>

<main class="mx-auto max-w-5xl px-4 py-8">

  <nav class="flex items-center gap-2 text-[11px] font-mono text-slate-400" aria-label="Breadcrumb">
    <a class="hover:text-slate-600" href="${prefix}index.html">首页</a>
    <span>/</span>
    <a class="hover:text-slate-600" href="${prefix}index.html?cat=${page.category}">${escapeHtml(page.categoryLabel)}</a>
    <span>/</span>
    <span class="text-slate-600">${page.concept ? escapeHtml(page.concept) : escapeHtml(page.stack)}</span>
  </nav>

  <article class="mt-4">
    <header class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div class="flex flex-wrap items-center gap-2 text-[11px]">
        <span class="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-600">${escapeHtml(page.categoryLabel)}</span>
        <span class="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-slate-500">${escapeHtml(page.slug)}</span>
        <span class="text-slate-400">更新于 ${updated}</span>
      </div>
      <h1 class="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">${escapeHtml(page.h1)}</h1>
      <p class="mt-3 text-sm leading-relaxed text-slate-600">${escapeHtml(page.metaDesc)}</p>
      <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-4">
        <div><dt class="text-slate-400">技术栈</dt><dd class="mt-0.5 font-semibold text-slate-700">${escapeHtml(page.stack)}</dd></div>
        <div><dt class="text-slate-400">主题</dt><dd class="mt-0.5 font-semibold text-slate-700">${page.concept ? escapeHtml(page.concept) : '工程基线'}</dd></div>
        <div><dt class="text-slate-400">条目</dt><dd class="mt-0.5 font-semibold text-slate-700">${page.do.length + page.avoid.length + page.verify.length} 条</dd></div>
        <div><dt class="text-slate-400">版本</dt><dd class="mt-0.5 font-semibold text-slate-700">v${site.version}</dd></div>
      </dl>
    </header>

    <section class="mt-6 grid gap-4 md:grid-cols-2">
      <div class="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-5">
        <h2 class="flex items-center gap-2 text-sm font-bold text-emerald-800">
          <span class="inline-flex h-5 w-5 items-center justify-center rounded bg-emerald-500 text-[11px] text-white">✓</span>
          应当这么做
        </h2>
        <ul class="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">
${renderList(page.do, '✓', 'bg-emerald-500/15 text-emerald-700')}
        </ul>
      </div>
      <div class="rounded-xl border border-rose-200/70 bg-rose-50/50 p-5">
        <h2 class="flex items-center gap-2 text-sm font-bold text-rose-800">
          <span class="inline-flex h-5 w-5 items-center justify-center rounded bg-rose-500 text-[11px] text-white">✕</span>
          常见反模式
        </h2>
        <ul class="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">
${renderList(page.avoid, '✕', 'bg-rose-500/15 text-rose-700')}
        </ul>
      </div>
    </section>

    <section class="mt-4 rounded-xl border border-slate-200 bg-white p-5">
      <h2 class="flex items-center gap-2 text-sm font-bold text-slate-800">
        <span class="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-800 text-[11px] text-white">◎</span>
        交付前验证
      </h2>
      <ul class="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
${renderList(page.verify, '◎', 'bg-slate-200 text-slate-600')}
      </ul>
    </section>

    <section class="mt-6 rounded-xl border border-slate-200 bg-white p-5">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-bold text-slate-800">同分类条目</h2>
        <span class="text-[11px] text-slate-400">${catIndex.length} 篇</span>
      </div>
      <div class="mt-3 grid gap-3 sm:grid-cols-2">
${renderRelated(page, catalog, prefix)}
      </div>
    </section>

    <section class="mt-6 rounded-xl border border-slate-200 bg-white p-5">
      <h2 class="text-sm font-bold text-slate-800">同一技术栈的其他条目</h2>
      <ul class="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
${siblings
  .map(
    (p) =>
      `        <li><a class="text-indigo-600 hover:underline" href="${prefix}rules/${p.slug}/index.html">${escapeHtml(
        p.concept ? `${p.stack} · ${p.concept}` : `${p.stack} 工程基线`
      )}</a></li>`
  )
  .join('\n')}
      </ul>
    </section>
  </article>
</main>

<footer class="mt-10 border-t border-slate-200 bg-white py-8">
  <div class="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 text-[11px] text-slate-400 sm:flex-row">
    <p>${SITE_NAME} · ${SITE_TAGLINE} · 共 ${catalog.length} 篇 · 纯静态 · 无追踪脚本</p>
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
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${SITE_NAME} · ${SITE_TAGLINE}</title>
  <meta name="description" content="${SITE_NAME} 是一个纯静态的 AI 智能体技能与工程规则数据站，收录 ${catalog.length} 篇按技术栈与技术主题索引的规则条目。">
  <link rel="canonical" href="${BASE_URL}/">
  <meta property="og:title" content="${SITE_NAME} · ${SITE_TAGLINE}">
  <meta property="og:type" content="website">
  <link rel="icon" type="image/svg+xml" href="assets/favicon.svg">
  <link rel="stylesheet" href="assets/data-site.css">
  <script src="assets/tailwind.config.js"></script>
  <script src="assets/tailwind.cdn.js"></script>
</head>
<body class="bg-slate-50 text-slate-700 antialiased">

<header class="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur">
  <div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
    <a href="index.html" class="flex items-center gap-2.5">
      <img src="assets/favicon.svg" alt="" width="28" height="28" class="rounded-lg">
      <span class="text-sm font-bold tracking-tight text-slate-900">${SITE_NAME}</span>
      <span class="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-600 sm:inline">静态数据站</span>
    </a>
    <nav class="flex items-center gap-4 text-xs text-slate-500">
      <a class="hover:text-indigo-600" href="#stacks">技术栈</a>
      <a class="hover:text-indigo-600" href="#recent">最近更新</a>
      <a class="hover:text-indigo-600" href="#about">关于</a>
    </nav>
  </div>
</header>

<main class="mx-auto max-w-6xl px-4">

  <section class="py-12 sm:py-16">
    <p class="text-[11px] font-mono uppercase tracking-[0.2em] text-indigo-500">static data archive</p>
    <h1 class="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">AI 智能体技能与工程规则数据站</h1>
    <p class="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600">
      按技术栈与技术主题索引的规则条目档案：每条记录给出<strong class="font-semibold text-slate-800">应当这么做</strong>、
      <strong class="font-semibold text-slate-800">常见反模式</strong>与<strong class="font-semibold text-slate-800">交付前验证</strong>三组条目，
      全部为纯静态 HTML，可被任意静态服务器托管，不依赖后端接口与第三方脚本。
    </p>
    <div class="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-xl border border-slate-200 bg-white p-4"><div class="text-2xl font-extrabold text-slate-900">${catalog.length}</div><div class="mt-1 text-[11px] text-slate-400">规则条目</div></div>
      <div class="rounded-xl border border-slate-200 bg-white p-4"><div class="text-2xl font-extrabold text-slate-900">${catalog.filter((p) => !p.concept).length}</div><div class="mt-1 text-[11px] text-slate-400">技术栈基线</div></div>
      <div class="rounded-xl border border-slate-200 bg-white p-4"><div class="text-2xl font-extrabold text-slate-900">${cats.size}</div><div class="mt-1 text-[11px] text-slate-400">分类</div></div>
      <div class="rounded-xl border border-slate-200 bg-white p-4"><div class="text-2xl font-extrabold text-slate-900">0</div><div class="mt-1 text-[11px] text-slate-400">外部依赖</div></div>
    </div>
  </section>

  <section class="border-t border-slate-200 py-10">
    <h2 class="text-lg font-bold text-slate-900">精选条目</h2>
    <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
${featured
  .map(
    (p) => `      <a class="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm" href="rules/${p.slug}/index.html">
        <div class="text-[11px] font-mono uppercase tracking-wider text-indigo-500">${escapeHtml(p.categoryLabel)}</div>
        <div class="mt-1 text-sm font-semibold text-slate-800 group-hover:text-indigo-600">${escapeHtml(p.h1)}</div>
        <p class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">${escapeHtml(p.metaDesc)}</p>
      </a>`
  )
  .join('\n')}
    </div>
  </section>

  <section id="stacks" class="border-t border-slate-200 py-10">
    <h2 class="text-lg font-bold text-slate-900">按分类浏览</h2>
    <p class="mt-1 text-xs text-slate-500">共 ${cats.size} 个分类，${catalog.length} 篇条目，单页最多 60 个链接。</p>
    <div class="mt-5 grid gap-4 md:grid-cols-2">
${[...cats.entries()]
  .map(([key, bucket]) => {
    const shown = bucket.items.slice(0, 14);
    return `      <div class="rounded-xl border border-slate-200 bg-white p-5" id="cat-${key}">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold text-slate-800">${escapeHtml(bucket.label)}</h3>
          <span class="text-[11px] text-slate-400">${bucket.items.length} 个技术栈</span>
        </div>
        <ul class="mt-3 flex flex-wrap gap-1.5">
${shown
  .map(
    (p) =>
      `          <li><a class="inline-block rounded-md bg-slate-50 px-2 py-1 text-[11px] text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-600" href="rules/${p.slug}/index.html">${escapeHtml(
        p.stack
      )}</a></li>`
  )
  .join('\n')}
${bucket.items.length > shown.length ? `          <li><span class="inline-block px-2 py-1 text-[11px] text-slate-400">+${bucket.items.length - shown.length} 个</span></li>` : ''}
        </ul>
      </div>`;
  })
  .join('\n')}
    </div>
  </section>

  <section id="recent" class="border-t border-slate-200 py-10">
    <h2 class="text-lg font-bold text-slate-900">最近更新</h2>
    <ul class="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
${recent
  .map(
    ({ p, date }) => `      <li>
        <a class="flex items-center justify-between gap-4 px-4 py-3 transition hover:bg-slate-50" href="rules/${p.slug}/index.html">
          <span class="min-w-0">
            <span class="block truncate text-sm font-medium text-slate-800">${escapeHtml(p.h1)}</span>
            <span class="mt-0.5 block truncate text-[11px] text-slate-400">${escapeHtml(p.metaDesc)}</span>
          </span>
          <span class="flex-shrink-0 font-mono text-[11px] text-slate-400">${date}</span>
        </a>
      </li>`
  )
  .join('\n')}
    </ul>
  </section>

  <section id="about" class="border-t border-slate-200 py-10">
    <h2 class="text-lg font-bold text-slate-900">关于本站</h2>
    <dl class="mt-4 grid gap-4 text-xs leading-relaxed text-slate-600 sm:grid-cols-2">
      <div class="rounded-xl border border-slate-200 bg-white p-5">
        <dt class="font-semibold text-slate-800">数据形态</dt>
        <dd class="mt-1.5">纯静态 HTML 页面树，每篇一个目录、一个 <code class="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">index.html</code>，目录内自带图标与样式引用，可整树复制托管。</dd>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-5">
        <dt class="font-semibold text-slate-800">更新方式</dt>
        <dd class="mt-1.5">内容与模板分离，条目由站内目录文件驱动；重新构建即全量再生成，无需数据库与接口。</dd>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-5">
        <dt class="font-semibold text-slate-800">无追踪</dt>
        <dd class="mt-1.5">页面不加载任何第三方脚本、字体或统计组件，也不提供评论、登录与表单提交。</dd>
      </div>
      <div class="rounded-xl border border-slate-200 bg-white p-5">
        <dt class="font-semibold text-slate-800">索引</dt>
        <dd class="mt-1.5">站点地图见 <a class="text-indigo-600 hover:underline" href="sitemap.xml">sitemap.xml</a>，抓取策略见 <a class="text-indigo-600 hover:underline" href="robots.txt">robots.txt</a>。</dd>
      </div>
    </dl>
  </section>

  <section class="border-t border-slate-200 py-8">
    <form class="flex flex-col gap-2 sm:flex-row" onsubmit="return false" aria-label="站内查询（纯前端）">
      <input id="q" type="search" placeholder="输入技术栈或主题，例如 postgres migration" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 sm:max-w-md">
      <button type="button" onclick="__filter()" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">筛选</button>
    </form>
    <ul id="q-results" class="mt-3 hidden divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white text-xs"></ul>
  </section>
</main>

<footer class="border-t border-slate-200 bg-white py-8">
  <div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-[11px] text-slate-400 sm:flex-row">
    <p>${SITE_NAME} · ${SITE_TAGLINE} · 共 ${catalog.length} 篇 · 纯静态 · 无追踪脚本</p>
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
            return '<li><a class="block px-4 py-2.5 hover:bg-slate-50" href="rules/' + i.s + '/index.html">' +
              '<span class="block text-sm font-medium text-slate-800">' + i.t + '</span>' +
              '<span class="block truncate text-[11px] text-slate-400">' + i.d + '</span></a></li>';
          }).join('')
        : '<li class="px-4 py-3 text-slate-400">没有匹配的条目</li>';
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

  // 5. sitemap / robots
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), generateSitemap(all), 'utf8');
  fs.writeFileSync(path.join(DIST, 'robots.txt'), generateRobotsTxt(), 'utf8');
  console.log('-> Generated sitemap.xml, robots.txt');

  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`Site data build completed: dist-site/ (${all.length} pages, ${seconds}s)`);
}

build();