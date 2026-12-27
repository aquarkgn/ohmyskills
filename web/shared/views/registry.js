// Zero-backend Private Skills Registry view (CSP-strict: delegated events only, zero eval).
(function (global) {
  'use strict';

  function t(key, fallback) {
    try {
      if (global.I18n && typeof global.I18n.t === 'function') {
        const v = global.I18n.t(key);
        if (v && v !== key) return v;
      }
    } catch (_) {}
    return fallback;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const state = {
    loading: false,
    sources: [],
    drift: [],
    conflicts: [],
    lastMessage: '',
    lastError: '',
    lastReport: null,
    lastDiff: null
  };

  function ensureStatusBox() {
    const container = document.getElementById('privateRegistrySection');
    if (!container) return null;
    return container;
  }

  function renderReportHtml(report) {
    if (!report) return '';
    const mode = report.dry_run ? 'dry-run' : 'applied';
    const sha = report.commit_sha ? escapeHtml(String(report.commit_sha).slice(0, 10)) : '-';
    const rows = Array.isArray(report.actions) ? report.actions.map((a) => {
      const cls = a.status === 'blocked_unsafe'
        ? 'text-rose-600 dark:text-rose-400'
        : a.status === 'conflict_skipped'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-emerald-600 dark:text-emerald-400';
      return `<div class="text-[11px] font-mono flex items-start justify-between gap-2 py-0.5"><span class="font-semibold ${cls}">[${escapeHtml(a.status)}] ${escapeHtml(a.skill_name)}</span><span class="opacity-80 text-right">${escapeHtml(a.detail)}</span></div>`;
    }).join('') : '';
    return `
      <div class="p-2.5 rounded-lg border text-[11px] space-y-1" style="background: var(--surface-input); border-color: var(--border-subtle);">
        <div class="font-mono font-semibold" style="color: var(--ink-primary);">
          ${escapeHtml(report.source_name)} (${mode}) · sha=${sha} · +${Number(report.added || 0)} / ~${Number(report.updated || 0)} / =${Number(report.unchanged || 0)} / !${Number(report.blocked || 0)} / c${Number(report.conflicts || 0)}
        </div>
        ${rows}
      </div>`;
  }

  function renderConflictsHtml(conflicts) {
    if (!Array.isArray(conflicts) || conflicts.length === 0) return '';
    const rows = conflicts.map((c) => `
      <div class="text-[11px] font-mono flex flex-wrap items-center justify-between gap-2">
        <span class="font-bold text-amber-700 dark:text-amber-300">${escapeHtml(c.skill_name || '')}</span>
        <span class="opacity-80">${escapeHtml((Array.isArray(c.sources) ? c.sources : []).join(', '))}</span>
      </div>`).join('');
    return `
      <div class="p-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 space-y-1">
        <div class="text-[11px] font-semibold text-amber-700 dark:text-amber-300">${escapeHtml(t('app.registry.conflicts_title', 'Multi-source Skill Conflicts'))} (${conflicts.length})</div>
        ${rows}
      </div>`;
  }

  function renderDiffHtml(diffList) {
    if (!Array.isArray(diffList) || diffList.length === 0) return '';
    const blocks = diffList.map((r) => {
      const lockedSha = r.locked_commit_sha ? escapeHtml(String(r.locked_commit_sha).slice(0, 10)) : '-';
      const cachedSha = r.cached_commit_sha ? escapeHtml(String(r.cached_commit_sha).slice(0, 10)) : '-';
      const changes = Array.isArray(r.changes) ? r.changes.filter((c) => c.action !== 'unchanged') : [];
      const rows = changes.length === 0
        ? `<div class="text-[11px] opacity-75">${escapeHtml(r.note || t('app.registry.diff_clean', 'No pending differences against skills.lock.json.'))}</div>`
        : changes.map((c) => {
          const cls = c.action === 'removed'
            ? 'text-rose-600 dark:text-rose-400'
            : c.action === 'update'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-emerald-600 dark:text-emerald-400';
          return `<div class="text-[11px] font-mono"><span class="font-semibold ${cls}">[${escapeHtml(c.action)}]</span> ${escapeHtml(c.skill_name)}</div>`;
        }).join('');
      return `
        <div class="space-y-1 border-t first:border-t-0 pt-1.5 first:pt-0" style="border-color: var(--border-subtle);">
          <div class="text-[11px] font-mono font-semibold" style="color: var(--ink-primary);">
            ${escapeHtml(r.source_name)} (${escapeHtml(r.source_kind)}) · [${escapeHtml(r.status)}] · locked=${lockedSha} cached=${cachedSha}
          </div>
          ${rows}
        </div>`;
    }).join('');
    return `
      <div class="p-2.5 rounded-lg border text-[11px] space-y-2" style="background: var(--surface-input); border-color: var(--border-subtle);">
        <div class="font-semibold" style="color: var(--ink-primary);">${escapeHtml(t('app.registry.diff_title', 'Source Diff'))}</div>
        ${blocks}
      </div>`;
  }

  function render() {
    const root = ensureStatusBox();
    if (!root) return;
    const isNative = global.EngineBridge && typeof global.EngineBridge.isNative === 'function' && global.EngineBridge.isNative();

    const notice = state.lastError
      ? `<div class="p-2 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-[11px] font-mono">${escapeHtml(state.lastError)}</div>`
      : (state.lastMessage
        ? `<div class="p-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono">${escapeHtml(state.lastMessage)}</div>`
        : '');

    const listHtml = !isNative
      ? `<div class="p-3 rounded-lg border text-[11px] font-mono" style="background: var(--surface-input); border-color: var(--border-subtle); color: var(--ink-secondary);">${escapeHtml(t('app.registry.desktop_only', 'Private registry management runs locally in the desktop app or via `ohmyskills source <add|list|sync|status>`.'))}</div>`
      : (state.loading
        ? `<div class="p-3 text-[11px] font-mono opacity-75">${escapeHtml(t('app.registry.loading', 'Loading sources...'))}</div>`
        : (state.sources.length === 0
          ? `<div class="p-3 rounded-lg border text-[11px]" style="background: var(--surface-input); border-color: var(--border-subtle); color: var(--ink-secondary);">${escapeHtml(t('app.registry.empty', 'No private sources configured yet. Add a local folder or Git repo below.'))}</div>`
          : state.sources.map((st) => {
            const src = st.source || {};
            const name = String(src.name || '');
            const sha = st.commit_sha ? String(st.commit_sha).slice(0, 10) : '-';
            const authBadge = src.auth_env
              ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded border ${st.auth_env_present ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400' : 'border-amber-500/40 text-amber-600 dark:text-amber-400'}">env:${escapeHtml(src.auth_env)}${st.auth_env_present ? ' ok' : ' missing'}</span>`
              : '';
            const driftBadge = st.drifted_skills > 0
              ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">drift:${Number(st.drifted_skills)}</span>`
              : '';
            return `
              <div class="prism-surface-card p-3 rounded-xl space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="min-w-0 space-y-0.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="font-mono font-bold text-xs" style="color: var(--ink-primary);">${escapeHtml(name)}</span>
                      <span class="text-[10px] font-mono px-1.5 py-0.5 rounded" style="background: var(--surface-subtle); color: var(--ink-secondary);">${escapeHtml(src.kind || '')}</span>
                      ${authBadge}
                      ${driftBadge}
                    </div>
                    <div class="text-[11px] font-mono truncate opacity-75" title="${escapeHtml(src.location || '')}">${escapeHtml(src.location || '')}</div>
                    <div class="text-[10px] font-mono opacity-65">synced=${Number(st.synced_skills || 0)} · sha=${escapeHtml(sha)}${src.git_ref ? ' · ref=' + escapeHtml(src.git_ref) : ''}${src.subdir ? ' · subdir=' + escapeHtml(src.subdir) : ''}</div>
                  </div>
                  <div class="flex items-center gap-1.5 flex-shrink-0">
                    <button type="button" data-oms-source-name="${escapeHtml(name)}" data-oms-on-click="registryDiffSource(this)" class="px-2.5 py-1 rounded-lg border text-[11px] font-mono transition" style="border-color: var(--border-subtle); background: var(--surface-subtle); color: var(--ink-primary);">${escapeHtml(t('app.registry.diff', 'Diff'))}</button>
                    <button type="button" data-oms-source-name="${escapeHtml(name)}" data-oms-on-click="registrySyncSource(this, true)" class="px-2.5 py-1 rounded-lg border text-[11px] font-mono transition" style="border-color: var(--border-subtle); background: var(--surface-subtle); color: var(--ink-primary);">${escapeHtml(t('app.registry.dry_run', 'Dry-run'))}</button>
                    <button type="button" data-oms-source-name="${escapeHtml(name)}" data-oms-on-click="registrySyncSource(this, false)" class="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-mono font-semibold transition">${escapeHtml(t('app.registry.sync', 'Sync'))}</button>
                    <button type="button" data-oms-source-name="${escapeHtml(name)}" data-oms-on-click="registryRemoveSource(this)" class="px-2 py-1 rounded-lg border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-[11px] font-mono transition">${escapeHtml(t('app.registry.remove', 'Remove'))}</button>
                  </div>
                </div>
              </div>`;
          }).join('')));

    const formHtml = isNative ? `
      <div class="p-3 rounded-xl border space-y-2" style="background: var(--surface-input); border-color: var(--border-subtle);">
        <div class="text-[11px] font-semibold" style="color: var(--ink-primary);">${escapeHtml(t('app.registry.add_title', 'Add Private Source'))}</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input id="regSourceName" type="text" placeholder="team-skills" class="px-2.5 py-1.5 rounded-lg border text-xs font-mono" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);" />
          <select id="regSourceKind" class="px-2.5 py-1.5 rounded-lg border text-xs font-mono" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);">
            <option value="git_repo">git_repo</option>
            <option value="local_dir">local_dir</option>
          </select>
        </div>
        <input id="regSourceLocation" type="text" placeholder="https://gitlab.example.com/team/skills.git or /path/to/dir" class="w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);" />
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input id="regSourceRef" type="text" placeholder="ref (optional)" class="px-2.5 py-1.5 rounded-lg border text-xs font-mono" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);" />
          <input id="regSourceSubdir" type="text" placeholder="subdir (optional)" class="px-2.5 py-1.5 rounded-lg border text-xs font-mono" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);" />
          <input id="regSourceAuthEnv" type="text" placeholder="auth_env (e.g. GITLAB_TOKEN)" class="px-2.5 py-1.5 rounded-lg border text-xs font-mono" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);" />
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10px] opacity-70" style="color: var(--ink-secondary);">${escapeHtml(t('app.registry.env_hint', 'Credentials must use env var names only. Plaintext tokens are rejected.'))}</span>
          <button type="button" data-oms-on-click="registryAddSource()" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition flex-shrink-0">${escapeHtml(t('app.registry.add_btn', 'Add Source'))}</button>
        </div>
      </div>` : '';

    root.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div>
          <h4 class="text-sm font-bold" style="color: var(--ink-primary);">${escapeHtml(t('app.registry.title', 'Private Skills Registry'))}</h4>
          <p class="text-[11px]" style="color: var(--ink-secondary);">${escapeHtml(t('app.registry.desc', 'Zero-backend local/Git sources with fail-closed security check and skills.lock.json pinning.'))}</p>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          ${isNative ? `<button type="button" data-oms-on-click="registryDiffSource('')" class="px-2.5 py-1 rounded-lg border text-[11px] font-mono transition" style="border-color: var(--border-subtle); background: var(--surface-subtle); color: var(--ink-primary);">${escapeHtml(t('app.registry.diff', 'Diff'))}</button>` : ''}
          <button type="button" data-oms-on-click="registryRefreshSources()" class="px-2.5 py-1 rounded-lg border text-[11px] font-mono transition" style="border-color: var(--border-subtle); background: var(--surface-subtle); color: var(--ink-primary);">${escapeHtml(t('app.registry.refresh', 'Refresh'))}</button>
        </div>
      </div>
      ${notice}
      ${renderConflictsHtml(state.conflicts)}
      <div class="space-y-2">${listHtml}</div>
      ${renderDiffHtml(state.lastDiff)}
      ${renderReportHtml(state.lastReport)}
      ${formHtml}
    `;
  }

  async function load() {
    if (!global.EngineBridge || !global.EngineBridge.isNative()) {
      render();
      return;
    }
    state.loading = true;
    state.lastError = '';
    render();
    try {
      const payload = await global.EngineBridge.listSkillSources();
      state.sources = Array.isArray(payload && payload.sources) ? payload.sources : [];
      state.drift = Array.isArray(payload && payload.drift) ? payload.drift : [];
      state.conflicts = Array.isArray(payload && payload.conflicts) ? payload.conflicts : [];
    } catch (err) {
      state.lastError = String(err && err.message ? err.message : err);
    } finally {
      state.loading = false;
      render();
    }
  }

  async function addFromForm() {
    const nameEl = document.getElementById('regSourceName');
    const kindEl = document.getElementById('regSourceKind');
    const locEl = document.getElementById('regSourceLocation');
    const refEl = document.getElementById('regSourceRef');
    const subEl = document.getElementById('regSourceSubdir');
    const authEl = document.getElementById('regSourceAuthEnv');
    const source = {
      name: nameEl ? nameEl.value.trim() : '',
      kind: kindEl ? kindEl.value : 'git_repo',
      location: locEl ? locEl.value.trim() : '',
      git_ref: refEl && refEl.value.trim() ? refEl.value.trim() : null,
      subdir: subEl && subEl.value.trim() ? subEl.value.trim() : null,
      enabled: true,
      auth_env: authEl && authEl.value.trim() ? authEl.value.trim() : null
    };
    state.lastError = '';
    state.lastMessage = '';
    try {
      await global.EngineBridge.addSkillSource(source);
      state.lastMessage = `Added source '${source.name}'`;
      await load();
    } catch (err) {
      state.lastError = String(err && err.message ? err.message : err);
      render();
    }
  }

  async function diffByName(name) {
    if (!global.EngineBridge || typeof global.EngineBridge.diffSkillSources !== 'function') {
      return;
    }
    state.lastError = '';
    state.lastMessage = '';
    state.lastDiff = null;
    render();
    try {
      const reports = await global.EngineBridge.diffSkillSources(name || null);
      state.lastDiff = Array.isArray(reports) ? reports : [];
      render();
    } catch (err) {
      state.lastError = String(err && err.message ? err.message : err);
      render();
    }
  }

  async function syncByName(name, dryRun) {
    state.lastError = '';
    state.lastMessage = '';
    state.lastReport = null;
    render();
    try {
      const report = await global.EngineBridge.syncSkillSource(name, Boolean(dryRun), false, false);
      state.lastReport = report;
      if (report && report.blocked > 0) {
        state.lastError = `Blocked ${report.blocked} unsafe skill(s) in '${name}'. Review findings below.`;
      } else {
        state.lastMessage = `${dryRun ? 'Dry-run' : 'Synced'} '${name}' successfully.`;
      }
      await load();
    } catch (err) {
      state.lastError = String(err && err.message ? err.message : err);
      render();
    }
  }

  async function removeByName(name) {
    state.lastError = '';
    state.lastMessage = '';
    try {
      await global.EngineBridge.removeSkillSource(name);
      state.lastMessage = `Removed source '${name}'`;
      state.lastReport = null;
      state.lastDiff = null;
      await load();
    } catch (err) {
      state.lastError = String(err && err.message ? err.message : err);
      render();
    }
  }

  global.RegistryView = { load, render, addFromForm, diffByName, syncByName, removeByName };
  function resolveSourceName(target) {
    if (typeof target === 'string') return target;
    if (target && target.dataset && typeof target.dataset.omsSourceName === 'string') {
      return target.dataset.omsSourceName;
    }
    return '';
  }
  global.registryRefreshSources = function () { return load(); };
  global.registryAddSource = function () { return addFromForm(); };
  global.registryDiffSource = function (target) { return diffByName(resolveSourceName(target)); };
  global.registrySyncSource = function (target, dryRun) { return syncByName(resolveSourceName(target), dryRun); };
  global.registryRemoveSource = function (target) { return removeByName(resolveSourceName(target)); };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { RegistryView: global.RegistryView };
  }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
