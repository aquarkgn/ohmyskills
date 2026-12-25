(function () {
  const STORAGE_KEY = 'ohmyskills_audit_last_dir';
  let auditState = {
    dir: '',
    target: 'cursor',
    loading: false,
    error: '',
    result: null
  };

  function _lang() {
    return (typeof window !== 'undefined' && window.I18n && typeof window.I18n.getLang === 'function')
      ? window.I18n.getLang()
      : 'zh';
  }

  function _bi(zh, en) {
    return _lang() === 'en' ? en : zh;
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

  function loadSavedDir() {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(STORAGE_KEY) || '';
      }
    } catch (_) {}
    return '';
  }

  function saveDir(dir) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, dir);
      }
    } catch (_) {}
  }

  function renderAuditView() {
    const root = typeof document !== 'undefined' ? document.getElementById('tab-view-audit') : null;
    if (!root) return;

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

    const errBox = document.getElementById('auditErrorBox');
    if (errBox) {
      if (auditState.error) {
        errBox.textContent = auditState.error;
        errBox.classList.remove('hidden');
      } else {
        errBox.textContent = '';
        errBox.classList.add('hidden');
      }
    }

    const resultWrap = document.getElementById('auditResultContainer');
    if (!resultWrap) return;

    if (!auditState.result) {
      resultWrap.innerHTML = `<div class="prism-glass-card rounded-2xl p-8 text-center text-xs opacity-75">${_bi(
        '输入项目绝对路径（包含 .cursor/rules、CLAUDE.md 或 AGENTS.md），即可执行规则体检并生成按需 Meta-Router 提示词。',
        'Enter a project directory path containing .cursor/rules, CLAUDE.md, or AGENTS.md to audit rules and compile Meta-Router prompts.'
      )}</div>`;
      return;
    }

    const res = auditState.result;
    const rep = res.report;
    const gradeCls = getGradeBadgeClasses(rep.health_score);
    const isEn = _lang() === 'en';

    const issuesHtml = rep.issues.length === 0
      ? `<div class="p-4 rounded-xl border text-xs text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10">${_bi('未发现规则冲突或格式问题。', 'No rule conflicts or formatting issues detected.')}</div>`
      : rep.issues.map((it) => {
        const lvCls = getIssueLevelClasses(it.level);
        const msg = isEn ? (it.message || it.message_zh || '') : (it.message_zh || it.message || '');
        const fix = isEn ? (it.fix || it.fix_zh || '') : (it.fix_zh || it.fix || '');
        return `<div class="rounded-xl border p-3 space-y-1.5" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${lvCls}">${escapeHtml(it.level || 'info')}</span>
            <span class="font-mono text-[11px] opacity-70">${escapeHtml(it.code || '')}</span>
            <span class="text-xs font-semibold truncate">${escapeHtml(it.skill_name || it.skill_id || '')}</span>
          </div>
          <div class="text-xs leading-relaxed">${escapeHtml(msg)}</div>
          ${fix ? `<div class="text-[11px] opacity-75">${_bi('修复建议：', 'Fix: ')}${escapeHtml(fix)}</div>` : ''}
        </div>`;
      }).join('');

    const targetPrompt = res.routers[auditState.target] || '';
    const targetButtons = ['cursor', 'claude', 'antigravity'].map((t) => {
      const active = auditState.target === t;
      const cls = active
        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/45 font-semibold'
        : 'text-slate-600 dark:text-slate-300 hover:opacity-100 opacity-80 border-transparent';
      return `<button type="button" onclick="selectAuditTarget('${t}')" class="px-3 py-1 rounded-lg text-xs border transition ${cls}">${escapeHtml(t)}</button>`;
    }).join('');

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
          <div class="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400 tabular-nums">${rep.estimated_savings}</div>
        </div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <section class="prism-glass-card rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-bold">${_bi(`体检问题明细 (${rep.issues.length})`, `Diagnostic Issues (${rep.issues.length})`)}</h3>
          </div>
          <div class="space-y-2 max-h-[420px] overflow-y-auto pr-1">${issuesHtml}</div>
        </section>
        <section class="prism-glass-card rounded-2xl p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center space-x-1">${targetButtons}</div>
            <button type="button" onclick="copyAuditRouterPrompt()" class="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition">${_bi('复制 Meta-Router', 'Copy Meta-Router')}</button>
          </div>
          <pre id="auditRouterPreview" class="rounded-xl p-3 text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-words max-h-[420px] overflow-y-auto border" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${escapeHtml(targetPrompt || _bi('当前目标无编译结果', 'No compiled output for this target'))}</pre>
        </section>
      </div>
    `;
  }

  async function runProjectAudit() {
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
    auditState.error = '';
    saveDir(dir);
    renderAuditView();
    try {
      const raw = await EngineBridge.auditDirectory(dir);
      auditState.result = normalizeAuditResult(raw);
      if (!auditState.result.routers[auditState.target]) {
        const keys = Object.keys(auditState.result.routers);
        if (keys.length > 0) auditState.target = keys[0];
      }
    } catch (err) {
      auditState.error = String((err && err.message) || err || _bi('规则体检失败', 'Audit failed'));
    } finally {
      auditState.loading = false;
      renderAuditView();
    }
  }

  function selectAuditTarget(target) {
    if (!target) return;
    auditState.target = target;
    renderAuditView();
  }

  async function copyAuditRouterPrompt() {
    if (!auditState.result) return;
    const text = auditState.result.routers[auditState.target] || '';
    if (!text) return;
    try {
      if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      }
      if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
        window.showToast(_bi(`已复制 ${auditState.target} Meta-Router 提示词`, `Copied ${auditState.target} Meta-Router prompt`), 'success');
      }
    } catch (err) {
      if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
        window.showToast(_bi('复制失败，请手动全选复制', 'Copy failed, please select manually'), 'error');
      }
    }
  }

  if (typeof window !== 'undefined') {
    window.renderAuditView = renderAuditView;
    window.runProjectAudit = runProjectAudit;
    window.selectAuditTarget = selectAuditTarget;
    window.copyAuditRouterPrompt = copyAuditRouterPrompt;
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
      getGradeBadgeClasses,
      getIssueLevelClasses,
      escapeHtml
    };
  }
})();
