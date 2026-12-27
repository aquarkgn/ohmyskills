(function () {
  const STORAGE_KEY = 'ohmyskills_audit_last_dir';
  const ROUTER_ORDER = ['cursor', 'claude', 'antigravity', 'copilot', 'codex', 'windsurf', 'cline'];
  let auditState = {
    dir: '',
    target: 'cursor',
    loading: false,
    error: '',
    result: null,
    exportTargets: [],
    exportTarget: '',
    exportLoading: false,
    exportError: '',
    exportReport: null,
    exportDryRunPassed: false,
    fixLoading: false,
    fixError: '',
    fixReport: null,
    fixDryRunPassed: false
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
    const routerTargets = getOrderedRouterTargets(res.routers);
    const targetButtons = routerTargets.map((t) => {
      const active = auditState.target === t;
      const cls = active
        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/45 font-semibold'
        : 'text-slate-600 dark:text-slate-300 hover:opacity-100 opacity-80 border-transparent';
      return `<button type="button" data-audit-action="select-target" data-audit-target="${escapeHtml(t)}" data-oms-on-click="selectAuditTarget('${escapeHtml(t)}')" class="px-2.5 py-1 rounded-lg text-xs border transition ${cls}">${escapeHtml(t)}</button>`;
    }).join('');

    const selectedExport = auditState.exportTargets.find((t) => t.id === auditState.exportTarget) || null;
    const exportOptionsHtml = auditState.exportTargets.map((t) => {
      const mark = t.verified ? '✓' : '·';
      const selected = t.id === auditState.exportTarget ? ' selected' : '';
      return `<option value="${escapeHtml(t.id)}"${selected}>${mark} ${escapeHtml(t.id)} — ${escapeHtml(t.name)} (${escapeHtml(t.sync_mode)})</option>`;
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
      : '';

    const fixActions = auditState.fixReport && Array.isArray(auditState.fixReport.actions)
      ? auditState.fixReport.actions
      : [];
    const fixReportHtml = auditState.fixReport
      ? `<div class="rounded-xl border p-3 space-y-1.5 text-xs" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
          <div class="font-mono text-[11px] font-semibold">
            ${auditState.fixReport.dry_run
              ? _bi(`预览完成：共 ${fixActions.length} 项安全修复待执行`, `Preview ready: ${fixActions.length} safe fix(es) planned`)
              : _bi(`已应用：修改 ${Number(auditState.fixReport.modified_files || 0)} 个文件，跳过 ${Number(auditState.fixReport.skipped_files || 0)} 个`, `Applied: ${Number(auditState.fixReport.modified_files || 0)} file(s) modified, ${Number(auditState.fixReport.skipped_files || 0)} skipped`)}
          </div>
          ${fixActions.length === 0
            ? `<div class="text-[11px] opacity-75">${_bi('当前无需要自动修复的确定性元信息问题（安全告警与规则正文保持不变）。', 'No safe deterministic metadata fixes needed (security warnings and rule bodies stay untouched).')}</div>`
            : fixActions.map((act) => `
              <div class="border-t pt-1.5 space-y-0.5" style="border-color: var(--border-subtle);">
                <div class="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                  <span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">${escapeHtml(act.rule_code || 'FIX')}</span>
                  <span class="opacity-80 truncate" title="${escapeHtml(act.path || '')}">${escapeHtml(act.path || '')}</span>
                  <span class="opacity-65">${act.applied ? _bi('已写入', 'applied') : _bi('待写入', 'planned')}</span>
                </div>
                <div class="text-[11px] opacity-85">${escapeHtml(_lang() === 'en' ? (act.summary || act.summary_zh || '') : (act.summary_zh || act.summary || ''))}</div>
              </div>
            `).join('')}
        </div>`
      : '';

    const fixPanelHtml = `
      <section class="prism-glass-card rounded-2xl p-4 space-y-2.5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold">${_bi('安全自动修复 (Dry-Run 优先)', 'Safe Auto-Fix (Dry-Run First)')}</h3>
            <p class="text-[11px] opacity-70 mt-0.5">${_bi('仅修复 Tab 缩进、超大 alwaysApply 降级与空白/缺失 description；绝不修改规则正文或安全告警。', 'Only fixes leading tabs, bloated alwaysApply flags, and blank/missing descriptions; never alters rule bodies or security findings.')}</p>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <button id="auditFixPreviewBtn" type="button" data-oms-on-click="runAuditSafeFixes(true)" ${auditState.fixLoading ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl text-xs font-semibold border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 transition">${auditState.fixLoading ? _bi('处理中...', 'Working...') : _bi('预览修复 (Dry-Run)', 'Preview Fixes')}</button>
            <button id="auditFixApplyBtn" type="button" data-oms-on-click="runAuditSafeFixes(false)" ${auditState.fixLoading || !auditState.fixDryRunPassed || fixActions.length === 0 ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white transition">${_bi('确认应用修复', 'Apply Safe Fixes')}</button>
          </div>
        </div>
        ${auditState.fixError ? `<div class="rounded-xl px-3 py-2 text-xs border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300">${escapeHtml(auditState.fixError)}</div>` : ''}
        ${fixReportHtml}
      </section>
    `;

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
            <div class="flex flex-wrap items-center gap-1">${targetButtons}</div>
            <button type="button" data-oms-on-click="copyAuditRouterPrompt()" class="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition">${_bi('复制 Meta-Router', 'Copy Meta-Router')}</button>
          </div>
          <pre id="auditRouterPreview" class="rounded-xl p-3 text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-words max-h-[420px] overflow-y-auto border" style="background: var(--surface-subtle); border-color: var(--border-subtle);">${escapeHtml(targetPrompt || _bi('当前目标无编译结果', 'No compiled output for this target'))}</pre>
        </section>
      </div>
      ${fixPanelHtml}
      ${exportPanelHtml}
    `;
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
    auditState.exportReport = null;
    auditState.exportError = '';
    auditState.exportDryRunPassed = false;
    auditState.fixReport = null;
    auditState.fixError = '';
    auditState.fixDryRunPassed = false;
    saveDir(dir);
    renderAuditView();
    try {
      const raw = await EngineBridge.auditDirectory(dir);
      auditState.result = normalizeAuditResult(raw);
      if (!auditState.result.routers[auditState.target]) {
        const keys = Object.keys(auditState.result.routers);
        if (keys.length > 0) auditState.target = keys[0];
      }
      await ensureExportTargetsLoaded();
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
      if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
        window.showToast(
          dryRun
            ? _bi(`已预览 ${auditState.exportTarget} 导出路径`, `Previewed ${auditState.exportTarget} export path`)
            : _bi(`已写入 ${auditState.exportTarget} 项目规则`, `Exported ${auditState.exportTarget} project rules`),
          'success'
        );
      }
    } catch (err) {
      auditState.exportError = String((err && err.message) || err || _bi('导出失败', 'Export failed'));
      if (dryRun) auditState.exportDryRunPassed = false;
    } finally {
      auditState.exportLoading = false;
      renderAuditView();
    }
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
    auditState.fixLoading = true;
    auditState.fixError = '';
    renderAuditView();
    try {
      const report = await EngineBridge.fixDirectoryRules(auditState.dir, Boolean(dryRun));
      auditState.fixReport = report || { dry_run: Boolean(dryRun), actions: [], modified_files: 0, skipped_files: 0 };
      const actionCount = Array.isArray(auditState.fixReport.actions) ? auditState.fixReport.actions.length : 0;
      if (dryRun) {
        auditState.fixDryRunPassed = true;
      } else {
        auditState.fixDryRunPassed = false;
        if (typeof EngineBridge.auditDirectory === 'function') {
          const refreshed = await EngineBridge.auditDirectory(auditState.dir);
          auditState.result = normalizeAuditResult(refreshed);
        }
      }
      if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
        window.showToast(
          dryRun
            ? _bi(`预览完成：${actionCount} 项安全修复`, `Previewed ${actionCount} safe fix(es)`)
            : _bi(`已修复 ${Number(auditState.fixReport.modified_files || 0)} 个规则文件`, `Fixed ${Number(auditState.fixReport.modified_files || 0)} rule file(s)`),
          'success'
        );
      }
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
    window.selectAuditExportTarget = selectAuditExportTarget;
    window.runAuditProjectExport = runAuditProjectExport;
    window.runAuditSafeFixes = runAuditSafeFixes;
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
      getOrderedRouterTargets,
      normalizeExportTargets,
      getGradeBadgeClasses,
      getIssueLevelClasses,
      escapeHtml
    };
  }
})();
