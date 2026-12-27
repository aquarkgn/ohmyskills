(function () {
  const STORAGE_KEY = 'ohmyskills_audit_last_dir';
  const RECENT_DIRS_KEY = 'ohmyskills_audit_recent_dirs';
  const PREFS_KEY = 'ohmyskills_audit_prefs';
  const MAX_RECENT_DIRS = 5;
  const ROUTER_ORDER = ['cursor', 'claude', 'antigravity', 'copilot', 'codex', 'windsurf', 'cline'];
  const DEFAULT_EXCLUDE_DIRS = ['node_modules', '.git', 'target', '.planning', 'dist', 'dist-site', 'dist-app'];
  const DEFAULT_BLOAT_THRESHOLD = 1500;

  const FALLBACK_RULES = [
    { id: 'DUPLICATE_NAME', default_level: 'error', short_zh: '重复规则名称', short_en: 'Duplicate rule name' },
    { id: 'MISSING_DESCRIPTION', default_level: 'error', short_zh: '缺少有效描述（>=8字符）', short_en: 'Missing description (>=8 chars)' },
    { id: 'FRONTMATTER_INVALID', default_level: 'error', short_zh: 'Frontmatter YAML 语法错误', short_en: 'Invalid YAML frontmatter' },
    { id: 'PROMPT_INJECTION_RISK', default_level: 'error', short_zh: 'Prompt 注入/隐藏字符风险', short_en: 'Prompt injection / hidden Unicode' },
    { id: 'ALWAYS_APPLY_BLOAT', default_level: 'warning', short_zh: '常驻规则 Token 超阈值膨胀', short_en: 'Bloated alwaysApply token count' },
    { id: 'EMPTY_BODY', default_level: 'warning', short_zh: '规则正文为空或仅注释', short_en: 'Empty rule body' },
    { id: 'DEAD_PATH_REF', default_level: 'warning', short_zh: '本地路径引用已失效', short_en: 'Dead local path reference' },
    { id: 'GLOB_CONFLICT', default_level: 'warning', short_zh: '多条规则 Glob 范围重叠', short_en: 'Overlapping glob patterns' }
  ];

  const ROUTER_TARGET_META = {
    cursor: { label: 'Cursor (.mdc)', file: '.cursor/rules/ohmyskills-meta-router.mdc' },
    claude: { label: 'Claude (CLAUDE.md)', file: 'CLAUDE.md' },
    antigravity: { label: 'Antigravity / Gemini (AGENTS.md)', file: 'AGENTS.md' },
    copilot: { label: 'Copilot (copilot-instructions.md)', file: '.github/copilot-instructions.md' },
    codex: { label: 'Codex (AGENTS.md)', file: 'AGENTS.md' },
    windsurf: { label: 'Windsurf (.windsurf/rules)', file: '.windsurf/rules/ohmyskills-meta-router.md' },
    cline: { label: 'Cline (.clinerules)', file: '.clinerules/ohmyskills-meta-router.md' }
  };

  function defaultPrefs() {
    return {
      includeAllMd: false,
      defaultTarget: 'cursor',
      excludeDirs: DEFAULT_EXCLUDE_DIRS.slice(),
      maxDepth: null,
      bloatThreshold: DEFAULT_BLOAT_THRESHOLD,
      includeSubprojects: true,
      disabledRules: [],
      autoRunOnPick: true
    };
  }

  let auditState = {
    dir: '',
    target: 'cursor',
    resultTab: 'issues', // 'issues' | 'router' | 'fix' | 'export'
    loading: false,
    notice: '',
    error: '',
    result: null,
    metaLoaded: false,
    metaLoading: false,
    savedDirValidated: false,
    rulesCatalog: FALLBACK_RULES.slice(),
    quickDirs: [],
    recentDirs: [],
    prefs: defaultPrefs(),
    prefsLoaded: false,
    advancedOpen: false,
    issueFilter: {
      level: 'all', // 'all' | 'error' | 'warning' | 'info'
      code: 'all',
      query: ''
    },
    exportTargets: [],
    exportTarget: '',
    exportLoading: false,
    exportError: '',
    exportReport: null,
    exportDryRunPassed: false,
    reportExportLoading: false,
    routerWriteLoading: false,
    routerWriteError: '',
    routerWriteReport: null,
    routerWriteDryRunPassed: false,
    fixLoading: false,
    fixError: '',
    fixReport: null,
    fixDryRunPassed: false,
    fixSelectedKeys: [],
    batchOpen: false,
    batchText: '',
    batchLoading: false,
    batchError: '',
    batchResults: [],
    dropEventsBound: false,
    tauriDropBound: false
  };

  function _lang() {
    return (typeof window !== 'undefined' && window.I18n && typeof window.I18n.getLang === 'function')
      ? window.I18n.getLang()
      : 'zh';
  }

  function _bi(zh, en) {
    return _lang() === 'en' ? en : zh;
  }

  function isScreenshotMode() {
    return typeof window !== 'undefined' && Boolean(window.__OMS_SCREENSHOT_MODE__);
  }

  function notify(msg, type) {
    if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
      window.showToast(msg, type);
    }
  }

  function escapeHtml(raw) {
    return String(raw === undefined || raw === null ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getGradeBadgeClasses(score) {
    const g = String(score || '-').toUpperCase();
    if (g === 'A') return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40';
    if (g === 'B') return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40';
    if (g === 'C') return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40';
    if (g === 'D' || g === 'F') return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40';
    return 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30';
  }

  function getIssueLevelClasses(level) {
    const lv = String(level || 'info').toLowerCase();
    if (lv === 'error') return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35';
    if (lv === 'warning') return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35';
    return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35';
  }

  function getRouterTargetMeta(target) {
    const key = String(target || '').toLowerCase();
    return ROUTER_TARGET_META[key] || { label: String(target || ''), file: 'meta-router.md' };
  }

  function computeSavingsPercent(report) {
    const rep = report && typeof report === 'object' ? report : {};
    const always = Number(rep.always_apply_tokens || 0);
    const savings = Number(rep.estimated_savings || 0);
    if (always <= 0 || savings <= 0) return 0;
    return Math.min(100, Math.round((savings / always) * 100));
  }

  function getRelativeIssuePath(baseDir, fullPath) {
    const p = String(fullPath || '');
    const b = String(baseDir || '').replace(/[\\/]+$/, '');
    if (!p || !b) return p;
    if (p.startsWith(b + '/') || p.startsWith(b + '\\')) {
      return p.slice(b.length + 1);
    }
    return p;
  }

  function formatFixActionKey(act) {
    if (!act || typeof act !== 'object') return '';
    return `${String(act.path || '')}::${String(act.rule_code || '').toUpperCase()}`;
  }

  function addUniqueDir(list, dir, maxLen = MAX_RECENT_DIRS) {
    const clean = String(dir || '').trim();
    if (!clean) return Array.isArray(list) ? list.slice(0, maxLen) : [];
    const next = [clean];
    for (const item of Array.isArray(list) ? list : []) {
      const s = String(item || '').trim();
      if (s && s !== clean && next.length < maxLen) {
        next.push(s);
      }
    }
    return next;
  }

  function normalizeAuditResult(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const report = r.report && typeof r.report === 'object' ? r.report : {};
    return {
      directory: String(r.directory || ''),
      skills: Array.isArray(r.skills) ? r.skills : [],
      routers: r.routers && typeof r.routers === 'object' ? r.routers : {},
      report: {
        health_score: String(report.health_score || '-').toUpperCase(),
        total_skills: Number(report.total_skills || 0),
        total_tokens: Number(report.total_tokens || 0),
        always_apply_tokens: Number(report.always_apply_tokens || 0),
        estimated_savings: Number(report.estimated_savings || 0),
        issues: Array.isArray(report.issues) ? report.issues : []
      }
    };
  }

  function getOrderedRouterTargets(routers) {
    const keys = Object.keys(routers && typeof routers === 'object' ? routers : {});
    const ordered = ROUTER_ORDER.filter((t) => keys.includes(t));
    for (const k of keys) {
      if (!ordered.includes(k)) ordered.push(k);
    }
    return ordered.length > 0 ? ordered : ['cursor', 'claude', 'antigravity'];
  }

  function normalizeExportTargets(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => item && typeof item === 'object' && item.id)
      .map((item) => ({
        id: String(item.id),
        name: String(item.name || item.id),
        vendor: String(item.vendor || ''),
        region: String(item.region || ''),
        sync_mode: String(item.sync_mode || 'project_export'),
        verified: Boolean(item.verified),
        target_template: String(item.target_template || ''),
        note: String(item.note || '')
      }));
  }

  function normalizeRuleCatalog(rawRules) {
    if (!Array.isArray(rawRules) || rawRules.length === 0) return FALLBACK_RULES.slice();
    const fallbackById = new Map(FALLBACK_RULES.map((r) => [r.id, r]));
    return rawRules
      .filter((r) => r && r.id)
      .map((r) => {
        const id = String(r.id).toUpperCase();
        const fb = fallbackById.get(id) || {};
        return {
          id,
          default_level: String(r.default_level || fb.default_level || 'warning'),
          short_zh: String(fb.short_zh || r.short_description || id),
          short_en: String(r.short_description || fb.short_en || id),
          help: String(r.help || '')
        };
      });
  }

  function filterAuditIssues(issues, filter) {
    const list = Array.isArray(issues) ? issues : [];
    const f = filter && typeof filter === 'object' ? filter : {};
    const level = String(f.level || 'all').toLowerCase();
    const code = String(f.code || 'all').toUpperCase();
    const query = String(f.query || '').trim().toLowerCase();
    return list.filter((it) => {
      if (!it || typeof it !== 'object') return false;
      if (level !== 'all' && String(it.level || 'info').toLowerCase() !== level) return false;
      if (code !== 'ALL' && String(it.code || '').toUpperCase() !== code) return false;
      if (query) {
        const hay = [
          it.code,
          it.skill_name,
          it.skill_id,
          it.path,
          it.message,
          it.message_zh,
          it.fix,
          it.fix_zh
        ].join(' ').toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }

  function buildAuditOptionsPayload(prefs) {
    const p = prefs && typeof prefs === 'object' ? prefs : defaultPrefs();
    const exclude = Array.isArray(p.excludeDirs)
      ? p.excludeDirs.map((s) => String(s || '').trim()).filter(Boolean)
      : DEFAULT_EXCLUDE_DIRS.slice();
    const rawThreshold = Number(p.bloatThreshold);
    const bloatThreshold = Number.isFinite(rawThreshold)
      ? Math.max(100, Math.min(200000, Math.round(rawThreshold)))
      : DEFAULT_BLOAT_THRESHOLD;
    const disabled = Array.isArray(p.disabledRules)
      ? p.disabledRules.map((s) => String(s || '').trim().toUpperCase()).filter(Boolean)
      : [];
    const maxDepth = (p.maxDepth === null || p.maxDepth === undefined || p.maxDepth === '')
      ? null
      : Math.max(0, Math.min(10, Math.round(Number(p.maxDepth))));
    return {
      include_all_md: Boolean(p.includeAllMd),
      exclude_dirs: exclude,
      max_depth: maxDepth,
      bloat_token_threshold: bloatThreshold,
      disabled_rules: disabled,
      include_subprojects: p.includeSubprojects !== false
    };
  }

  function loadStorage(key) {
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
        return localStorage.getItem(key) || '';
      }
    } catch (_) {}
    return '';
  }

  function setStorage(key, val) {
    if (isScreenshotMode()) return;
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
        localStorage.setItem(key, String(val));
      }
    } catch (_) {}
  }

  function removeStorage(key) {
    if (isScreenshotMode()) return;
    try {
      if (typeof localStorage === 'undefined') return;
      if (typeof localStorage.removeItem === 'function') {
        localStorage.removeItem(key);
      } else if (typeof localStorage.setItem === 'function') {
        localStorage.setItem(key, '');
      }
    } catch (_) {}
  }

  function loadSavedDir() {
    return loadStorage(STORAGE_KEY);
  }

  function saveDir(dir) {
    setStorage(STORAGE_KEY, dir);
  }

  function loadRecentDirs() {
    const raw = loadStorage(RECENT_DIRS_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string' && s.trim()).slice(0, MAX_RECENT_DIRS) : [];
    } catch (_) {
      return [];
    }
  }

  function saveRecentDirs(list) {
    setStorage(RECENT_DIRS_KEY, JSON.stringify((Array.isArray(list) ? list : []).slice(0, MAX_RECENT_DIRS)));
  }

  function loadPrefs() {
    const base = defaultPrefs();
    const raw = loadStorage(PREFS_KEY);
    if (!raw) return base;
    try {
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return base;
      return {
        includeAllMd: Boolean(p.includeAllMd),
        defaultTarget: typeof p.defaultTarget === 'string' && p.defaultTarget ? p.defaultTarget : 'cursor',
        excludeDirs: Array.isArray(p.excludeDirs) ? p.excludeDirs.map((s) => String(s || '').trim()).filter(Boolean) : base.excludeDirs,
        maxDepth: (p.maxDepth === null || p.maxDepth === undefined || p.maxDepth === '') ? null : Number(p.maxDepth),
        bloatThreshold: Number.isFinite(Number(p.bloatThreshold)) ? Math.max(100, Number(p.bloatThreshold)) : DEFAULT_BLOAT_THRESHOLD,
        includeSubprojects: p.includeSubprojects !== false,
        disabledRules: Array.isArray(p.disabledRules) ? p.disabledRules.map((s) => String(s || '').toUpperCase()) : [],
        autoRunOnPick: p.autoRunOnPick !== false
      };
    } catch (_) {
      return base;
    }
  }

  function savePrefs() {
    setStorage(PREFS_KEY, JSON.stringify(auditState.prefs));
  }

  function ensurePrefsHydrated() {
    if (auditState.prefsLoaded) return;
    auditState.prefsLoaded = true;
    auditState.prefs = loadPrefs();
    auditState.target = auditState.prefs.defaultTarget || 'cursor';
    auditState.recentDirs = loadRecentDirs();
  }

  function baseName(p) {
    const parts = String(p || '').split(/[\\/]+/).filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : String(p || '');
  }

  function syncDirControls() {
    const input = document.getElementById('auditDirInput');
    const current = input ? String(input.value || '').trim() : String(auditState.dir || '').trim();
    const clearBtn = document.getElementById('auditClearDirBtn');
    if (clearBtn && clearBtn.classList) {
      if (current) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }
    const openBtn = document.getElementById('auditOpenDirBtn');
    if (openBtn) openBtn.disabled = !current;
    const autoCb = document.getElementById('auditAutoRunCheckbox');
    if (autoCb) autoCb.checked = auditState.prefs.autoRunOnPick !== false;
    const batchBtn = document.getElementById('auditBatchToggleBtn');
    if (batchBtn && batchBtn.classList) {
      if (auditState.batchOpen) {
        batchBtn.classList.add('border-sky-500/60', 'text-sky-700', 'dark:text-sky-300', 'bg-sky-500/10');
      } else {
        batchBtn.classList.remove('border-sky-500/60', 'text-sky-700', 'dark:text-sky-300', 'bg-sky-500/10');
      }
    }
  }

  function renderQuickDirsRow() {
    const row = document.getElementById('auditQuickDirsRow');
    if (!row) return;
    const quick = auditState.quickDirs || [];
    const recent = auditState.recentDirs || [];
    if (quick.length === 0 && recent.length === 0) {
      row.innerHTML = '';
      return;
    }

    const kindLabel = (kind) => {
      if (kind === 'catalog') return _bi('冷库', 'Vault');
      if (kind === 'custom') return _bi('扫描', 'Scan');
      return _bi('项目', 'Proj');
    };

    const quickHtml = quick.length > 0
      ? `<div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] opacity-65 mr-0.5">${_bi('快捷目标:', 'Quick:')}</span>
          ${quick.map((item, idx) => `
            <button type="button" data-oms-on-click="selectAuditQuickDir(${idx})" title="${escapeHtml(item.path)}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] border hover:border-emerald-500/45 transition max-w-[220px]" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);">
              <span class="text-[10px] opacity-60">${escapeHtml(kindLabel(item.kind))}</span>
              <span class="truncate">${escapeHtml(item.label || baseName(item.path))}</span>
            </button>
          `).join('')}
        </div>`
      : '';

    const recentHtml = recent.length > 0
      ? `<div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] opacity-65 mr-0.5">${_bi('最近体检:', 'Recent:')}</span>
          ${recent.map((dir, idx) => `
            <span class="inline-flex items-center rounded-lg border text-[11px] max-w-[240px]" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
              <button type="button" data-oms-on-click="selectAuditRecentDir(${idx})" title="${escapeHtml(dir)}" class="pl-2 pr-1 py-0.5 truncate hover:text-emerald-600 dark:hover:text-emerald-300 transition">${escapeHtml(baseName(dir))}</button>
              <button type="button" data-oms-on-click="removeAuditRecentDir(${idx})" title="${_bi('移除记录', 'Remove')}" class="pr-1.5 pl-0.5 py-0.5 opacity-55 hover:opacity-100 hover:text-rose-500 transition">x</button>
            </span>
          `).join('')}
        </div>`
      : '';

    row.innerHTML = quickHtml + recentHtml;
  }

  function renderOptionsPanel() {
    const panel = document.getElementById('auditOptionsPanel');
    if (!panel) return;
    const p = auditState.prefs;
    const scope = p.includeAllMd ? 'all_md' : 'ai_rules';
    const targetOptions = ROUTER_ORDER.map((t) => {
      const meta = getRouterTargetMeta(t);
      const sel = p.defaultTarget === t ? ' selected' : '';
      return `<option value="${escapeHtml(t)}"${sel}>${escapeHtml(meta.label)}</option>`;
    }).join('');
    const depthVal = p.maxDepth === null || p.maxDepth === undefined ? 'unlimited' : String(p.maxDepth);
    const excludeTags = (p.excludeDirs || []).map((d, idx) => `
      <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] border" style="border-color: var(--border-subtle);">
        <span>${escapeHtml(d)}</span>
        <button type="button" data-oms-on-click="removeAuditExcludeDir(${idx})" class="opacity-60 hover:opacity-100 hover:text-rose-500">x</button>
      </span>
    `).join('');
    const disabledSet = new Set((p.disabledRules || []).map((s) => String(s).toUpperCase()));
    const ruleChecks = (auditState.rulesCatalog || FALLBACK_RULES).map((r) => {
      const checked = !disabledSet.has(r.id);
      const label = _lang() === 'en' ? r.short_en : r.short_zh;
      const lvCls = r.default_level === 'error' ? 'text-rose-600 dark:text-rose-300' : 'text-amber-600 dark:text-amber-300';
      return `<label class="flex items-start gap-1.5 text-[11px] cursor-pointer select-none p-1.5 rounded-lg border" style="border-color: var(--border-subtle);">
        <input type="checkbox" ${checked ? 'checked' : ''} data-oms-on-change="toggleAuditRuleEnabled('${escapeHtml(r.id)}', this.checked)" class="w-3.5 h-3.5 mt-0.5 accent-emerald-500 cursor-pointer flex-shrink-0">
        <span class="min-w-0">
          <span class="font-mono text-[10px] font-semibold ${lvCls}">${escapeHtml(r.id)}</span>
          <span class="block opacity-75 truncate">${escapeHtml(label)}</span>
        </span>
      </label>`;
    }).join('');

    const advHtml = auditState.advancedOpen
      ? `<div class="pt-2.5 border-t space-y-3" style="border-color: var(--border-subtle);">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
            <div class="space-y-1">
              <div class="opacity-75 font-medium">${_bi('alwaysApply 膨胀阈值 (Tokens)', 'alwaysApply Bloat Threshold (Tokens)')}</div>
              <input id="auditBloatThresholdInput" type="number" min="100" max="200000" step="100" value="${escapeHtml(p.bloatThreshold)}" data-oms-on-change="setAuditBloatThreshold(this.value)" class="w-full px-2.5 py-1.5 rounded-lg font-mono border outline-none" style="background: transparent; border-color: var(--border-subtle); color: var(--ink-primary);">
            </div>
            <div class="space-y-1">
              <div class="opacity-75 font-medium">${_bi('递归扫描深度', 'Max Recursion Depth')}</div>
              <select id="auditMaxDepthSelect" data-oms-on-change="setAuditMaxDepth(this.value)" class="w-full px-2.5 py-1.5 rounded-lg border outline-none" style="background: transparent; border-color: var(--border-subtle); color: var(--ink-primary);">
                <option value="unlimited"${depthVal === 'unlimited' ? ' selected' : ''}>${_bi('不限深度', 'Unlimited')}</option>
                <option value="0"${depthVal === '0' ? ' selected' : ''}>${_bi('0 (仅根目录)', '0 (Root only)')}</option>
                <option value="1"${depthVal === '1' ? ' selected' : ''}>${_bi('1 层', '1 level')}</option>
                <option value="2"${depthVal === '2' ? ' selected' : ''}>${_bi('2 层', '2 levels')}</option>
                <option value="3"${depthVal === '3' ? ' selected' : ''}>${_bi('3 层', '3 levels')}</option>
                <option value="4"${depthVal === '4' ? ' selected' : ''}>${_bi('4 层', '4 levels')}</option>
              </select>
            </div>
            <div class="flex items-end pb-1">
              <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input type="checkbox" ${p.includeSubprojects !== false ? 'checked' : ''} data-oms-on-change="toggleAuditSubprojects(this.checked)" class="w-3.5 h-3.5 accent-emerald-500 cursor-pointer">
                <span>${_bi('包含嵌套子项目 (.git)', 'Include nested git subprojects')}</span>
              </label>
            </div>
          </div>

          <div class="space-y-1.5 text-[11px]">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="opacity-75 font-medium">${_bi('忽略目录', 'Excluded Directories')}</span>
              <button type="button" data-oms-on-click="resetAuditExcludeDirs()" class="text-[10px] underline opacity-70 hover:opacity-100">${_bi('恢复默认', 'Reset defaults')}</button>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">${excludeTags}</div>
            <div class="flex items-center gap-2 max-w-sm">
              <input id="auditExcludeDirInput" type="text" placeholder="${_bi('输入目录名，如 vendor', 'Directory name, e.g. vendor')}" data-oms-on-keydown="if(event.key==='Enter')addAuditExcludeDir()" class="flex-1 min-w-0 px-2.5 py-1 rounded-lg font-mono text-[11px] border outline-none" style="background: transparent; border-color: var(--border-subtle); color: var(--ink-primary);">
              <button type="button" data-oms-on-click="addAuditExcludeDir()" class="px-2.5 py-1 rounded-lg text-[11px] font-medium border hover:border-emerald-500/45 transition">${_bi('添加', 'Add')}</button>
            </div>
          </div>

          <div class="space-y-1.5 text-[11px]">
            <div class="flex items-center justify-between">
              <span class="opacity-75 font-medium">${_bi('启用检查规则', 'Enabled Rules')}</span>
              <button type="button" data-oms-on-click="resetAuditOptions()" class="text-[10px] underline opacity-70 hover:opacity-100">${_bi('重置全部选项', 'Reset all options')}</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">${ruleChecks}</div>
          </div>
        </div>`
      : '';

    const disabledCount = disabledSet.size;
    const advBadge = disabledCount > 0 || p.maxDepth !== null || p.bloatThreshold !== DEFAULT_BLOAT_THRESHOLD || p.includeSubprojects === false
      ? ` <span class="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono text-[10px]">${_bi('已自定义', 'Custom')}</span>`
      : '';

    panel.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div class="flex flex-wrap items-center gap-3">
          <label class="inline-flex items-center gap-1.5">
            <span class="text-[11px] opacity-70">${_bi('扫描范围', 'Scope')}</span>
            <select id="auditScopeSelect" data-oms-on-change="setAuditScope(this.value)" class="px-2 py-1 rounded-lg text-[11px] border outline-none" style="background: transparent; border-color: var(--border-subtle); color: var(--ink-primary);">
              <option value="ai_rules"${scope === 'ai_rules' ? ' selected' : ''}>${_bi('仅 AI 规则文件（推荐）', 'AI Rule Files Only')}</option>
              <option value="all_md"${scope === 'all_md' ? ' selected' : ''}>${_bi('包含全部 .md 文档', 'Include All .md Docs')}</option>
            </select>
          </label>
          <label class="inline-flex items-center gap-1.5">
            <span class="text-[11px] opacity-70">${_bi('默认目标', 'Default Target')}</span>
            <select id="auditDefaultTargetSelect" data-oms-on-change="setAuditDefaultTarget(this.value)" class="px-2 py-1 rounded-lg text-[11px] border outline-none" style="background: transparent; border-color: var(--border-subtle); color: var(--ink-primary);">${targetOptions}</select>
          </label>
        </div>
        <button id="auditAdvancedToggleBtn" type="button" data-oms-on-click="toggleAuditAdvancedOptions()" class="px-2.5 py-1 rounded-lg text-[11px] font-medium border hover:border-sky-500/45 transition" style="border-color: var(--border-subtle);">
          ${auditState.advancedOpen ? _bi('收起高级选项', 'Hide Advanced') : _bi('高级选项', 'Advanced Options')}${advBadge}
        </button>
      </div>
      ${advHtml}
    `;
  }

  function renderBatchPanel() {
    const panel = document.getElementById('auditBatchPanel');
    if (!panel || !panel.classList) return;
    if (!auditState.batchOpen) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    const resultsHtml = auditState.batchResults.length > 0
      ? `<div class="overflow-x-auto rounded-xl border" style="border-color: var(--border-subtle);">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="border-b text-[11px] opacity-70" style="border-color: var(--border-subtle);">
                <th class="px-3 py-2 font-medium">${_bi('目录', 'Directory')}</th>
                <th class="px-2 py-2 font-medium">${_bi('评级', 'Grade')}</th>
                <th class="px-2 py-2 font-medium">${_bi('规则', 'Rules')}</th>
                <th class="px-2 py-2 font-medium">${_bi('错/警', 'Err/Warn')}</th>
                <th class="px-2 py-2 font-medium">${_bi('常驻/总 Token', 'Always/Total')}</th>
                <th class="px-2 py-2 font-medium">${_bi('预计节省', 'Savings')}</th>
                <th class="px-3 py-2 font-medium text-right">${_bi('操作', 'Action')}</th>
              </tr>
            </thead>
            <tbody>
              ${auditState.batchResults.map((row, idx) => {
                const gCls = getGradeBadgeClasses(row.health_score);
                return `<tr class="border-b last:border-b-0" style="border-color: var(--border-subtle);">
                  <td class="px-3 py-2 font-mono text-[11px] max-w-[260px] truncate" title="${escapeHtml(row.directory)}">${escapeHtml(row.directory)}${row.error ? `<div class="text-rose-600 dark:text-rose-300 font-sans text-[10px]">${escapeHtml(row.error)}</div>` : ''}</td>
                  <td class="px-2 py-2"><span class="inline-flex w-6 h-6 items-center justify-center rounded-md border text-[11px] font-bold ${gCls}">${escapeHtml(row.health_score)}</span></td>
                  <td class="px-2 py-2 tabular-nums">${Number(row.total_skills || 0)}</td>
                  <td class="px-2 py-2 tabular-nums">${Number(row.error_count || 0)} / ${Number(row.warning_count || 0)}</td>
                  <td class="px-2 py-2 tabular-nums">${Number(row.always_apply_tokens || 0)} / ${Number(row.total_tokens || 0)}</td>
                  <td class="px-2 py-2 tabular-nums text-emerald-600 dark:text-emerald-400">${Number(row.estimated_savings || 0)}</td>
                  <td class="px-3 py-2 text-right whitespace-nowrap space-x-1">
                    ${row.exists && !row.error ? `<button type="button" data-oms-on-click="openBatchAuditItem(${idx})" class="px-2 py-0.5 rounded-md border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[11px] hover:bg-emerald-500/10">${_bi('详情', 'View')}</button>` : ''}
                    <button type="button" data-oms-on-click="removeBatchAuditItem(${idx})" class="px-1.5 py-0.5 rounded-md border text-[11px] opacity-65 hover:opacity-100 hover:text-rose-500" style="border-color: var(--border-subtle);">x</button>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`
      : `<div class="text-[11px] opacity-70">${_bi('输入或选择多个项目目录（每行一个，最多 20 个），点击「运行批量体检」即可横向对比健康评级与 Token 膨胀。', 'Enter or pick multiple project folders (one per line, max 20) to compare health grades and token bloat side by side.')}</div>`;

    panel.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold">${_bi('多目录批量体检对比', 'Batch Directory Compare')}</h3>
          <p class="text-[11px] opacity-70">${_bi('使用上方当前扫描选项并行体检多个项目，点击结果行「详情」可进入完整分析。', 'Runs current scan options across multiple projects; click View to open full diagnostics.')}</p>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" data-oms-on-click="addCurrentDirToBatch()" class="px-2.5 py-1 rounded-lg text-[11px] border hover:border-emerald-500/45 transition" style="border-color: var(--border-subtle);">${_bi('加入当前目录', 'Add current')}</button>
          <button type="button" data-oms-on-click="pickBatchAuditDirectory()" class="px-2.5 py-1 rounded-lg text-[11px] border hover:border-emerald-500/45 transition" style="border-color: var(--border-subtle);">${_bi('选择目录加入', 'Pick & add')}</button>
          <button type="button" data-oms-on-click="clearBatchAuditList()" class="px-2.5 py-1 rounded-lg text-[11px] border opacity-75 hover:opacity-100" style="border-color: var(--border-subtle);">${_bi('清空', 'Clear')}</button>
          <button type="button" data-oms-on-click="runBatchAudit()" ${auditState.batchLoading ? 'disabled' : ''} class="px-3 py-1 rounded-lg text-[11px] font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white transition">${auditState.batchLoading ? _bi('体检中...', 'Auditing...') : _bi('运行批量体检', 'Run Batch Audit')}</button>
        </div>
      </div>
      <textarea id="auditBatchDirsInput" rows="3" placeholder="/path/to/project-a&#10;/path/to/project-b" data-oms-on-input="updateBatchDirsInput(this.value)" class="w-full rounded-xl p-2.5 text-xs font-mono border outline-none focus:ring-2 focus:ring-sky-500/40" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);">${escapeHtml(auditState.batchText)}</textarea>
      ${auditState.batchError ? `<div class="rounded-xl px-3 py-2 text-xs border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300">${escapeHtml(auditState.batchError)}</div>` : ''}
      ${resultsHtml}
    `;
  }

  function renderEmptyState() {
    const isEn = _lang() === 'en';
    const vaultEntry = (auditState.quickDirs || []).find((q) => q.kind === 'catalog');
    const vaultIdx = vaultEntry ? auditState.quickDirs.indexOf(vaultEntry) : -1;
    const ruleCards = (auditState.rulesCatalog || FALLBACK_RULES).map((r) => {
      const lvCls = r.default_level === 'error'
        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35'
        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35';
      return `<div class="rounded-xl border p-3 space-y-1" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono text-[10px] font-bold truncate">${escapeHtml(r.id)}</span>
          <span class="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase border ${lvCls}">${escapeHtml(r.default_level)}</span>
        </div>
        <div class="text-[11px] opacity-80 leading-snug">${escapeHtml(isEn ? r.short_en : r.short_zh)}</div>
      </div>`;
    }).join('');

    return `
      <div class="prism-glass-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b pb-4" style="border-color: var(--border-subtle);">
          <div class="space-y-1">
            <h3 class="text-sm font-bold">${_bi('选择项目目录，只读体检 AI 规则健康度', 'Choose a project folder for read-only AI rule auditing')}</h3>
            <p class="text-xs opacity-75">${_bi('输入项目绝对路径、点击「选择目录...」或直接把文件夹拖入上方卡片即可开始。体检默认不修改任何业务代码。', 'Enter a path, click Choose Folder, or drag a folder onto the card above. Auditing is strictly read-only.')}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 flex-shrink-0">
            <button type="button" data-oms-on-click="pickAuditDirectory()" class="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition">${_bi('选择项目目录', 'Choose Project Folder')}</button>
            ${vaultIdx >= 0 ? `<button type="button" data-oms-on-click="selectAuditQuickDir(${vaultIdx})" class="px-3.5 py-2 rounded-xl text-xs font-semibold border hover:border-emerald-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${_bi('体检全局技能库', 'Audit Global Vault')}</button>` : ''}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div class="rounded-xl border p-3.5 space-y-1" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
            <div class="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">01</div>
            <div class="font-semibold">${_bi('选定目录与范围', 'Pick Folder & Scope')}</div>
            <div class="text-[11px] opacity-75">${_bi('支持原生选目录、拖拽导入、最近目录与多项目批量对比。', 'Supports native folder picker, drag-and-drop, recent folders, and batch compare.')}</div>
          </div>
          <div class="rounded-xl border p-3.5 space-y-1" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
            <div class="font-mono text-[10px] text-sky-600 dark:text-sky-400 font-bold">02</div>
            <div class="font-semibold">${_bi('检查 8 项规则与 Token', 'Check 8 Rules & Tokens')}</div>
            <div class="text-[11px] opacity-75">${_bi('识别语法错误、重复名称、死链、Glob 冲突、注入风险与常驻膨胀。', 'Detects syntax errors, duplicates, dead refs, glob overlaps, injection risks, and bloat.')}</div>
          </div>
          <div class="rounded-xl border p-3.5 space-y-1" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
            <div class="font-mono text-[10px] text-amber-600 dark:text-amber-400 font-bold">03</div>
            <div class="font-semibold">${_bi('安全修复与路由导出', 'Safe Fix & Export')}</div>
            <div class="text-[11px] opacity-75">${_bi('先 Dry-Run 预览 Diff 再按条目勾选修复，并导出 SARIF / JSON / Meta-Router。', 'Preview before/after diffs first, apply selected fixes, and export SARIF/JSON/routers.')}</div>
          </div>
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-bold opacity-85">${_bi('内置体检规则一览（只读扫描）', 'Built-in Audit Rules (Read-Only)')}</h4>
            <span class="text-[11px] opacity-60 font-mono">${(auditState.rulesCatalog || FALLBACK_RULES).length} rules</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">${ruleCards}</div>
        </div>
      </div>
    `;
  }

  function renderIssuesListHtml(res) {
    const isEn = _lang() === 'en';
    const issues = res.report.issues || [];
    const filtered = filterAuditIssues(issues, auditState.issueFilter);
    if (issues.length === 0) {
      return `<div class="p-4 rounded-xl border text-xs text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10">${_bi('未发现规则冲突或格式问题。', 'No rule conflicts or formatting issues detected.')}</div>`;
    }
    if (filtered.length === 0) {
      return `<div class="p-4 rounded-xl border border-dashed text-xs opacity-75 text-center" style="border-color: var(--border-subtle);">${_bi('当前筛选条件下没有匹配的问题。', 'No issues match the current filter.')}</div>`;
    }
    return filtered.map((it) => {
      const origIdx = issues.indexOf(it);
      const lvCls = getIssueLevelClasses(it.level);
      const msg = isEn ? (it.message || it.message_zh || '') : (it.message_zh || it.message || '');
      const fix = isEn ? (it.fix || it.fix_zh || '') : (it.fix_zh || it.fix || '');
      const relPath = getRelativeIssuePath(res.directory, it.path);
      const locText = relPath ? `${relPath}${it.line ? `:${it.line}` : ''}` : '';
      return `<div class="rounded-xl border p-3 space-y-1.5" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${lvCls}">${escapeHtml(it.level || 'info')}</span>
            <span class="font-mono text-[11px] opacity-75">${escapeHtml(it.code || '')}</span>
            <span class="text-xs font-semibold truncate">${escapeHtml(it.skill_name || it.skill_id || '')}</span>
          </div>
          ${it.path ? `<div class="flex items-center gap-1.5 flex-shrink-0">
            <button type="button" data-oms-on-click="openAuditIssuePath(${origIdx}, true)" class="px-2 py-0.5 rounded-md text-[10px] border hover:border-sky-500/45 transition" style="border-color: var(--border-subtle);">${_bi('定位文件', 'Reveal')}</button>
            <button type="button" data-oms-on-click="openAuditIssuePath(${origIdx}, false)" class="px-2 py-0.5 rounded-md text-[10px] border hover:border-emerald-500/45 transition" style="border-color: var(--border-subtle);">${_bi('打开', 'Open')}</button>
          </div>` : ''}
        </div>
        ${locText ? `<div class="font-mono text-[10px] opacity-65 truncate" title="${escapeHtml(it.path)}">${escapeHtml(locText)}</div>` : ''}
        <div class="text-xs leading-relaxed">${escapeHtml(msg)}</div>
        ${fix ? `<div class="text-[11px] opacity-75">${_bi('修复建议：', 'Fix: ')}${escapeHtml(fix)}</div>` : ''}
      </div>`;
    }).join('');
  }

  function renderAuditView() {
    ensurePrefsHydrated();
    const root = typeof document !== 'undefined' ? document.getElementById('tab-view-audit') : null;
    if (!root) return;

    bindDropHandlers();

    if (!auditState.dir) {
      auditState.dir = loadSavedDir();
    }

    const input = document.getElementById('auditDirInput');
    if (input && !input.value && auditState.dir) {
      input.value = auditState.dir;
    }

    const btn = document.getElementById('auditRunBtn');
    if (btn) {
      btn.disabled = auditState.loading;
      btn.textContent = auditState.loading
        ? _bi('正在体检...', 'Auditing...')
        : _bi('开始规则体检', 'Run Audit');
    }

    const noticeBox = document.getElementById('auditNoticeBox');
    if (noticeBox && noticeBox.classList) {
      if (auditState.notice) {
        noticeBox.textContent = auditState.notice;
        noticeBox.classList.remove('hidden');
      } else {
        noticeBox.textContent = '';
        noticeBox.classList.add('hidden');
      }
    }

    const errBox = document.getElementById('auditErrorBox');
    if (errBox && errBox.classList) {
      if (auditState.error) {
        errBox.textContent = auditState.error;
        errBox.classList.remove('hidden');
      } else {
        errBox.textContent = '';
        errBox.classList.add('hidden');
      }
    }

    syncDirControls();
    renderQuickDirsRow();
    renderOptionsPanel();
    renderBatchPanel();

    const resultWrap = document.getElementById('auditResultContainer');
    if (!resultWrap) return;

    if (!auditState.result) {
      resultWrap.innerHTML = renderEmptyState();
      return;
    }

    const res = auditState.result;
    const rep = res.report;
    const gradeCls = getGradeBadgeClasses(rep.health_score);
    const isEn = _lang() === 'en';
    const savingsPct = computeSavingsPercent(rep);

    const errCount = rep.issues.filter((i) => String(i.level || '').toLowerCase() === 'error').length;
    const warnCount = rep.issues.filter((i) => String(i.level || '').toLowerCase() === 'warning').length;
    const infoCount = rep.issues.filter((i) => String(i.level || '').toLowerCase() === 'info').length;
    const issueCodes = Array.from(new Set(rep.issues.map((i) => String(i.code || '').toUpperCase()).filter(Boolean))).sort();

    const levelBtn = (lv, label, count) => {
      const active = auditState.issueFilter.level === lv;
      const cls = active
        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/45 font-semibold'
        : 'opacity-75 hover:opacity-100 border-transparent';
      return `<button type="button" data-oms-on-click="setAuditIssueLevelFilter('${lv}')" class="px-2 py-0.5 rounded-lg text-[11px] border transition ${cls}">${escapeHtml(label)} <span class="font-mono text-[10px] opacity-80">${count}</span></button>`;
    };
    const codeOpts = [`<option value="all">${_bi('全部规则', 'All Rules')}</option>`]
      .concat(issueCodes.map((c) => `<option value="${escapeHtml(c)}"${auditState.issueFilter.code === c ? ' selected' : ''}>${escapeHtml(c)}</option>`))
      .join('');

    const targetPrompt = res.routers[auditState.target] || '';
    const routerTargets = getOrderedRouterTargets(res.routers);
    const targetButtons = routerTargets.map((t) => {
      const active = auditState.target === t;
      const meta = getRouterTargetMeta(t);
      const cls = active
        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/45 font-semibold'
        : 'text-slate-600 dark:text-slate-300 hover:opacity-100 opacity-80 border-transparent';
      return `<button type="button" data-audit-action="select-target" data-audit-target="${escapeHtml(t)}" data-oms-on-click="selectAuditTarget('${escapeHtml(t)}')" class="px-2.5 py-1 rounded-lg text-xs border transition ${cls}">${escapeHtml(meta.label)}</button>`;
    }).join('');
    const routerTargetMeta = getRouterTargetMeta(auditState.target);
    const estRouterTokens = targetPrompt ? Math.max(1, Math.ceil(targetPrompt.length / 4)) : 0;

    const routerWriteReportHtml = auditState.routerWriteReport
      ? `<div class="rounded-xl border p-3 text-[11px] space-y-1" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
          <div class="font-mono font-semibold">${escapeHtml(auditState.routerWriteReport.full_path || '')}</div>
          <div>${auditState.routerWriteReport.written
            ? _bi(`已写入 ${auditState.routerWriteReport.bytes} 字节`, `Wrote ${auditState.routerWriteReport.bytes} bytes`)
            : _bi(`预览完成：将写入 ${auditState.routerWriteReport.relative_path}（${auditState.routerWriteReport.bytes} 字节）`, `Preview: will write ${auditState.routerWriteReport.relative_path} (${auditState.routerWriteReport.bytes} bytes)`)}
            ${auditState.routerWriteReport.exists ? ` · ${_bi('目标已存在，写入前自动备份 .oms-backup', 'Exists; .oms-backup created before overwrite')}` : ''}
          </div>
        </div>`
      : '';

    const selectedExport = auditState.exportTargets.find((t) => t.id === auditState.exportTarget) || null;
    const exportOptionsHtml = auditState.exportTargets.map((t) => {
      const mark = t.verified ? 'ok' : '·';
      const selected = t.id === auditState.exportTarget ? ' selected' : '';
      return `<option value="${escapeHtml(t.id)}"${selected}>[${mark}] ${escapeHtml(t.id)} — ${escapeHtml(t.name)} (${escapeHtml(t.sync_mode)})</option>`;
    }).join('');
    const exportReportHtml = auditState.exportReport
      ? `<div class="rounded-xl border p-3 text-xs space-y-1.5" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono font-semibold truncate">${escapeHtml(auditState.exportReport.dir || '')}</span>
            <span class="text-[11px] opacity-80">${escapeHtml(auditState.exportReport.note || '')}</span>
          </div>
          <div class="flex flex-wrap gap-3 text-[11px] tabular-nums">
            <span>${_bi('新增', 'Created')}: <strong>${Number(auditState.exportReport.created || 0)}</strong></span>
            <span>${_bi('修复', 'Repaired')}: <strong>${Number(auditState.exportReport.repaired || 0)}</strong></span>
            <span>${_bi('保留', 'Kept')}: <strong>${Number(auditState.exportReport.kept || 0)}</strong></span>
            <span>${_bi('冲突', 'Conflicts')}: <strong>${Number(auditState.exportReport.conflicts || 0)}</strong></span>
          </div>
        </div>`
      : '';
    const exportPanelHtml = auditState.exportTargets.length > 0
      ? `<section class="prism-glass-card rounded-2xl p-4 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold">${_bi('项目级规则导出', 'Project Rule Export')}</h3>
              <p class="text-[11px] opacity-70 mt-0.5">${_bi('仅写入当前项目目录，绝不修改用户主目录。请先 Dry-Run 预览后再确认写入。', 'Writes only inside the project directory (never $HOME). Preview with dry-run before applying.')}</p>
            </div>
            ${selectedExport && selectedExport.target_template ? `<span class="px-2 py-0.5 rounded-md font-mono text-[10px] border opacity-80" style="border-color: var(--border-subtle);">${escapeHtml(selectedExport.target_template)}</span>` : ''}
          </div>
          <div class="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
            <select id="auditExportTargetSelect" data-oms-on-change="selectAuditExportTarget(this.value)" class="flex-1 min-w-0 px-3 py-1.5 rounded-xl text-xs border outline-none" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);">${exportOptionsHtml}</select>
            <button id="auditExportPreviewBtn" type="button" data-oms-on-click="runAuditProjectExport(true)" ${auditState.exportLoading ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl text-xs font-semibold border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 transition flex-shrink-0">${auditState.exportLoading ? _bi('处理中...', 'Working...') : _bi('预览路径 (Dry-Run)', 'Preview (Dry-Run)')}</button>
            <button id="auditExportWriteBtn" type="button" data-oms-on-click="runAuditProjectExport(false)" ${auditState.exportLoading || !auditState.exportDryRunPassed ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white transition flex-shrink-0">${_bi('确认写入项目目录', 'Apply to Project')}</button>
          </div>
          ${auditState.exportError ? `<div class="rounded-xl px-3 py-2 text-xs border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300">${escapeHtml(auditState.exportError)}</div>` : ''}
          ${exportReportHtml}
        </section>`
      : `<section class="prism-glass-card rounded-2xl p-4 text-xs opacity-75">${_bi('当前环境暂无额外项目级导出目标（仅桌面端可用）。', 'No extra project export targets available in this environment.')}</section>`;

    const fixActions = auditState.fixReport && Array.isArray(auditState.fixReport.actions)
      ? auditState.fixReport.actions
      : [];
    const selectedSet = new Set(auditState.fixSelectedKeys || []);
    const selectedFixCount = fixActions.filter((a) => selectedSet.has(formatFixActionKey(a))).length;
    const fixReportHtml = auditState.fixReport
      ? `<div class="rounded-xl border p-3 space-y-2 text-xs" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-mono text-[11px] font-semibold">
              ${auditState.fixReport.dry_run
                ? _bi(`预览完成：共 ${fixActions.length} 项安全修复待执行`, `Preview ready: ${fixActions.length} safe fix(es) planned`)
                : _bi(`已应用：修改 ${Number(auditState.fixReport.modified_files || 0)} 个文件，跳过 ${Number(auditState.fixReport.skipped_files || 0)} 个`, `Applied: ${Number(auditState.fixReport.modified_files || 0)} file(s) modified, ${Number(auditState.fixReport.skipped_files || 0)} skipped`)}
            </div>
            ${auditState.fixReport.dry_run && fixActions.length > 0 ? `<div class="flex items-center gap-2 text-[11px]">
              <button type="button" data-oms-on-click="setAllAuditFixSelections(true)" class="underline opacity-75 hover:opacity-100">${_bi('全选', 'All')}</button>
              <button type="button" data-oms-on-click="setAllAuditFixSelections(false)" class="underline opacity-75 hover:opacity-100">${_bi('全不选', 'None')}</button>
            </div>` : ''}
          </div>
          ${fixActions.length === 0
            ? `<div class="text-[11px] opacity-75">${_bi('当前无需要自动修复的确定性元信息问题（安全告警与规则正文保持不变）。', 'No safe deterministic metadata fixes needed (security warnings and rule bodies stay untouched).')}</div>`
            : fixActions.map((act, idx) => {
              const key = formatFixActionKey(act);
              const checked = selectedSet.has(key);
              const rel = getRelativeIssuePath(res.directory, act.path);
              return `<div class="border-t pt-2 space-y-1.5" style="border-color: var(--border-subtle);">
                <div class="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  ${auditState.fixReport.dry_run ? `<input type="checkbox" ${checked ? 'checked' : ''} data-oms-on-change="toggleAuditFixSelection(${idx}, this.checked)" class="w-3.5 h-3.5 accent-emerald-500 cursor-pointer">` : ''}
                  <span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">${escapeHtml(act.rule_code || 'FIX')}</span>
                  <span class="opacity-80 truncate" title="${escapeHtml(act.path || '')}">${escapeHtml(rel || act.path || '')}</span>
                  <span class="opacity-65">${act.applied ? _bi('已写入', 'applied') : _bi('待写入', 'planned')}</span>
                </div>
                <div class="text-[11px] opacity-85">${escapeHtml(isEn ? (act.summary || act.summary_zh || '') : (act.summary_zh || act.summary || ''))}</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[10px] font-mono">
                  <div class="rounded-lg p-2 border border-rose-500/25 bg-rose-500/5 whitespace-pre-wrap break-words">
                    <div class="opacity-65 mb-0.5">- ${_bi('修改前', 'Before')}</div>
                    ${escapeHtml(act.before_snippet || '')}
                  </div>
                  <div class="rounded-lg p-2 border border-emerald-500/25 bg-emerald-500/5 whitespace-pre-wrap break-words">
                    <div class="opacity-65 mb-0.5">+ ${_bi('修改后', 'After')}</div>
                    ${escapeHtml(act.after_snippet || '')}
                  </div>
                </div>
              </div>`;
            }).join('')}
        </div>`
      : '';

    const activeTab = auditState.resultTab || 'issues';
    const tabBtn = (id, label, badge = '') => {
      const active = activeTab === id;
      const cls = active
        ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
        : 'opacity-80 hover:opacity-100 border-transparent';
      return `<button type="button" data-oms-on-click="setAuditResultTab('${id}')" class="px-3 py-1.5 rounded-xl text-xs border transition ${cls}">${escapeHtml(label)}${badge ? ` <span class="font-mono text-[10px] opacity-85">${escapeHtml(badge)}</span>` : ''}</button>`;
    };

    const canApplyFixes = !auditState.fixLoading && auditState.fixDryRunPassed && selectedFixCount > 0;

    resultWrap.innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="prism-glass-card rounded-2xl p-4 flex items-center justify-between gap-3 min-w-0">
          <div class="min-w-0 flex-1">
            <div class="text-[11px] opacity-70">${_bi('健康评级', 'Health Grade')}</div>
            <div class="text-xs mt-1 font-mono truncate" title="${escapeHtml(res.directory)}">${escapeHtml(res.directory)}</div>
          </div>
          <span class="w-11 h-11 rounded-xl border flex items-center justify-center text-xl font-extrabold flex-shrink-0 ${gradeCls}">${escapeHtml(rep.health_score)}</span>
        </div>
        <div class="prism-glass-card rounded-2xl p-4">
          <div class="text-[11px] opacity-70">${_bi('发现规则数', 'Rules Found')}</div>
          <div class="text-2xl font-bold mt-1 tabular-nums">${rep.total_skills}</div>
        </div>
        <div class="prism-glass-card rounded-2xl p-4">
          <div class="text-[11px] opacity-70">${_bi('每轮常驻 / 总 Token', 'Always-Apply / Total')}</div>
          <div class="text-xl font-bold mt-1 tabular-nums">${rep.always_apply_tokens} / ${rep.total_tokens}</div>
        </div>
        <div class="prism-glass-card rounded-2xl p-4">
          <div class="text-[11px] opacity-70">${_bi('预计可节省 Token', 'Est. Savings')}</div>
          <div class="flex items-baseline gap-1.5 mt-1">
            <span class="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">${rep.estimated_savings}</span>
            ${savingsPct > 0 ? `<span class="text-xs font-mono text-emerald-700 dark:text-emerald-300">(${savingsPct}%)</span>` : ''}
          </div>
        </div>
      </div>

      <div class="prism-glass-card rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1">
          ${tabBtn('issues', _bi('问题明细', 'Issues'), String(rep.issues.length))}
          ${tabBtn('router', _bi('Meta-Router 编译', 'Meta-Router'))}
          ${tabBtn('fix', _bi('安全自动修复', 'Safe Auto-Fix'), fixActions.length ? String(fixActions.length) : '')}
          ${tabBtn('export', _bi('项目级导出与报告', 'Export & Report'))}
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button type="button" data-oms-on-click="exportAuditReportAction('json', false)" ${auditState.reportExportLoading ? 'disabled' : ''} class="px-2 py-1 rounded-lg border hover:border-sky-500/45 transition" style="border-color: var(--border-subtle);">${_bi('复制 JSON', 'Copy JSON')}</button>
          <button type="button" data-oms-on-click="exportAuditReportAction('sarif', true)" ${auditState.reportExportLoading ? 'disabled' : ''} class="px-2 py-1 rounded-lg border hover:border-sky-500/45 transition" style="border-color: var(--border-subtle);">${_bi('导出 SARIF', 'Save SARIF')}</button>
          <button type="button" data-oms-on-click="exportAuditReportAction('markdown', true)" ${auditState.reportExportLoading ? 'disabled' : ''} class="px-2 py-1 rounded-lg border hover:border-sky-500/45 transition" style="border-color: var(--border-subtle);">${_bi('导出 MD', 'Save MD')}</button>
        </div>
      </div>

      <div id="auditPaneIssues" class="${activeTab === 'issues' ? '' : 'hidden'}">
        <section class="prism-glass-card rounded-2xl p-4 space-y-3">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div class="flex flex-wrap items-center gap-1.5">
              ${levelBtn('all', _bi('全部', 'All'), rep.issues.length)}
              ${levelBtn('error', _bi('错误', 'Error'), errCount)}
              ${levelBtn('warning', _bi('警告', 'Warning'), warnCount)}
              ${levelBtn('info', _bi('提示', 'Info'), infoCount)}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <select id="auditIssueCodeFilter" data-oms-on-change="setAuditIssueCodeFilter(this.value)" class="px-2.5 py-1 rounded-lg text-[11px] font-mono border outline-none" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);">${codeOpts}</select>
              <input id="auditIssueSearchInput" type="text" value="${escapeHtml(auditState.issueFilter.query)}" placeholder="${_bi('搜索规则名、路径或内容...', 'Search rule, path, or message...')}" data-oms-on-input="setAuditIssueQuery(this.value)" class="px-2.5 py-1 rounded-lg text-[11px] border outline-none w-52" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);">
            </div>
          </div>
          <div id="auditIssuesList" class="space-y-2 max-h-[480px] overflow-y-auto pr-1">${renderIssuesListHtml(res)}</div>
        </section>
      </div>

      <div id="auditPaneRouter" class="${activeTab === 'router' ? '' : 'hidden'}">
        <section class="prism-glass-card rounded-2xl p-4 space-y-3">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1">${targetButtons}</div>
            <div class="flex flex-wrap items-center gap-1.5 flex-shrink-0">
              <button type="button" data-oms-on-click="copyAuditRouterPrompt()" class="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition">${_bi('复制 Meta-Router', 'Copy Meta-Router')}</button>
              <button type="button" data-oms-on-click="saveAuditRouterPrompt()" class="px-3 py-1 rounded-lg text-xs font-medium border hover:border-sky-500/45 transition" style="border-color: var(--border-subtle);">${_bi('另存为...', 'Save As...')}</button>
              <button type="button" data-oms-on-click="runAuditRouterWrite(true)" ${auditState.routerWriteLoading ? 'disabled' : ''} class="px-3 py-1 rounded-lg text-xs font-medium border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 transition">${_bi('预览写入项目', 'Preview Write')}</button>
              <button type="button" data-oms-on-click="runAuditRouterWrite(false)" ${auditState.routerWriteLoading || !auditState.routerWriteDryRunPassed ? 'disabled' : ''} class="px-3 py-1 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white transition">${_bi('确认写入', 'Write File')}</button>
            </div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-75">
            <span>${_bi('推荐写入路径：', 'Target path: ')}<span class="font-mono">${escapeHtml(routerTargetMeta.file)}</span></span>
            <span class="tabular-nums">${_bi(`路由索引约 ${estRouterTokens} Tokens（原常驻 ${rep.always_apply_tokens}，预计节省 ${savingsPct}%）`, `Router index ~${estRouterTokens} tokens (vs ${rep.always_apply_tokens} always-apply, ~${savingsPct}% savings)`)}</span>
          </div>
          ${auditState.routerWriteError ? `<div class="rounded-xl px-3 py-2 text-xs border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300">${escapeHtml(auditState.routerWriteError)}</div>` : ''}
          ${routerWriteReportHtml}
          <pre id="auditRouterPreview" class="rounded-xl p-3 text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-words max-h-[420px] overflow-y-auto border" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${escapeHtml(targetPrompt || _bi('当前目标无编译结果', 'No compiled output for this target'))}</pre>
        </section>
      </div>

      <div id="auditPaneFix" class="${activeTab === 'fix' ? '' : 'hidden'}">
        <section class="prism-glass-card rounded-2xl p-4 space-y-2.5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold">${_bi('安全自动修复 (Dry-Run 优先)', 'Safe Auto-Fix (Dry-Run First)')}</h3>
              <p class="text-[11px] opacity-70 mt-0.5">${_bi('仅修复 Tab 缩进、超阈值 alwaysApply 降级与空白/缺失 description；绝不修改规则正文或安全告警。', 'Only fixes leading tabs, bloated alwaysApply flags, and blank/missing descriptions; never alters rule bodies or security findings.')}</p>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <button id="auditFixPreviewBtn" type="button" data-oms-on-click="runAuditSafeFixes(true)" ${auditState.fixLoading ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl text-xs font-semibold border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 transition">${auditState.fixLoading ? _bi('处理中...', 'Working...') : _bi('预览修复 (Dry-Run)', 'Preview Fixes')}</button>
              <button id="auditFixApplyBtn" type="button" data-oms-on-click="runAuditSafeFixes(false)" ${canApplyFixes ? '' : 'disabled'} class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white transition">${_bi(`确认应用已选 (${selectedFixCount})`, `Apply Selected (${selectedFixCount})`)}</button>
            </div>
          </div>
          ${auditState.fixError ? `<div class="rounded-xl px-3 py-2 text-xs border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300">${escapeHtml(auditState.fixError)}</div>` : ''}
          ${fixReportHtml}
        </section>
      </div>

      <div id="auditPaneExport" class="${activeTab === 'export' ? '' : 'hidden'} space-y-3.5">
        ${exportPanelHtml}
        <section class="prism-glass-card rounded-2xl p-4 space-y-2.5">
          <div>
            <h3 class="text-sm font-bold">${_bi('导出体检报告', 'Export Audit Report')}</h3>
            <p class="text-[11px] opacity-70 mt-0.5">${_bi('支持复制内容或通过系统保存对话框导出 JSON、SARIF 2.1.0（可用于 CI/GitHub Code Scanning）与 Markdown 摘要。', 'Copy or save reports as JSON, SARIF 2.1.0 (CI / Code Scanning), or Markdown summary.')}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <button type="button" data-oms-on-click="exportAuditReportAction('json', false)" class="px-3 py-1.5 rounded-xl border hover:border-sky-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${_bi('复制 JSON', 'Copy JSON')}</button>
            <button type="button" data-oms-on-click="exportAuditReportAction('json', true)" class="px-3 py-1.5 rounded-xl border hover:border-emerald-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${_bi('另存为 JSON', 'Save JSON')}</button>
            <button type="button" data-oms-on-click="exportAuditReportAction('sarif', false)" class="px-3 py-1.5 rounded-xl border hover:border-sky-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${_bi('复制 SARIF', 'Copy SARIF')}</button>
            <button type="button" data-oms-on-click="exportAuditReportAction('sarif', true)" class="px-3 py-1.5 rounded-xl border hover:border-emerald-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${_bi('另存为 SARIF', 'Save SARIF')}</button>
            <button type="button" data-oms-on-click="exportAuditReportAction('markdown', false)" class="px-3 py-1.5 rounded-xl border hover:border-sky-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${_bi('复制 Markdown', 'Copy Markdown')}</button>
            <button type="button" data-oms-on-click="exportAuditReportAction('markdown', true)" class="px-3 py-1.5 rounded-xl border hover:border-emerald-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${_bi('另存为 Markdown', 'Save Markdown')}</button>
          </div>
        </section>
      </div>
    `;
  }

  async function ensureAuditMetadataLoaded() {
    if (auditState.metaLoaded || auditState.metaLoading) return;
    if (typeof EngineBridge === 'undefined') return;
    auditState.metaLoading = true;
    try {
      const jobs = [];
      if (typeof EngineBridge.getAuditRuleCatalog === 'function') {
        jobs.push(EngineBridge.getAuditRuleCatalog().then((cat) => {
          if (cat && Array.isArray(cat.rules)) {
            auditState.rulesCatalog = normalizeRuleCatalog(cat.rules);
          }
        }).catch(() => {}));
      }
      if (typeof EngineBridge.getAuditQuickDirs === 'function') {
        jobs.push(EngineBridge.getAuditQuickDirs().then((dirs) => {
          if (Array.isArray(dirs)) auditState.quickDirs = dirs;
        }).catch(() => {}));
      }
      if (typeof EngineBridge.listExportTargets === 'function' && auditState.exportTargets.length === 0) {
        jobs.push(EngineBridge.listExportTargets().then((raw) => {
          auditState.exportTargets = normalizeExportTargets(raw);
          if (!auditState.exportTarget && auditState.exportTargets.length > 0) {
            auditState.exportTarget = auditState.exportTargets[0].id;
          }
        }).catch(() => {}));
      }
      await Promise.all(jobs);
      auditState.metaLoaded = true;
    } finally {
      auditState.metaLoading = false;
    }
    const view = typeof document !== 'undefined' ? document.getElementById('tab-view-audit') : null;
    if (view && !view.classList.contains('hidden')) {
      renderAuditView();
    }
  }

  async function validateSavedDirOnce() {
    if (auditState.savedDirValidated || isScreenshotMode()) return;
    auditState.savedDirValidated = true;
    const saved = loadSavedDir();
    if (!saved) return;
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.checkDirectoryExists !== 'function') return;
    const exists = await EngineBridge.checkDirectoryExists(saved);
    if (!exists && auditState.dir === saved && !auditState.result) {
      auditState.dir = '';
      removeStorage(STORAGE_KEY);
      const inp = document.getElementById('auditDirInput');
      if (inp) inp.value = '';
      auditState.notice = _bi(
        `上次体检目录已不存在或已移动，已自动清空：${saved}`,
        `Previous audit folder no longer exists and was cleared: ${saved}`
      );
      renderAuditView();
    }
  }

  async function ensureExportTargetsLoaded() {
    if (auditState.exportTargets.length > 0) return;
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.listExportTargets !== 'function') return;
    try {
      const raw = await EngineBridge.listExportTargets();
      auditState.exportTargets = normalizeExportTargets(raw);
      if (!auditState.exportTarget && auditState.exportTargets.length > 0) {
        auditState.exportTarget = auditState.exportTargets[0].id;
      }
    } catch (_) {}
  }

  function handleAuditDirInput(value) {
    auditState.dir = String(value || '');
    syncDirControls();
  }

  function clearAuditDirectory() {
    auditState.dir = '';
    auditState.error = '';
    auditState.notice = '';
    auditState.result = null;
    auditState.fixReport = null;
    auditState.fixDryRunPassed = false;
    auditState.fixSelectedKeys = [];
    auditState.routerWriteReport = null;
    auditState.routerWriteDryRunPassed = false;
    const inp = document.getElementById('auditDirInput');
    if (inp) inp.value = '';
    removeStorage(STORAGE_KEY);
    renderAuditView();
  }

  async function pickAuditDirectory() {
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.pickScanDirectory !== 'function') {
      auditState.error = _bi('当前环境不支持原生目录选择器，请手动输入路径。', 'Native folder picker is unavailable here; please type a path.');
      renderAuditView();
      return;
    }
    try {
      const picked = await EngineBridge.pickScanDirectory(_bi('选择要体检的项目目录', 'Choose Project Directory to Audit'));
      if (!picked) return;
      await applySelectedDirectory(picked);
    } catch (err) {
      auditState.error = String((err && err.message) || err || _bi('打开目录选择器失败', 'Failed to open folder picker'));
      renderAuditView();
    }
  }

  async function applySelectedDirectory(dir, forceRun = false) {
    const clean = String(dir || '').trim();
    if (!clean) return;
    auditState.dir = clean;
    auditState.notice = '';
    auditState.error = '';
    const inp = document.getElementById('auditDirInput');
    if (inp) inp.value = clean;
    syncDirControls();
    if (forceRun || auditState.prefs.autoRunOnPick !== false) {
      await runProjectAudit();
    } else {
      renderAuditView();
    }
  }

  async function openAuditCurrentDir() {
    const inp = document.getElementById('auditDirInput');
    const dir = inp ? inp.value.trim() : auditState.dir.trim();
    if (!dir) return;
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.openPathInOS !== 'function') return;
    try {
      await EngineBridge.openPathInOS(dir, false);
    } catch (err) {
      notify(String((err && err.message) || err || _bi('打开目录失败', 'Failed to open folder')), 'error');
    }
  }

  async function selectAuditQuickDir(idx) {
    const item = auditState.quickDirs[idx];
    if (!item || !item.path) return;
    await applySelectedDirectory(item.path, true);
  }

  async function selectAuditRecentDir(idx) {
    const dir = auditState.recentDirs[idx];
    if (!dir) return;
    await applySelectedDirectory(dir, true);
  }

  function removeAuditRecentDir(idx) {
    if (idx < 0 || idx >= auditState.recentDirs.length) return;
    auditState.recentDirs.splice(idx, 1);
    saveRecentDirs(auditState.recentDirs);
    renderQuickDirsRow();
  }

  function toggleAuditAutoRun(checked) {
    auditState.prefs.autoRunOnPick = Boolean(checked);
    savePrefs();
  }

  function setAuditScope(val) {
    auditState.prefs.includeAllMd = val === 'all_md';
    savePrefs();
    renderOptionsPanel();
  }

  function setAuditDefaultTarget(val) {
    if (!val) return;
    auditState.prefs.defaultTarget = val;
    auditState.target = val;
    auditState.routerWriteDryRunPassed = false;
    auditState.routerWriteReport = null;
    savePrefs();
    renderAuditView();
  }

  function toggleAuditAdvancedOptions() {
    auditState.advancedOpen = !auditState.advancedOpen;
    renderOptionsPanel();
  }

  function setAuditBloatThreshold(rawVal) {
    const num = Number(rawVal);
    if (!Number.isFinite(num)) return;
    auditState.prefs.bloatThreshold = Math.max(100, Math.min(200000, Math.round(num)));
    savePrefs();
    renderOptionsPanel();
  }

  function setAuditMaxDepth(rawVal) {
    if (rawVal === 'unlimited' || rawVal === '') {
      auditState.prefs.maxDepth = null;
    } else {
      const n = Number(rawVal);
      auditState.prefs.maxDepth = Number.isFinite(n) ? Math.max(0, Math.min(10, Math.round(n))) : null;
    }
    savePrefs();
    renderOptionsPanel();
  }

  function toggleAuditSubprojects(checked) {
    auditState.prefs.includeSubprojects = Boolean(checked);
    savePrefs();
    renderOptionsPanel();
  }

  function toggleAuditRuleEnabled(ruleCode, enabled) {
    const code = String(ruleCode || '').toUpperCase();
    if (!code) return;
    const set = new Set((auditState.prefs.disabledRules || []).map((s) => String(s).toUpperCase()));
    if (enabled) set.delete(code);
    else set.add(code);
    auditState.prefs.disabledRules = Array.from(set);
    savePrefs();
    renderOptionsPanel();
  }

  function addAuditExcludeDir() {
    const inp = document.getElementById('auditExcludeDirInput');
    if (!inp) return;
    const val = String(inp.value || '').trim();
    if (!val) return;
    if (!auditState.prefs.excludeDirs.includes(val)) {
      auditState.prefs.excludeDirs.push(val);
      savePrefs();
    }
    inp.value = '';
    renderOptionsPanel();
  }

  function removeAuditExcludeDir(idx) {
    if (idx < 0 || idx >= auditState.prefs.excludeDirs.length) return;
    auditState.prefs.excludeDirs.splice(idx, 1);
    savePrefs();
    renderOptionsPanel();
  }

  function resetAuditExcludeDirs() {
    auditState.prefs.excludeDirs = DEFAULT_EXCLUDE_DIRS.slice();
    savePrefs();
    renderOptionsPanel();
  }

  function resetAuditOptions() {
    auditState.prefs = defaultPrefs();
    auditState.target = auditState.prefs.defaultTarget;
    savePrefs();
    renderAuditView();
  }

  function setAuditResultTab(tabId) {
    if (!['issues', 'router', 'fix', 'export'].includes(tabId)) return;
    auditState.resultTab = tabId;
    renderAuditView();
  }

  function setAuditIssueLevelFilter(level) {
    auditState.issueFilter.level = String(level || 'all').toLowerCase();
    renderAuditView();
  }

  function setAuditIssueCodeFilter(code) {
    auditState.issueFilter.code = String(code || 'all');
    renderAuditView();
  }

  function setAuditIssueQuery(query) {
    auditState.issueFilter.query = String(query || '');
    const listEl = document.getElementById('auditIssuesList');
    if (listEl && auditState.result) {
      listEl.innerHTML = renderIssuesListHtml(auditState.result);
    }
  }

  async function openAuditIssuePath(idx, reveal = true) {
    if (!auditState.result) return;
    const it = auditState.result.report.issues[idx];
    if (!it || !it.path) return;
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.openPathInOS !== 'function') return;
    try {
      await EngineBridge.openPathInOS(it.path, Boolean(reveal));
    } catch (err) {
      notify(String((err && err.message) || err || _bi('打开路径失败', 'Failed to open path')), 'error');
    }
  }

  async function runProjectAudit() {
    ensurePrefsHydrated();
    const input = document.getElementById('auditDirInput');
    const dir = input ? input.value.trim() : auditState.dir.trim();
    if (!dir) {
      auditState.error = _bi('请先输入项目目录路径。', 'Please enter a project directory path.');
      renderAuditView();
      return;
    }
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.auditDirectory !== 'function') {
      auditState.error = _bi('当前环境未加载 EngineBridge。', 'EngineBridge is unavailable in this environment.');
      renderAuditView();
      return;
    }
    auditState.dir = dir;
    auditState.loading = true;
    auditState.notice = '';
    auditState.error = '';
    auditState.exportReport = null;
    auditState.exportError = '';
    auditState.exportDryRunPassed = false;
    auditState.routerWriteReport = null;
    auditState.routerWriteError = '';
    auditState.routerWriteDryRunPassed = false;
    auditState.fixReport = null;
    auditState.fixError = '';
    auditState.fixDryRunPassed = false;
    auditState.fixSelectedKeys = [];
    saveDir(dir);
    auditState.recentDirs = addUniqueDir(auditState.recentDirs, dir, MAX_RECENT_DIRS);
    saveRecentDirs(auditState.recentDirs);
    renderAuditView();
    try {
      const opts = buildAuditOptionsPayload(auditState.prefs);
      const raw = await EngineBridge.auditDirectory(dir, opts);
      auditState.result = normalizeAuditResult(raw);
      if (!auditState.result.routers[auditState.target]) {
        const keys = Object.keys(auditState.result.routers);
        if (keys.length > 0) auditState.target = keys[0];
      }
      await ensureExportTargetsLoaded();
    } catch (err) {
      auditState.result = null;
      auditState.error = String((err && err.message) || err || _bi('规则体检失败', 'Audit failed'));
    } finally {
      auditState.loading = false;
      renderAuditView();
    }
  }

  function selectAuditTarget(target) {
    if (!target) return;
    auditState.target = target;
    auditState.routerWriteDryRunPassed = false;
    auditState.routerWriteReport = null;
    auditState.routerWriteError = '';
    renderAuditView();
  }

  function selectAuditExportTarget(targetId) {
    if (!targetId) return;
    auditState.exportTarget = targetId;
    auditState.exportReport = null;
    auditState.exportError = '';
    auditState.exportDryRunPassed = false;
    renderAuditView();
  }

  async function runAuditProjectExport(dryRun = true) {
    if (!auditState.dir) {
      auditState.exportError = _bi('请先输入并审计项目目录。', 'Please audit a project directory first.');
      renderAuditView();
      return;
    }
    if (!auditState.exportTarget) {
      auditState.exportError = _bi('请先选择导出目标。', 'Please select an export target.');
      renderAuditView();
      return;
    }
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.exportProjectRules !== 'function') {
      auditState.exportError = _bi('当前环境未加载项目导出能力。', 'Project export bridge is unavailable.');
      renderAuditView();
      return;
    }
    auditState.exportLoading = true;
    auditState.exportError = '';
    renderAuditView();
    try {
      const report = await EngineBridge.exportProjectRules(auditState.exportTarget, auditState.dir, Boolean(dryRun));
      auditState.exportReport = report || {};
      auditState.exportDryRunPassed = Boolean(dryRun) || auditState.exportDryRunPassed;
      notify(
        dryRun
          ? _bi(`已预览 ${auditState.exportTarget} 导出路径`, `Previewed ${auditState.exportTarget} export path`)
          : _bi(`已写入 ${auditState.exportTarget} 项目规则`, `Exported ${auditState.exportTarget} project rules`),
        'success'
      );
    } catch (err) {
      auditState.exportError = String((err && err.message) || err || _bi('导出失败', 'Export failed'));
      if (dryRun) auditState.exportDryRunPassed = false;
    } finally {
      auditState.exportLoading = false;
      renderAuditView();
    }
  }

  function toggleAuditFixSelection(idx, checked) {
    const actions = auditState.fixReport && Array.isArray(auditState.fixReport.actions) ? auditState.fixReport.actions : [];
    const act = actions[idx];
    if (!act) return;
    const key = formatFixActionKey(act);
    const set = new Set(auditState.fixSelectedKeys || []);
    if (checked) set.add(key);
    else set.delete(key);
    auditState.fixSelectedKeys = Array.from(set);
    renderAuditView();
  }

  function setAllAuditFixSelections(selectAll) {
    const actions = auditState.fixReport && Array.isArray(auditState.fixReport.actions) ? auditState.fixReport.actions : [];
    auditState.fixSelectedKeys = selectAll ? actions.map(formatFixActionKey).filter(Boolean) : [];
    renderAuditView();
  }

  async function runAuditSafeFixes(dryRun = true) {
    if (!auditState.dir) {
      auditState.fixError = _bi('请先输入并审计项目目录。', 'Please audit a project directory first.');
      renderAuditView();
      return;
    }
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.fixDirectoryRules !== 'function') {
      auditState.fixError = _bi('当前环境未加载规则自动修复能力。', 'Rule auto-fix bridge is unavailable.');
      renderAuditView();
      return;
    }
    const opts = buildAuditOptionsPayload(auditState.prefs);
    const selectedKeys = dryRun ? null : auditState.fixSelectedKeys.slice();
    if (!dryRun && (!selectedKeys || selectedKeys.length === 0)) {
      auditState.fixError = _bi('请至少勾选一项要应用的修复。', 'Please select at least one fix to apply.');
      renderAuditView();
      return;
    }
    auditState.fixLoading = true;
    auditState.fixError = '';
    renderAuditView();
    try {
      const report = await EngineBridge.fixDirectoryRules(auditState.dir, Boolean(dryRun), opts, selectedKeys);
      auditState.fixReport = report || { dry_run: Boolean(dryRun), actions: [], modified_files: 0, skipped_files: 0 };
      const actions = Array.isArray(auditState.fixReport.actions) ? auditState.fixReport.actions : [];
      if (dryRun) {
        auditState.fixDryRunPassed = true;
        auditState.fixSelectedKeys = actions.map(formatFixActionKey).filter(Boolean);
      } else {
        auditState.fixDryRunPassed = false;
        auditState.fixSelectedKeys = [];
        if (typeof EngineBridge.auditDirectory === 'function') {
          const refreshed = await EngineBridge.auditDirectory(auditState.dir, opts);
          auditState.result = normalizeAuditResult(refreshed);
        }
      }
      notify(
        dryRun
          ? _bi(`预览完成：${actions.length} 项安全修复`, `Previewed ${actions.length} safe fix(es)`)
          : _bi(`已修复 ${Number(auditState.fixReport.modified_files || 0)} 个规则文件`, `Fixed ${Number(auditState.fixReport.modified_files || 0)} rule file(s)`),
        'success'
      );
    } catch (err) {
      auditState.fixError = String((err && err.message) || err || _bi('自动修复失败', 'Auto-fix failed'));
      if (dryRun) auditState.fixDryRunPassed = false;
    } finally {
      auditState.fixLoading = false;
      renderAuditView();
    }
  }

  async function copyAuditRouterPrompt() {
    if (!auditState.result) return;
    const text = auditState.result.routers[auditState.target] || '';
    if (!text) return;
    try {
      if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      }
      notify(_bi(`已复制 ${auditState.target} Meta-Router 提示词`, `Copied ${auditState.target} Meta-Router prompt`), 'success');
    } catch (_) {
      notify(_bi('复制失败，请手动全选复制', 'Copy failed, please select manually'), 'error');
    }
  }

  async function saveAuditRouterPrompt() {
    if (!auditState.result) return;
    const text = auditState.result.routers[auditState.target] || '';
    if (!text) return;
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.saveTextWithDialog !== 'function') {
      notify(_bi('当前环境不支持保存对话框，请改用复制', 'Save dialog unavailable; use copy instead'), 'error');
      return;
    }
    const meta = getRouterTargetMeta(auditState.target);
    const defaultName = baseName(meta.file) || `meta-router-${auditState.target}.md`;
    try {
      const saved = await EngineBridge.saveTextWithDialog(defaultName, text, _bi('保存 Meta-Router 文件', 'Save Meta-Router File'));
      if (saved) notify(_bi(`已保存到 ${saved}`, `Saved to ${saved}`), 'success');
    } catch (err) {
      notify(String((err && err.message) || err || _bi('保存失败', 'Save failed')), 'error');
    }
  }

  async function runAuditRouterWrite(dryRun = true) {
    if (!auditState.dir || !auditState.result) return;
    const text = auditState.result.routers[auditState.target] || '';
    if (!text) return;
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.writeRouterToProject !== 'function') {
      auditState.routerWriteError = _bi('当前环境不支持写入项目路由文件。', 'Writing router files is unavailable here.');
      renderAuditView();
      return;
    }
    auditState.routerWriteLoading = true;
    auditState.routerWriteError = '';
    renderAuditView();
    try {
      const report = await EngineBridge.writeRouterToProject(auditState.dir, auditState.target, text, Boolean(dryRun));
      auditState.routerWriteReport = report;
      auditState.routerWriteDryRunPassed = Boolean(dryRun) ? true : false;
      notify(
        dryRun
          ? _bi(`预览完成：${report.relative_path}`, `Preview ready: ${report.relative_path}`)
          : _bi(`已写入 ${report.relative_path}`, `Wrote ${report.relative_path}`),
        'success'
      );
    } catch (err) {
      auditState.routerWriteError = String((err && err.message) || err || _bi('写入失败', 'Write failed'));
      if (dryRun) auditState.routerWriteDryRunPassed = false;
    } finally {
      auditState.routerWriteLoading = false;
      renderAuditView();
    }
  }

  async function exportAuditReportAction(format = 'json', saveWithDialog = false) {
    if (!auditState.dir || !auditState.result) return;
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.exportAuditReport !== 'function') {
      notify(_bi('当前环境不支持导出报告。', 'Report export is unavailable here.'), 'error');
      return;
    }
    auditState.reportExportLoading = true;
    try {
      const opts = buildAuditOptionsPayload(auditState.prefs);
      const res = await EngineBridge.exportAuditReport(auditState.dir, format, opts, Boolean(saveWithDialog));
      if (saveWithDialog) {
        if (res && res.saved_path) {
          notify(_bi(`报告已保存：${res.saved_path}`, `Report saved: ${res.saved_path}`), 'success');
        }
      } else if (res && res.content) {
        if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(res.content);
        }
        notify(_bi(`已复制 ${String(format).toUpperCase()} 报告`, `Copied ${String(format).toUpperCase()} report`), 'success');
      }
    } catch (err) {
      notify(String((err && err.message) || err || _bi('导出报告失败', 'Failed to export report')), 'error');
    } finally {
      auditState.reportExportLoading = false;
    }
  }

  function toggleAuditBatchPanel() {
    auditState.batchOpen = !auditState.batchOpen;
    syncDirControls();
    renderBatchPanel();
  }

  function updateBatchDirsInput(val) {
    auditState.batchText = String(val || '');
  }

  function addCurrentDirToBatch() {
    const inp = document.getElementById('auditDirInput');
    const dir = inp ? inp.value.trim() : auditState.dir.trim();
    if (!dir) {
      auditState.batchError = _bi('请先在顶部输入或选择一个目录。', 'Enter or pick a folder above first.');
      renderBatchPanel();
      return;
    }
    const lines = auditState.batchText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!lines.includes(dir)) lines.push(dir);
    auditState.batchText = lines.join('\n');
    auditState.batchError = '';
    renderBatchPanel();
  }

  async function pickBatchAuditDirectory() {
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.pickScanDirectory !== 'function') return;
    try {
      const picked = await EngineBridge.pickScanDirectory(_bi('选择要加入批量对比的项目目录', 'Pick Folder for Batch Compare'));
      if (!picked) return;
      const lines = auditState.batchText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (!lines.includes(picked)) lines.push(picked);
      auditState.batchText = lines.join('\n');
      auditState.batchError = '';
      renderBatchPanel();
    } catch (err) {
      auditState.batchError = String((err && err.message) || err || _bi('选择目录失败', 'Failed to pick folder'));
      renderBatchPanel();
    }
  }

  function clearBatchAuditList() {
    auditState.batchText = '';
    auditState.batchResults = [];
    auditState.batchError = '';
    renderBatchPanel();
  }

  function removeBatchAuditItem(idx) {
    if (idx < 0 || idx >= auditState.batchResults.length) return;
    auditState.batchResults.splice(idx, 1);
    renderBatchPanel();
  }

  async function openBatchAuditItem(idx) {
    const item = auditState.batchResults[idx];
    if (!item || !item.directory) return;
    await applySelectedDirectory(item.directory, true);
  }

  async function runBatchAudit() {
    const dirs = auditState.batchText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (dirs.length === 0) {
      auditState.batchError = _bi('请至少输入一个项目目录。', 'Enter at least one project directory.');
      renderBatchPanel();
      return;
    }
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.batchAuditDirectories !== 'function') {
      auditState.batchError = _bi('当前环境不支持批量体检。', 'Batch audit is unavailable in this environment.');
      renderBatchPanel();
      return;
    }
    auditState.batchLoading = true;
    auditState.batchError = '';
    renderBatchPanel();
    try {
      const opts = buildAuditOptionsPayload(auditState.prefs);
      const res = await EngineBridge.batchAuditDirectories(dirs, opts);
      auditState.batchResults = Array.isArray(res) ? res : [];
    } catch (err) {
      auditState.batchError = String((err && err.message) || err || _bi('批量体检失败', 'Batch audit failed'));
    } finally {
      auditState.batchLoading = false;
      renderBatchPanel();
    }
  }

  async function openAuditForDirectory(dir) {
    if (!dir) return;
    if (typeof window !== 'undefined' && typeof window.selectSidebarNav === 'function') {
      window.selectSidebarNav('audit');
    } else if (typeof window !== 'undefined' && typeof window.switchMainTab === 'function') {
      window.switchMainTab('audit');
    }
    await applySelectedDirectory(dir, true);
  }

  function setDropHighlight(active) {
    const card = document.getElementById('auditDropCard');
    if (!card || !card.classList) return;
    if (active) {
      card.classList.add('border-emerald-500', 'ring-2', 'ring-emerald-500/35');
      card.classList.remove('border-transparent');
    } else {
      card.classList.remove('border-emerald-500', 'ring-2', 'ring-emerald-500/35');
      card.classList.add('border-transparent');
    }
  }

  function bindDropHandlers() {
    if (!auditState.dropEventsBound) {
      const card = document.getElementById('auditDropCard');
      if (card && typeof card.addEventListener === 'function') {
        auditState.dropEventsBound = true;
        card.addEventListener('dragover', (e) => {
          e.preventDefault();
          setDropHighlight(true);
        });
        card.addEventListener('dragleave', (e) => {
          if (e.target === card) setDropHighlight(false);
        });
        card.addEventListener('drop', (e) => {
          e.preventDefault();
          setDropHighlight(false);
          const files = e.dataTransfer && e.dataTransfer.files;
          if (files && files.length > 0 && files[0].path) {
            applySelectedDirectory(files[0].path, auditState.prefs.autoRunOnPick !== false);
          }
        });
      }
    }
    if (!auditState.tauriDropBound && typeof window !== 'undefined' && window.__TAURI__ && window.__TAURI__.event && typeof window.__TAURI__.event.listen === 'function') {
      auditState.tauriDropBound = true;
      const isAuditVisible = () => {
        const view = document.getElementById('tab-view-audit');
        return Boolean(view && !view.classList.contains('hidden'));
      };
      window.__TAURI__.event.listen('tauri://drag-enter', () => {
        if (isAuditVisible()) setDropHighlight(true);
      }).catch(() => {});
      window.__TAURI__.event.listen('tauri://drag-leave', () => {
        setDropHighlight(false);
      }).catch(() => {});
      window.__TAURI__.event.listen('tauri://drag-drop', (event) => {
        setDropHighlight(false);
        if (!isAuditVisible()) return;
        const paths = event && event.payload && Array.isArray(event.payload.paths) ? event.payload.paths : [];
        if (paths.length > 0) {
          applySelectedDirectory(paths[0], auditState.prefs.autoRunOnPick !== false);
        }
      }).catch(() => {});
    }
  }

  function renderAuditViewAndHydrate() {
    renderAuditView();
    ensureAuditMetadataLoaded();
    validateSavedDirOnce();
  }

  if (typeof window !== 'undefined') {
    window.renderAuditView = renderAuditViewAndHydrate;
    window.runProjectAudit = runProjectAudit;
    window.selectAuditTarget = selectAuditTarget;
    window.selectAuditExportTarget = selectAuditExportTarget;
    window.runAuditProjectExport = runAuditProjectExport;
    window.runAuditSafeFixes = runAuditSafeFixes;
    window.copyAuditRouterPrompt = copyAuditRouterPrompt;
    window.saveAuditRouterPrompt = saveAuditRouterPrompt;
    window.runAuditRouterWrite = runAuditRouterWrite;
    window.exportAuditReportAction = exportAuditReportAction;
    window.pickAuditDirectory = pickAuditDirectory;
    window.clearAuditDirectory = clearAuditDirectory;
    window.openAuditCurrentDir = openAuditCurrentDir;
    window.handleAuditDirInput = handleAuditDirInput;
    window.selectAuditQuickDir = selectAuditQuickDir;
    window.selectAuditRecentDir = selectAuditRecentDir;
    window.removeAuditRecentDir = removeAuditRecentDir;
    window.toggleAuditAutoRun = toggleAuditAutoRun;
    window.setAuditScope = setAuditScope;
    window.setAuditDefaultTarget = setAuditDefaultTarget;
    window.toggleAuditAdvancedOptions = toggleAuditAdvancedOptions;
    window.setAuditBloatThreshold = setAuditBloatThreshold;
    window.setAuditMaxDepth = setAuditMaxDepth;
    window.toggleAuditSubprojects = toggleAuditSubprojects;
    window.toggleAuditRuleEnabled = toggleAuditRuleEnabled;
    window.addAuditExcludeDir = addAuditExcludeDir;
    window.removeAuditExcludeDir = removeAuditExcludeDir;
    window.resetAuditExcludeDirs = resetAuditExcludeDirs;
    window.resetAuditOptions = resetAuditOptions;
    window.setAuditResultTab = setAuditResultTab;
    window.setAuditIssueLevelFilter = setAuditIssueLevelFilter;
    window.setAuditIssueCodeFilter = setAuditIssueCodeFilter;
    window.setAuditIssueQuery = setAuditIssueQuery;
    window.openAuditIssuePath = openAuditIssuePath;
    window.toggleAuditFixSelection = toggleAuditFixSelection;
    window.setAllAuditFixSelections = setAllAuditFixSelections;
    window.toggleAuditBatchPanel = toggleAuditBatchPanel;
    window.updateBatchDirsInput = updateBatchDirsInput;
    window.addCurrentDirToBatch = addCurrentDirToBatch;
    window.pickBatchAuditDirectory = pickBatchAuditDirectory;
    window.clearBatchAuditList = clearBatchAuditList;
    window.removeBatchAuditItem = removeBatchAuditItem;
    window.openBatchAuditItem = openBatchAuditItem;
    window.runBatchAudit = runBatchAudit;
    window.openAuditForDirectory = openAuditForDirectory;
    window.addEventListener('ohmyskills:langchange', () => {
      const view = document.getElementById('tab-view-audit');
      if (view && !view.classList.contains('hidden')) {
        renderAuditView();
      }
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      normalizeAuditResult,
      getOrderedRouterTargets,
      normalizeExportTargets,
      getGradeBadgeClasses,
      getIssueLevelClasses,
      escapeHtml,
      computeSavingsPercent,
      getRouterTargetMeta,
      getRelativeIssuePath,
      formatFixActionKey,
      filterAuditIssues,
      buildAuditOptionsPayload,
      addUniqueDir
    };
  }
})();
