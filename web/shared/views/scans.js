// ============================================================================
// Scan History, Directory Rules & Auto-Scan Management
// ============================================================================
let _activeScanDetailRecord = null;
let _scanRulesDraft = null;
let _scanRulesOverrideEditingIdx = -1;
let _scanRulesPanelCollapsed = false;
let _scanRulesSearchQuery = '';
let _scanRulesFilterType = 'all';

function cloneScanRulesConfig(cfg) {
  const def = (cfg && cfg.default_rule) || {};
  return {
    default_rule: {
      max_depth: Number.isFinite(Number(def.max_depth)) ? Number(def.max_depth) : 2,
      file_patterns: Array.isArray(def.file_patterns) && def.file_patterns.length ? [...def.file_patterns] : ['SKILL.md', '*.md'],
      exclude_dirs: Array.isArray(def.exclude_dirs) ? [...def.exclude_dirs] : ['.git', 'node_modules', 'target', 'dist', '.planning']
    },
    directories: Array.isArray(cfg && cfg.directories)
      ? cfg.directories.map(d => ({
          id: d.id || '',
          path: d.path || '',
          label: d.label || d.path || '',
          kind: d.kind || 'custom',
          enabled: d.enabled !== false,
          include_in_auto_scan: d.include_in_auto_scan !== false,
          rule_override: d.rule_override ? {
            max_depth: Number.isFinite(Number(d.rule_override.max_depth)) ? Number(d.rule_override.max_depth) : 2,
            file_patterns: Array.isArray(d.rule_override.file_patterns) ? [...d.rule_override.file_patterns] : ['SKILL.md', '*.md'],
            exclude_dirs: Array.isArray(d.rule_override.exclude_dirs) ? [...d.rule_override.exclude_dirs] : []
          } : null,
          editor_id: d.editor_id || null
        }))
      : []
  };
}

function parseCsvList(raw) {
  return String(raw || '')
    .split(/[,，\n]/)
    .map(s => s.trim())
    .filter(Boolean);
}

let _scanSubTab = 'history';

function switchScanSubTab(tab, skipNav = false) {
  _scanSubTab = tab === 'rules' ? 'rules' : 'history';
  const histPanel = document.getElementById('scanSubPanelHistory');
  const rulesPanel = document.getElementById('scanSubPanelRules');
  const histBtn = document.getElementById('scanSubTabHistoryBtn');
  const rulesBtn = document.getElementById('scanSubTabRulesBtn');
  if (histPanel) histPanel.classList.toggle('hidden', _scanSubTab !== 'history');
  if (rulesPanel) rulesPanel.classList.toggle('hidden', _scanSubTab !== 'rules');
  if (histBtn && rulesBtn) {
    const activeCls = 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-brand-600 text-white shadow-sm transition flex items-center space-x-1.5';
    const inactiveCls = 'px-3.5 py-1.5 rounded-lg text-xs font-medium opacity-75 hover:opacity-100 transition flex items-center space-x-1.5';
    histBtn.className = _scanSubTab === 'history' ? activeCls : inactiveCls;
    rulesBtn.className = _scanSubTab === 'rules' ? activeCls : inactiveCls;
    histBtn.style.color = _scanSubTab === 'history' ? '' : 'var(--ink-primary)';
    rulesBtn.style.color = _scanSubTab === 'rules' ? '' : 'var(--ink-primary)';
    histBtn.setAttribute('aria-selected', _scanSubTab === 'history' ? 'true' : 'false');
    rulesBtn.setAttribute('aria-selected', _scanSubTab === 'rules' ? 'true' : 'false');
  }
  const activePanel = _scanSubTab === 'rules' ? rulesPanel : histPanel;
  if (activePanel && typeof refreshIcons === 'function') {
    refreshIcons(activePanel);
  }
  if (!skipNav && typeof window !== 'undefined' && window.AppNav && typeof window.AppNav.record === 'function') {
    window.AppNav.record({ tab: 'scans', subTab: _scanSubTab, sessionId: '' });
  }
}

function toggleAllScanRulesEnabled(enableAll) {
  if (!_scanRulesDraft || !Array.isArray(_scanRulesDraft.directories)) return;
  _scanRulesDraft.directories.forEach((d) => {
    d.enabled = Boolean(enableAll);
  });
  renderScanRulesDirList();
  updateScanRulesSummaryBadge();
}

function toggleScanRulesPanel() {
  _scanRulesPanelCollapsed = false;
}

function updateScanRulesSummaryBadge() {
  const badge = document.getElementById('scanRulesSummaryBadge');
  if (!badge || !_scanRulesDraft) return;
  const dirs = _scanRulesDraft.directories || [];
  const enabledCount = dirs.filter(d => d.enabled !== false).length;
  const autoCount = dirs.filter(d => d.enabled !== false && d.include_in_auto_scan !== false).length;
  const depth = _scanRulesDraft.default_rule ? _scanRulesDraft.default_rule.max_depth : 2;
  badge.textContent = _bi(
    `已启用 ${enabledCount}/${dirs.length} 个目录 · 自动扫描 ${autoCount} 个 · 默认深度≤${depth}`,
    `${enabledCount}/${dirs.length} folders enabled · ${autoCount} auto-scan · default depth ≤${depth}`
  );
}

function syncDefaultRuleInputsFromDraft() {
  if (!_scanRulesDraft) return;
  const def = _scanRulesDraft.default_rule || {};
  const depthEl = document.getElementById('scanDefaultMaxDepth');
  const patEl = document.getElementById('scanDefaultPatterns');
  const excEl = document.getElementById('scanDefaultExcludes');
  if (depthEl) depthEl.value = String(def.max_depth ?? 2);
  if (patEl) patEl.value = (def.file_patterns || ['SKILL.md', '*.md']).join(', ');
  if (excEl) excEl.value = (def.exclude_dirs || []).join(', ');
  updateScanRulesSummaryBadge();
}

function updateDefaultScanRuleDraft() {
  if (!_scanRulesDraft) return;
  const depthEl = document.getElementById('scanDefaultMaxDepth');
  const patEl = document.getElementById('scanDefaultPatterns');
  const excEl = document.getElementById('scanDefaultExcludes');
  const pats = parseCsvList(patEl ? patEl.value : '');
  const excs = parseCsvList(excEl ? excEl.value : '');
  _scanRulesDraft.default_rule = {
    max_depth: Math.max(0, Math.min(6, Number(depthEl ? depthEl.value : 2))),
    file_patterns: pats.length ? pats : ['SKILL.md', '*.md'],
    exclude_dirs: excs
  };
  updateScanRulesSummaryBadge();
  renderScanRulesDirList();
}

function getScanRuleDirIconHtml(item) {
  if (item.kind === 'assistant_dir') {
    const editorId = item.editor_id || (item.id && item.id.startsWith('assistant_') ? item.id.slice('assistant_'.length) : '');
    if (editorId && typeof getEditorLogoSvg === 'function') {
      return getEditorLogoSvg(editorId, 'w-6 h-6');
    }
    return '<i data-lucide="bot" class="w-4 h-4 text-purple-500"></i>';
  }
  if (item.kind === 'default_catalog') {
    return '<i data-lucide="archive" class="w-4 h-4 text-sky-500"></i>';
  }
  return '<i data-lucide="folder-plus" class="w-4 h-4 text-emerald-500"></i>';
}

function renderScanRuleDirCard(item, idx, def, esc) {
  const isEditing = _scanRulesOverrideEditingIdx === idx;
  const kindMeta = item.kind === 'default_catalog'
    ? { label: _bi('默认冷库', 'Default Vault'), cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/25' }
    : (item.kind === 'assistant_dir'
      ? { label: _bi('AI 助手', 'AI Assistant'), cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/25' }
      : { label: _bi('自定义目录', 'Custom Folder'), cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/25' });
  const eff = item.rule_override || def;
  const currentDepthVal = item.rule_override ? String(eff.max_depth ?? (def.max_depth ?? 2)) : 'default';
  const effSummary = _bi(
    `深度≤${eff.max_depth ?? 2} · 匹配 ${(eff.file_patterns || []).join(', ')} · 排除 ${(eff.exclude_dirs || []).length} 项`,
    `Depth ≤${eff.max_depth ?? 2} · Match ${(eff.file_patterns || []).join(', ')} · Exclude ${(eff.exclude_dirs || []).length}`
  );
  const overrideTag = item.rule_override
    ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">${_bi('独立规则', 'Override')}</span>`
    : `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono opacity-60">${_bi('跟随全局', 'Global Default')}</span>`;
  const iconHtml = getScanRuleDirIconHtml(item);
  const rawLabel = item.label || item.path || '';
  const displayLabel = item.kind === 'default_catalog'
    ? _bi('默认技能冷库', 'Default Skill Vault')
    : (item.kind === 'assistant_dir' && rawLabel.endsWith(' 技能目录')
      ? _bi(rawLabel, `${rawLabel.slice(0, -' 技能目录'.length)} Skills Folder`)
      : rawLabel);

  return `
    <div class="rounded-xl border p-3 space-y-2.5 transition ${item.enabled === false ? 'opacity-70' : ''}" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
      <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
        <div class="flex items-start space-x-2.5 min-w-0">
          <span class="w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0 mt-0.5" style="background: var(--surface-card); border-color: var(--border-subtle);">${iconHtml}</span>
          <div class="min-w-0 space-y-1">
            <div class="flex items-center flex-wrap gap-1.5">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border ${kindMeta.cls}">${kindMeta.label}</span>
              <span class="text-xs font-semibold truncate" style="color: var(--ink-primary);">${esc(displayLabel)}</span>
              ${overrideTag}
            </div>
            <div class="text-[11px] font-mono truncate opacity-75" title="${esc(item.path)}">${esc(item.path)}</div>
            <div class="text-[10px] font-mono opacity-60">${esc(effSummary)}</div>
          </div>
        </div>

        <div class="flex items-center flex-wrap gap-2 flex-shrink-0 text-xs">
          <label class="inline-flex items-center space-x-1.5 px-2 py-1 rounded-lg border" style="border-color: var(--border-subtle);" title="${_bi('设置该目录的递归扫描深度', 'Set recursive scan depth for this folder')}">
            <span class="text-[11px] opacity-70">${_bi('深度', 'Depth')}</span>
            <select data-oms-on-change="updateScanRuleDirDepthOption(${idx}, this.value)" class="text-[11px] font-mono bg-transparent focus:outline-none cursor-pointer" style="color: var(--ink-primary);">
              <option value="default" ${currentDepthVal === 'default' ? 'selected' : ''}>${_bi(`跟随全局 (${def.max_depth ?? 2}层)`, `Global (${def.max_depth ?? 2})`)}</option>
              ${[0, 1, 2, 3, 4].map(d => `<option value="${d}" ${currentDepthVal === String(d) ? 'selected' : ''}>${d === 0 ? _bi('0 (仅当前)', '0 (Root only)') : _bi(`${d} 层`, `${d} levels`)}</option>`).join('')}
            </select>
          </label>
          <label class="inline-flex items-center space-x-1.5 cursor-pointer select-none px-2 py-1 rounded-lg border" style="border-color: var(--border-subtle);">
            <input type="checkbox" ${item.enabled !== false ? 'checked' : ''} data-oms-on-change="toggleScanRuleDirEnabled(${idx}, this.checked)" class="w-3.5 h-3.5 accent-emerald-500 cursor-pointer" />
            <span class="text-[11px] font-medium">${_bi('启用扫描', 'Enabled')}</span>
          </label>
          <label class="inline-flex items-center space-x-1.5 cursor-pointer select-none px-2 py-1 rounded-lg border ${item.enabled === false ? 'opacity-50' : ''}" style="border-color: var(--border-subtle);" title="${_bi('开启后在启动自动扫描与定时自动扫描期间包含此目录', 'Include this folder during startup and scheduled auto-scans')}">
            <input type="checkbox" ${item.include_in_auto_scan !== false ? 'checked' : ''} ${item.enabled === false ? 'disabled' : ''} data-oms-on-change="toggleScanRuleDirAuto(${idx}, this.checked)" class="w-3.5 h-3.5 accent-sky-500 cursor-pointer" />
            <span class="text-[11px] font-medium">${_bi('自动扫描', 'Auto-Scan')}</span>
          </label>
          <button type="button" data-oms-on-click="toggleScanRuleOverrideEditor(${idx})" class="px-2.5 py-1 rounded-lg border text-[11px] font-medium transition hover:border-sky-500/45 ${isEditing ? 'border-sky-500 text-sky-600 dark:text-sky-300 bg-sky-500/10' : ''}" style="border-color: var(--border-subtle);">
            ${isEditing ? _bi('收起规则', 'Hide Rules') : _bi('高级规则', 'Advanced')}
          </button>
          <button type="button" data-oms-on-click="auditScanRuleDir(${idx})" class="px-2.5 py-1 rounded-lg border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 text-[11px] font-medium transition" title="${_bi('跳转到规则体检并扫描该目录', 'Open in Rule Audit and scan this folder')}">
            ${_bi('去体检', 'Audit')}
          </button>
          ${item.kind === 'custom' ? `
            <button type="button" data-oms-on-click="removeScanRuleDir(${idx})" title="${_bi('移除自定义目录', 'Remove custom folder')}" class="p-1.5 rounded-lg text-rose-500/80 hover:text-rose-500 hover:bg-rose-500/10 transition">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          ` : ''}
        </div>
      </div>

      ${isEditing ? `
        <div class="pt-2.5 border-t grid grid-cols-1 md:grid-cols-3 gap-2.5 items-end" style="border-color: var(--border-subtle);">
          <label class="space-y-1">
            <span class="text-[10px] font-semibold block opacity-75">${_bi('单目录递归深度', 'Folder Recursion Depth')}</span>
            <select data-oms-on-change="updateScanRuleDirOverride(${idx}, 'max_depth', this.value)" class="w-full text-xs font-mono rounded-lg px-2 py-1.5 border bg-transparent" style="border-color: var(--border-subtle); color: var(--ink-primary);">
              ${[0, 1, 2, 3, 4].map(d => `<option value="${d}" ${(eff.max_depth ?? 2) === d ? 'selected' : ''}>${d === 0 ? _bi('0（仅当前目录）', '0 (Current folder only)') : _bi(`${d} 层子目录`, `${d} levels`)}</option>`).join('')}
            </select>
          </label>
          <label class="space-y-1">
            <span class="text-[10px] font-semibold block opacity-75">${_bi('匹配模式（逗号分隔）', 'File Patterns (comma-separated)')}</span>
            <input type="text" value="${esc((eff.file_patterns || []).join(', '))}" data-oms-on-change="updateScanRuleDirOverride(${idx}, 'file_patterns', this.value)" class="w-full text-xs font-mono rounded-lg px-2 py-1.5 border bg-transparent" style="border-color: var(--border-subtle); color: var(--ink-primary);" />
          </label>
          <div class="flex items-end gap-2">
            <label class="space-y-1 flex-1 min-w-0">
              <span class="text-[10px] font-semibold block opacity-75">${_bi('排除目录（逗号分隔）', 'Exclude Folders (comma-separated)')}</span>
              <input type="text" value="${esc((eff.exclude_dirs || []).join(', '))}" data-oms-on-change="updateScanRuleDirOverride(${idx}, 'exclude_dirs', this.value)" class="w-full text-xs font-mono rounded-lg px-2 py-1.5 border bg-transparent" style="border-color: var(--border-subtle); color: var(--ink-primary);" />
            </label>
            ${item.rule_override ? `
              <button type="button" data-oms-on-click="resetScanRuleDirOverride(${idx})" class="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium text-amber-600 dark:text-amber-300 border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 flex-shrink-0">${_bi('恢复默认', 'Reset')}</button>
            ` : ''}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function setScanRulesSearchQuery(val) {
  _scanRulesSearchQuery = String(val || '');
  const inp = document.getElementById('scanRulesSearchInput');
  if (inp && inp.value !== _scanRulesSearchQuery) {
    inp.value = _scanRulesSearchQuery;
  }
  const clearBtn = document.getElementById('scanRulesSearchClearBtn');
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !_scanRulesSearchQuery.trim());
  }
  renderScanRulesDirList();
}

function setScanRulesFilterType(type) {
  _scanRulesFilterType = type || 'all';
  renderScanRulesDirList();
}

function resetScanRulesSearchAndFilter() {
  _scanRulesSearchQuery = '';
  _scanRulesFilterType = 'all';
  const inp = document.getElementById('scanRulesSearchInput');
  if (inp) inp.value = '';
  const clearBtn = document.getElementById('scanRulesSearchClearBtn');
  if (clearBtn) clearBtn.classList.add('hidden');
  renderScanRulesDirList();
}

function renderScanRulesFilterPills() {
  const pillsEl = document.getElementById('scanRulesFilterPills');
  if (!pillsEl || !_scanRulesDraft) return;
  const dirs = _scanRulesDraft.directories || [];
  const counts = {
    all: dirs.length,
    custom: dirs.filter(d => d.kind === 'custom').length,
    assistant: dirs.filter(d => d.kind !== 'custom').length,
    enabled: dirs.filter(d => d.enabled !== false).length,
    disabled: dirs.filter(d => d.enabled === false).length
  };
  const items = [
    { key: 'all', label: _bi('全部', 'All'), count: counts.all },
    { key: 'custom', label: _bi('自定义', 'Custom'), count: counts.custom },
    { key: 'assistant', label: _bi('默认/助手', 'Default/Assistants'), count: counts.assistant },
    { key: 'enabled', label: _bi('已启用', 'Enabled'), count: counts.enabled },
    { key: 'disabled', label: _bi('已停用', 'Disabled'), count: counts.disabled }
  ];
  pillsEl.innerHTML = items.map(it => {
    const active = _scanRulesFilterType === it.key;
    const cls = active
      ? 'bg-sky-600 text-white border-sky-600 shadow-sm font-semibold'
      : 'hover:border-sky-500/45 font-medium opacity-80 hover:opacity-100';
    const style = active ? '' : 'background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);';
    return `<button type="button" data-oms-on-click="setScanRulesFilterType('${it.key}')" class="px-2.5 py-1 rounded-lg border transition flex items-center space-x-1 ${cls}" style="${style}"><span>${it.label}</span><span class="font-mono text-[10px] opacity-80">${it.count}</span></button>`;
  }).join('');
}

function renderScanRulesDirList() {
  const listEl = document.getElementById('scanRulesDirList');
  if (!listEl || !_scanRulesDraft) return;
  const esc = AnalyticsEngine.escapeHtml;
  const dirs = _scanRulesDraft.directories || [];
  const def = _scanRulesDraft.default_rule || {};

  renderScanRulesFilterPills();

  if (!dirs.length) {
    listEl.innerHTML = `<div class="p-4 text-center text-xs opacity-70 rounded-xl border border-dashed space-y-2" style="border-color: var(--border-subtle);"><div>暂无扫描目录</div><button type="button" data-oms-on-click="openScanRuleAddModal()" class="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition"><i data-lucide="folder-plus" class="w-3.5 h-3.5"></i><span>添加自定义目录</span></button></div>`;
    if (typeof refreshIcons === 'function') refreshIcons(listEl);
    return;
  }

  const query = _scanRulesSearchQuery.trim().toLowerCase();
  const matchesFilter = (item) => {
    if (_scanRulesFilterType === 'custom' && item.kind !== 'custom') return false;
    if (_scanRulesFilterType === 'assistant' && item.kind === 'custom') return false;
    if (_scanRulesFilterType === 'enabled' && item.enabled === false) return false;
    if (_scanRulesFilterType === 'disabled' && item.enabled !== false) return false;
    if (query) {
      const hay = `${item.label || ''} ${item.path || ''} ${item.editor_id || ''} ${item.kind || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  };

  const customEntries = [];
  const builtinEntries = [];
  dirs.forEach((item, idx) => {
    if (!matchesFilter(item)) return;
    if (item.kind === 'custom') {
      customEntries.push({ item, idx });
    } else {
      builtinEntries.push({ item, idx });
    }
  });
  builtinEntries.sort((a, b) => {
    if (a.item.kind === b.item.kind) return a.idx - b.idx;
    return a.item.kind === 'default_catalog' ? -1 : 1;
  });

  if ((query || _scanRulesFilterType !== 'all') && !customEntries.length && !builtinEntries.length) {
    listEl.innerHTML = `
      <div class="p-6 text-center rounded-xl border border-dashed space-y-2.5" style="border-color: var(--border-subtle);">
        <div class="text-xs opacity-75">没有找到匹配「${esc(_scanRulesSearchQuery || _scanRulesFilterType)}」的扫描目录</div>
        <button type="button" data-oms-on-click="resetScanRulesSearchAndFilter()" class="px-3 py-1.5 rounded-lg border text-[11px] font-medium hover:border-sky-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);">清除搜索与筛选</button>
      </div>
    `;
    return;
  }

  const showCustomSection = _scanRulesFilterType !== 'assistant' && (!query || customEntries.length > 0);
  const showBuiltinSection = _scanRulesFilterType !== 'custom' && (!query || builtinEntries.length > 0);

  const customHtml = showCustomSection ? `
    <div class="space-y-2">
      <div class="flex items-center justify-between px-1">
        <div class="flex items-center space-x-2">
          <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span class="text-xs font-bold" style="color: var(--ink-primary);">${_bi('自定义扫描目录', 'Custom Scan Folders')}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25">${_bi(`${customEntries.length} 个`, `${customEntries.length}`)}</span>
        </div>
        <span class="text-[11px] opacity-60">${_bi('可独立设置递归深度与匹配规则', 'Per-folder depth and pattern rules')}</span>
      </div>
      ${customEntries.length
        ? customEntries.map(({ item, idx }) => renderScanRuleDirCard(item, idx, def, esc)).join('')
        : `<div class="p-3.5 text-center text-xs opacity-75 rounded-xl border border-dashed flex flex-col sm:flex-row items-center justify-center gap-2" style="border-color: var(--border-subtle);"><span>${_bi('尚未添加自定义目录', 'No custom folders added yet')}</span><button type="button" data-oms-on-click="openScanRuleAddModal()" class="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-600/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/25 text-[11px] font-semibold transition"><i data-lucide="plus" class="w-3 h-3"></i><span>${_bi('添加自定义目录', 'Add Custom Folder')}</span></button></div>`
      }
    </div>
  ` : '';

  const builtinHtml = showBuiltinSection ? `
    <div class="space-y-2 ${showCustomSection ? 'pt-2 border-t' : ''}" style="border-color: var(--border-subtle);">
      <div class="flex items-center justify-between px-1">
        <div class="flex items-center space-x-2">
          <span class="w-2 h-2 rounded-full bg-purple-500"></span>
          <span class="text-xs font-bold" style="color: var(--ink-primary);">${_bi('默认冷库与 AI 助手目录', 'Default Vault & AI Assistant Folders')}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/25">${_bi(`${builtinEntries.length} 个`, `${builtinEntries.length}`)}</span>
        </div>
        <span class="text-[11px] opacity-60">${_bi('按各 AI 助手图标区分，支持单目录覆写深度', 'Identified by assistant icon with per-folder depth overrides')}</span>
      </div>
      ${builtinEntries.map(({ item, idx }) => renderScanRuleDirCard(item, idx, def, esc)).join('')}
    </div>
  ` : '';

  listEl.innerHTML = customHtml + builtinHtml;
  if (typeof refreshIcons === 'function') refreshIcons(listEl);
  else if (typeof lucide !== 'undefined') lucide.createIcons();
}

async function loadAndRenderScanRulesPanel() {
  if (typeof EngineBridge !== 'undefined' && typeof EngineBridge.getScanRulesConfig === 'function') {
    try {
      const cfg = await EngineBridge.getScanRulesConfig();
      if (cfg) {
        AnalyticsEngine.setScanRulesConfig(cfg);
        _scanRulesDraft = cloneScanRulesConfig(cfg);
      }
    } catch (err) {
      console.warn('[ScanRules] load failed:', err);
    }
  }
  if (!_scanRulesDraft) {
    _scanRulesDraft = cloneScanRulesConfig(AnalyticsEngine.getScanRulesConfig ? AnalyticsEngine.getScanRulesConfig() : null);
  }
  syncDefaultRuleInputsFromDraft();
  renderScanRulesDirList();
}

function toggleScanRuleDirEnabled(idx, checked) {
  if (!_scanRulesDraft || !_scanRulesDraft.directories[idx]) return;
  _scanRulesDraft.directories[idx].enabled = Boolean(checked);
  updateScanRulesSummaryBadge();
  renderScanRulesDirList();
}

function toggleScanRuleDirAuto(idx, checked) {
  if (!_scanRulesDraft || !_scanRulesDraft.directories[idx]) return;
  _scanRulesDraft.directories[idx].include_in_auto_scan = Boolean(checked);
  updateScanRulesSummaryBadge();
  renderScanRulesDirList();
}

function toggleScanRuleOverrideEditor(idx) {
  _scanRulesOverrideEditingIdx = (_scanRulesOverrideEditingIdx === idx) ? -1 : idx;
  renderScanRulesDirList();
}

function updateScanRuleDirOverride(idx, field, rawVal) {
  if (!_scanRulesDraft || !_scanRulesDraft.directories[idx]) return;
  const item = _scanRulesDraft.directories[idx];
  const def = _scanRulesDraft.default_rule;
  if (!item.rule_override) {
    item.rule_override = {
      max_depth: def.max_depth,
      file_patterns: [...def.file_patterns],
      exclude_dirs: [...def.exclude_dirs]
    };
  }
  if (field === 'max_depth') {
    item.rule_override.max_depth = Math.max(0, Math.min(6, Number(rawVal || 0)));
  } else if (field === 'file_patterns') {
    const pats = parseCsvList(rawVal);
    item.rule_override.file_patterns = pats.length ? pats : ['SKILL.md', '*.md'];
  } else if (field === 'exclude_dirs') {
    item.rule_override.exclude_dirs = parseCsvList(rawVal);
  }
  renderScanRulesDirList();
}

function resetScanRuleDirOverride(idx) {
  if (!_scanRulesDraft || !_scanRulesDraft.directories[idx]) return;
  _scanRulesDraft.directories[idx].rule_override = null;
  _scanRulesOverrideEditingIdx = -1;
  renderScanRulesDirList();
}

function updateScanRuleDirDepthOption(idx, val) {
  if (!_scanRulesDraft || !_scanRulesDraft.directories[idx]) return;
  const item = _scanRulesDraft.directories[idx];
  const def = _scanRulesDraft.default_rule || {};
  if (val === 'default') {
    if (item.rule_override) {
      const samePatterns = JSON.stringify(item.rule_override.file_patterns || []) === JSON.stringify(def.file_patterns || []);
      const sameExcludes = JSON.stringify(item.rule_override.exclude_dirs || []) === JSON.stringify(def.exclude_dirs || []);
      if (samePatterns && sameExcludes) {
        item.rule_override = null;
      } else {
        item.rule_override.max_depth = def.max_depth ?? 2;
      }
    }
  } else {
    updateScanRuleDirOverride(idx, 'max_depth', val);
    return;
  }
  renderScanRulesDirList();
}

function openScanRuleAddModal() {
  const modal = document.getElementById('scanRuleAddDirModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  if (typeof refreshIcons === 'function') refreshIcons(modal);
  const inp = document.getElementById('scanRuleAddDirInput');
  if (inp) setTimeout(() => inp.focus(), 40);
}

function closeScanRuleAddModal() {
  const modal = document.getElementById('scanRuleAddDirModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function prefillScanRuleCustomDir(pathStr) {
  const inp = document.getElementById('scanRuleAddDirInput');
  if (!inp) return;
  inp.value = pathStr;
  const depthSel = document.getElementById('scanRuleAddDepthSelect');
  if (depthSel) depthSel.focus();
  else inp.focus();
}

function addScanRuleCustomDir() {
  const inp = document.getElementById('scanRuleAddDirInput');
  if (!inp) return;
  const val = (inp.value || '').trim();
  if (!val) {
    Toast.show('请先选择或输入自定义目录路径', 'warn');
    return;
  }
  if (!_scanRulesDraft) _scanRulesDraft = cloneScanRulesConfig(null);
  if (_scanRulesDraft.directories.some(d => d.path === val)) {
    Toast.show('该目录已在规则列表中', 'warn');
    return;
  }
  const depthSel = document.getElementById('scanRuleAddDepthSelect');
  const autoToggle = document.getElementById('scanRuleAddAutoToggle');
  const depthVal = depthSel ? depthSel.value : 'default';
  const def = _scanRulesDraft.default_rule || {};
  const ruleOverride = depthVal !== 'default' ? {
    max_depth: Math.max(0, Math.min(6, Number(depthVal))),
    file_patterns: [...(def.file_patterns || ['SKILL.md', '*.md'])],
    exclude_dirs: [...(def.exclude_dirs || [])]
  } : null;

  _scanRulesDraft.directories.push({
    id: `custom_${Date.now()}`,
    path: val,
    label: AnalyticsEngine.pathBasename(val, val),
    kind: 'custom',
    enabled: true,
    include_in_auto_scan: autoToggle ? Boolean(autoToggle.checked) : true,
    rule_override: ruleOverride,
    editor_id: null
  });
  inp.value = '';
  if (depthSel) depthSel.value = 'default';
  closeScanRuleAddModal();
  updateScanRulesSummaryBadge();
  renderScanRulesDirList();
  Toast.show('已添加自定义扫描目录（记得点击「保存规则」生效）');
}

async function browseScanRuleDir() {
  if (typeof EngineBridge === 'undefined' || typeof EngineBridge.pickScanDirectory !== 'function') return;
  try {
    const picked = await EngineBridge.pickScanDirectory();
    if (picked) {
      const inp = document.getElementById('scanRuleAddDirInput');
      if (inp) inp.value = picked;
      const depthSel = document.getElementById('scanRuleAddDepthSelect');
      if (depthSel) depthSel.focus();
      Toast.show('已选择目录，请确认扫描深度后点击「添加目录」');
    }
  } catch (err) {
    const msg = (err && err.message) ? err.message : String(err || '无法打开目录选择器，请手动输入路径');
    Toast.show(msg, 'warn', 4500);
  }
}

function removeScanRuleDir(idx) {
  if (!_scanRulesDraft || !_scanRulesDraft.directories[idx]) return;
  if (_scanRulesDraft.directories[idx].kind !== 'custom') return;
  _scanRulesDraft.directories.splice(idx, 1);
  if (_scanRulesOverrideEditingIdx === idx) _scanRulesOverrideEditingIdx = -1;
  updateScanRulesSummaryBadge();
  renderScanRulesDirList();
}

function auditScanRuleDir(idx) {
  if (!_scanRulesDraft || !_scanRulesDraft.directories[idx]) return;
  const dir = _scanRulesDraft.directories[idx].path;
  if (!dir) return;
  if (typeof window !== 'undefined' && typeof window.openAuditForDirectory === 'function') {
    window.openAuditForDirectory(dir);
  }
}

async function saveScanRulesFromUI(andScan = false) {
  if (!_scanRulesDraft) return;
  updateDefaultScanRuleDraft();
  try {
    const saved = await EngineBridge.setScanRulesConfig(_scanRulesDraft);
    AnalyticsEngine.setScanRulesConfig(saved);
    _scanRulesDraft = cloneScanRulesConfig(saved);
    syncDefaultRuleInputsFromDraft();
    renderScanRulesDirList();
    if (typeof window.refreshCustomScanDirsBadge === 'function') {
      await window.refreshCustomScanDirsBadge();
    }
    if (andScan) {
      Toast.show('规则已保存，正在执行扫描...');
      await AnalyticsEngine.refreshViaScan('manual');
      await renderScanHistoryView();
      Toast.show('已按最新目录规则完成扫描');
    } else {
      Toast.show('扫描目录与配置规则已保存');
    }
  } catch (err) {
    Toast.show('保存扫描规则失败: ' + (err.message || err), 'warn', 3500);
  }
}

if (typeof window !== 'undefined') {
  window.toggleScanRulesPanel = toggleScanRulesPanel;
  window.switchScanSubTab = switchScanSubTab;
  window.toggleAllScanRulesEnabled = toggleAllScanRulesEnabled;
  window.updateDefaultScanRuleDraft = updateDefaultScanRuleDraft;
  window.toggleScanRuleDirEnabled = toggleScanRuleDirEnabled;
  window.toggleScanRuleDirAuto = toggleScanRuleDirAuto;
  window.toggleScanRuleOverrideEditor = toggleScanRuleOverrideEditor;
  window.updateScanRuleDirOverride = updateScanRuleDirOverride;
  window.updateScanRuleDirDepthOption = updateScanRuleDirDepthOption;
  window.openScanRuleAddModal = openScanRuleAddModal;
  window.closeScanRuleAddModal = closeScanRuleAddModal;
  window.setScanRulesSearchQuery = setScanRulesSearchQuery;
  window.setScanRulesFilterType = setScanRulesFilterType;
  window.resetScanRulesSearchAndFilter = resetScanRulesSearchAndFilter;
  window.prefillScanRuleCustomDir = prefillScanRuleCustomDir;
  window.resetScanRuleDirOverride = resetScanRuleDirOverride;
  window.addScanRuleCustomDir = addScanRuleCustomDir;
  window.browseScanRuleDir = browseScanRuleDir;
  window.removeScanRuleDir = removeScanRuleDir;
  window.saveScanRulesFromUI = saveScanRulesFromUI;
}

function formatScanTriggerBadge(trigger) {
  switch (trigger) {
    case 'manual':
      return { label: '手动扫描', cls: 'bg-sky-500/15 text-sky-500 border-sky-500/30' };
    case 'startup':
      return { label: '启动自动', cls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' };
    case 'scheduled':
      return { label: '定时自动', cls: 'bg-violet-500/15 text-violet-500 border-violet-500/30' };
    case 'daemon':
    case 'cli':
      return { label: 'CLI / 后台', cls: 'bg-amber-500/15 text-amber-500 border-amber-500/30' };
    default:
      return { label: trigger || '未知', cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30' };
  }
}

function formatScanStatusBadge(status) {
  switch (status) {
    case 'success':
      return { label: '成功', cls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' };
    case 'partial':
      return { label: '部分警告', cls: 'bg-amber-500/15 text-amber-500 border-amber-500/30' };
    case 'failed':
      return { label: '失败', cls: 'bg-rose-500/15 text-rose-500 border-rose-500/30' };
    default:
      return { label: status || '未知', cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30' };
  }
}

function formatScanUnixTime(ts) {
  if (!ts) return '-';
  try {
    const d = new Date(Number(ts) * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  } catch (_) {
    return '-';
  }
}

function syncAutoScanControlsUI() {
  const cfg = AnalyticsEngine.getAutoScanConfig ? AnalyticsEngine.getAutoScanConfig() : {};
  const enabledEl = document.getElementById('autoScanEnabledToggle');
  const startupEl = document.getElementById('autoScanStartupToggle');
  const intervalEl = document.getElementById('autoScanIntervalSelect');
  const badgeEl = document.getElementById('autoScanStatusBadge');
  const lastEl = document.getElementById('lastAutoScanLabel');

  if (enabledEl) enabledEl.checked = cfg.enabled !== false;
  if (startupEl) startupEl.checked = cfg.scan_on_startup !== false;
  if (intervalEl) intervalEl.value = String(cfg.interval_minutes ?? 60);
  if (lastEl) {
    lastEl.textContent = _bi(`上次自动扫描: ${formatScanUnixTime(cfg.last_auto_scan_at)}`, `Last auto-scan: ${formatScanUnixTime(cfg.last_auto_scan_at)}`);
  }
  if (badgeEl) {
    if (cfg.enabled !== false) {
      badgeEl.textContent = Number(cfg.interval_minutes) > 0
        ? _bi(`自动扫描已启用 (${cfg.interval_minutes}分钟)`, `Auto-scan enabled (${cfg.interval_minutes}m)`)
        : _bi('仅启动自动扫描', 'Scan on startup only');
      badgeEl.className = 'px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30';
    } else {
      badgeEl.textContent = _bi('自动扫描已关闭', 'Auto-scan disabled');
      badgeEl.className = 'px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-slate-500/15 text-slate-500 border border-slate-500/30';
    }
  }
}

async function renderScanHistoryView() {
  switchScanSubTab(_scanSubTab);
  syncAutoScanControlsUI();
  await loadAndRenderScanRulesPanel();
  if (typeof EngineBridge !== 'undefined' && EngineBridge.isNative()) {
    try {
      const [history, cfg] = await Promise.all([
        EngineBridge.getScanHistory(),
        EngineBridge.getAutoScanConfig()
      ]);
      if (Array.isArray(history)) AnalyticsEngine.setScanHistory(history);
      if (cfg) AnalyticsEngine.setAutoScanConfig(cfg);
      syncAutoScanControlsUI();
    } catch (err) {
      console.warn('[ScanHistory] Refresh failed:', err);
    }
  }

  const listEl = document.getElementById('scanHistoryList');
  const countEl = document.getElementById('scanHistoryCountLabel');
  if (!listEl) return;

  const triggerFilter = document.getElementById('scanTriggerFilter')?.value || 'all';
  const statusFilter = document.getElementById('scanStatusFilter')?.value || 'all';
  const allRecords = AnalyticsEngine.getScanHistory ? AnalyticsEngine.getScanHistory() : [];

  const filtered = allRecords.filter((rec) => {
    if (triggerFilter !== 'all' && rec.trigger !== triggerFilter) return false;
    if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
    return true;
  });

  if (countEl) countEl.textContent = `共 ${filtered.length} 条记录`;

  const SCANS_PAGE_SIZE = 15;
  window._scansPage = Math.max(1, Number(window._scansPage || 1));

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="prism-surface-card rounded-2xl p-8 text-center space-y-2">
        <div class="text-sm font-semibold" style="color: var(--ink-primary);">暂无符合条件的扫描记录</div>
        <div class="text-xs" style="color: var(--ink-secondary);">点击上方「立即执行扫描」或「概览仪表盘」中的「立即扫描」，每次扫描的时间、耗时与资产变化都会记录在此处。</div>
      </div>
    `;
    if (typeof AnalyticsEngine !== 'undefined' && typeof AnalyticsEngine.renderPaginationBar === 'function') {
      AnalyticsEngine.renderPaginationBar('scansPagination', 0, 1, SCANS_PAGE_SIZE, 'scans');
    }
    return;
  }

  const totalScanPages = Math.max(1, Math.ceil(filtered.length / SCANS_PAGE_SIZE));
  if (window._scansPage > totalScanPages) window._scansPage = totalScanPages;
  const pagedRecords = filtered.slice((window._scansPage - 1) * SCANS_PAGE_SIZE, window._scansPage * SCANS_PAGE_SIZE);

  const esc = AnalyticsEngine.escapeHtml;
  listEl.innerHTML = pagedRecords.map((rec) => {
    const trig = formatScanTriggerBadge(rec.trigger);
    const st = formatScanStatusBadge(rec.status);
    const addedList = Array.isArray(rec.skills_added) ? rec.skills_added : [];
    const removedList = Array.isArray(rec.skills_removed) ? rec.skills_removed : [];
    const addedCount = addedList.length;
    const removedCount = removedList.length;
    const delta = Number(rec.invocations_delta || 0);
    const deltaText = delta > 0 ? `+${delta}` : String(delta);
    const editorDetails = Array.isArray(rec.editor_details) ? rec.editor_details : [];
    const customDetails = Array.isArray(rec.custom_dir_details) ? rec.custom_dir_details : [];
    const warnings = Array.isArray(rec.warnings) ? rec.warnings : [];

    const activeEditors = editorDetails.filter(e => Number(e.sessions_count || 0) > 0 || Number(e.invocations_count || 0) > 0);
    const activeDirs = customDetails.filter(d => d.enabled);
    const dirTotal = activeEditors.length + activeDirs.length;

    const fallbackTitle = rec.status === 'failed'
      ? `${trig.label} · 扫描失败`
      : `${trig.label} · ${Number(rec.skills_total || 0)} 项技能${dirTotal > 0 ? ` · ${dirTotal} 个目录` : ''}${delta > 0 ? ` · +${delta} 次调用` : ''}`;
    const scanTitle = (rec.title && String(rec.title).trim()) ? String(rec.title).trim() : fallbackTitle;

    const packageBadges = [];
    if (addedCount > 0) {
      packageBadges.push(`<span class="px-2 py-0.5 rounded-md text-[10px] font-mono bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25">新增: ${esc(addedList.slice(0, 3).join(', '))}${addedCount > 3 ? ` +${addedCount - 3}` : ''}</span>`);
    }
    if (removedCount > 0) {
      packageBadges.push(`<span class="px-2 py-0.5 rounded-md text-[10px] font-mono bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25">移除: ${esc(removedList.slice(0, 3).join(', '))}${removedCount > 3 ? ` +${removedCount - 3}` : ''}</span>`);
    }
    if (activeEditors.length > 0) {
      const topEditors = activeEditors.slice(0, 4).map(e => `${e.editor || '-'}(${Number(e.sessions_count || 0)}会/${Number(e.invocations_count || 0)}调)`).join(' · ');
      packageBadges.push(`<span class="px-2 py-0.5 rounded-md text-[10px] font-mono border" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);">覆盖助手: ${esc(topEditors)}${activeEditors.length > 4 ? ` 等${activeEditors.length}端` : ''}</span>`);
    }
    if (activeDirs.length > 0) {
      const dirSkills = activeDirs.reduce((sum, d) => sum + Number((d.matched_skills !== undefined ? d.matched_skills : d.skills_found) || 0), 0);
      packageBadges.push(`<span class="px-2 py-0.5 rounded-md text-[10px] font-mono border" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);">目录规则: ${activeDirs.length} 个 (${dirSkills} 项技能)</span>`);
    }
    if (warnings.length > 0) {
      packageBadges.push(`<span class="px-2 py-0.5 rounded-md text-[10px] font-mono bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">告警 ${warnings.length} 条</span>`);
    }

    return `
      <div data-oms-on-click="openScanDetailModal('${AnalyticsEngine.escapeQuotes(rec.id)}')" class="prism-surface-card rounded-2xl p-4 cursor-pointer transition hover:border-sky-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0 space-y-1.5 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-sm font-bold truncate max-w-full" style="color: var(--ink-primary);">${esc(scanTitle)}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border ${trig.cls}">${esc(trig.label)}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border ${st.cls}">${esc(st.label)}</span>
          </div>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]" style="color: var(--ink-secondary);">
            <span class="font-mono">${esc(rec.formatted_started_at || '-')} · 耗时 ${Number(rec.duration_ms || 0)} ms</span>
            <span>纳管技能: <strong style="color: var(--ink-primary);">${Number(rec.skills_total || 0)}</strong>${addedCount > 0 ? ` <span class="text-emerald-500">(+${addedCount})</span>` : ''}${removedCount > 0 ? ` <span class="text-rose-500">(-${removedCount})</span>` : ''}</span>
            <span>会话数: <strong style="color: var(--ink-primary);">${Number(rec.sessions_scanned || 0)}</strong></span>
            <span>调用总数: <strong style="color: var(--ink-primary);">${Number(rec.total_invocations || 0)}</strong> (增量 ${esc(deltaText)})</span>
          </div>
          ${packageBadges.length > 0 ? `<div class="flex flex-wrap items-center gap-1.5 pt-0.5">${packageBadges.join('')}</div>` : ''}
        </div>
        <div class="flex items-center space-x-2 flex-shrink-0">
          <span class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold" style="border-color: var(--border-subtle); color: var(--ink-primary);">查看详情</span>
        </div>
      </div>
    `;
  }).join('');

  if (typeof AnalyticsEngine !== 'undefined' && typeof AnalyticsEngine.renderPaginationBar === 'function') {
    AnalyticsEngine.renderPaginationBar('scansPagination', filtered.length, window._scansPage, SCANS_PAGE_SIZE, 'scans');
  }
}

async function saveAutoScanSettingsFromUI() {
  const prev = AnalyticsEngine.getAutoScanConfig ? AnalyticsEngine.getAutoScanConfig() : {};
  const next = {
    enabled: Boolean(document.getElementById('autoScanEnabledToggle')?.checked),
    scan_on_startup: Boolean(document.getElementById('autoScanStartupToggle')?.checked),
    interval_minutes: Number(document.getElementById('autoScanIntervalSelect')?.value || 0),
    last_auto_scan_at: prev.last_auto_scan_at || null
  };
  try {
    const saved = await EngineBridge.setAutoScanConfig(next);
    AnalyticsEngine.setAutoScanConfig(saved);
    syncAutoScanControlsUI();
    Toast.show('自动扫描配置已保存');
  } catch (err) {
    Toast.show('保存自动扫描配置失败: ' + (err.message || err), 'warn', 3500);
  }
}

async function triggerScanFromHistoryTab(btnEl) {
  if (btnEl) btnEl.disabled = true;
  try {
    await AnalyticsEngine.refreshViaScan('manual');
    await renderScanHistoryView();
    Toast.show('已完成本机冷库与多端会话扫描');
  } catch (err) {
    Toast.show(err.message || String(err), 'warn', 3500);
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

async function clearAllScanHistory() {
  try {
    await EngineBridge.clearScanHistory();
    AnalyticsEngine.setScanHistory([]);
    renderScanHistoryView();
    Toast.show('已清空扫描记录');
  } catch (err) {
    Toast.show('清空失败: ' + (err.message || err), 'warn', 3500);
  }
}

function openScanDetailModal(recordId) {
  const allRecords = AnalyticsEngine.getScanHistory ? AnalyticsEngine.getScanHistory() : [];
  const rec = allRecords.find((r) => r.id === recordId);
  if (!rec) return;
  _activeScanDetailRecord = rec;

  const modal = document.getElementById('scanDetailModal');
  const titleEl = document.getElementById('scanDetailTitle');
  const subEl = document.getElementById('scanDetailSubtitle');
  const badgeEl = document.getElementById('scanDetailStatusBadge');
  const bodyEl = document.getElementById('scanDetailBody');
  if (!modal || !bodyEl) return;

  const esc = AnalyticsEngine.escapeHtml;
  const trig = formatScanTriggerBadge(rec.trigger);
  const st = formatScanStatusBadge(rec.status);

  if (titleEl) titleEl.textContent = `扫描记录详情 · ${trig.label}`;
  if (subEl) subEl.textContent = `ID: ${rec.id} | 开始: ${rec.formatted_started_at} | 结束: ${rec.formatted_finished_at} | 耗时: ${rec.duration_ms} ms`;
  if (badgeEl) {
    badgeEl.textContent = st.label;
    badgeEl.className = `px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${st.cls}`;
  }

  const addedHtml = (rec.skills_added && rec.skills_added.length > 0)
    ? rec.skills_added.map((s) => `<span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500 font-mono text-[11px]">+${esc(s)}</span>`).join('')
    : `<span class="text-[11px]" style="color: var(--ink-secondary);">无新增技能</span>`;

  const removedHtml = (rec.skills_removed && rec.skills_removed.length > 0)
    ? rec.skills_removed.map((s) => `<span class="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-500 font-mono text-[11px]">-${esc(s)}</span>`).join('')
    : `<span class="text-[11px]" style="color: var(--ink-secondary);">无移除技能</span>`;

  const editorRows = (rec.editor_details && rec.editor_details.length > 0)
    ? rec.editor_details.map((ed) => {
      const logo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(ed.editor, 'w-5 h-5') : '';
      const name = typeof getEditorDisplayName === 'function' ? getEditorDisplayName(ed.editor) : ed.editor;
      return `
      <tr class="border-t" style="border-color: var(--border-subtle);">
        <td class="py-2 px-2.5 font-mono font-semibold" style="color: var(--ink-primary);">
          <div class="flex items-center space-x-2">
            ${logo}
            <span>${esc(name)}</span>
          </div>
        </td>
        <td class="py-2 px-2.5 font-mono">${Number(ed.sessions_count || 0)}</td>
        <td class="py-2 px-2.5 font-mono">${Number(ed.invocations_count || 0)}</td>
        <td class="py-2 px-2.5 font-mono">${Number(ed.duration_ms || 0)} ms</td>
        <td class="py-2 px-2.5 text-[11px]" style="color: var(--ink-secondary);">${esc(ed.note || ed.status)}</td>
      </tr>
    `;
    }).join('')
    : `<tr><td colspan="5" class="py-3 text-center opacity-60">无分编辑器扫描明细</td></tr>`;

  const customDirHtml = (rec.custom_dir_details && rec.custom_dir_details.length > 0)
    ? rec.custom_dir_details.map((d) => {
      const stateText = d.skipped_reason
        ? d.skipped_reason
        : (d.enabled ? (d.exists ? `已扫描 · 命中 ${Number(d.matched_skills || 0)} 项` : '目录不存在') : '已禁用');
      const stateCls = d.skipped_reason
        ? (d.skipped_reason === '目录不存在' ? 'text-amber-500' : 'opacity-65')
        : (d.exists ? 'text-emerald-500' : 'text-amber-500');
      return `
      <div class="px-3 py-2 rounded-lg border text-[11px] space-y-1" style="border-color: var(--border-subtle);">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono truncate" style="color: var(--ink-primary);">${esc(d.label ? `${d.label} (${d.path})` : d.path)}</span>
          <span class="flex-shrink-0 font-semibold ${stateCls}">${esc(stateText)}</span>
        </div>
        ${d.rule_summary ? `<div class="text-[10px] font-mono opacity-65">${esc(d.rule_summary)}</div>` : ''}
      </div>
    `;
    }).join('')
    : `<div class="text-[11px]" style="color: var(--ink-secondary);">暂无扫描目录明细</div>`;

  const warningsHtml = (rec.warnings && rec.warnings.length > 0) || rec.error
    ? `
      <div class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1">
        <div class="font-semibold text-amber-500">告警与异常信息</div>
        ${rec.error ? `<div class="font-mono text-rose-500">${esc(rec.error)}</div>` : ''}
        ${(rec.warnings || []).map((w) => `<div class="font-mono text-[11px]">- ${esc(w)}</div>`).join('')}
      </div>
    `
    : '';

  bodyEl.innerHTML = `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      <div class="p-3 rounded-xl border" style="border-color: var(--border-subtle);">
        <div class="text-[11px]" style="color: var(--ink-secondary);">纳管技能总数</div>
        <div class="text-base font-bold font-mono mt-0.5" style="color: var(--ink-primary);">${Number(rec.skills_total || 0)}</div>
      </div>
      <div class="p-3 rounded-xl border" style="border-color: var(--border-subtle);">
        <div class="text-[11px]" style="color: var(--ink-secondary);">扫描会话数</div>
        <div class="text-base font-bold font-mono mt-0.5" style="color: var(--ink-primary);">${Number(rec.sessions_scanned || 0)}</div>
      </div>
      <div class="p-3 rounded-xl border" style="border-color: var(--border-subtle);">
        <div class="text-[11px]" style="color: var(--ink-secondary);">累计调用记录</div>
        <div class="text-base font-bold font-mono mt-0.5" style="color: var(--ink-primary);">${Number(rec.total_invocations || 0)}</div>
      </div>
      <div class="p-3 rounded-xl border" style="border-color: var(--border-subtle);">
        <div class="text-[11px]" style="color: var(--ink-secondary);">本次调用增量</div>
        <div class="text-base font-bold font-mono mt-0.5" style="color: var(--ink-primary);">${rec.invocations_delta > 0 ? '+' : ''}${Number(rec.invocations_delta || 0)}</div>
      </div>
    </div>

    ${warningsHtml}

    <div class="space-y-2">
      <div class="font-semibold" style="color: var(--ink-primary);">技能资产变动</div>
      <div class="p-3 rounded-xl border space-y-2" style="border-color: var(--border-subtle);">
        <div class="flex flex-wrap items-center gap-1.5"><span class="text-[11px] font-semibold mr-1">新增:</span>${addedHtml}</div>
        <div class="flex flex-wrap items-center gap-1.5"><span class="text-[11px] font-semibold mr-1">移除:</span>${removedHtml}</div>
      </div>
    </div>

    <div class="space-y-2">
      <div class="font-semibold" style="color: var(--ink-primary);">分编辑器扫描明细</div>
      <div class="rounded-xl border overflow-hidden" style="border-color: var(--border-subtle);">
        <table class="w-full text-left border-collapse">
          <thead class="text-[11px]" style="background: var(--glass-neutral-bg); color: var(--ink-secondary);">
            <tr>
              <th class="py-2 px-2.5">编辑器</th>
              <th class="py-2 px-2.5">会话数</th>
              <th class="py-2 px-2.5">调用数</th>
              <th class="py-2 px-2.5">耗时</th>
              <th class="py-2 px-2.5">说明</th>
            </tr>
          </thead>
          <tbody>${editorRows}</tbody>
        </table>
      </div>
    </div>

    <div class="space-y-2">
      <div class="font-semibold" style="color: var(--ink-primary);">自定义扫描目录</div>
      <div class="space-y-1.5">${customDirHtml}</div>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  refreshIcons(modal);
}

function closeScanDetailModal() {
  const modal = document.getElementById('scanDetailModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  _activeScanDetailRecord = null;
}

function copyCurrentScanRecordJson() {
  if (!_activeScanDetailRecord) return;
  Toast.copy(JSON.stringify(_activeScanDetailRecord, null, 2), true);
}

function rerenderAppForLanguage() {
  try {
    if (typeof AnalyticsEngine !== 'undefined') {
      if (typeof AnalyticsEngine.renderGlobalHUD === 'function') AnalyticsEngine.renderGlobalHUD();
      if (typeof AnalyticsEngine.renderDashboardView === 'function') AnalyticsEngine.renderDashboardView();
      if (typeof AnalyticsEngine.renderSkillsFusedCards === 'function') AnalyticsEngine.renderSkillsFusedCards();
      if (typeof AnalyticsEngine.renderSessionsView === 'function') AnalyticsEngine.renderSessionsView();
    }
    if (typeof renderGuideWorkspace === 'function') renderGuideWorkspace();
    if (typeof renderScanHistoryView === 'function') renderScanHistoryView();
    if (typeof renderScanRulesDirList === 'function') renderScanRulesDirList();
    if (typeof updateScanRulesSummaryBadge === 'function') updateScanRulesSummaryBadge();
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  } catch (err) {
    console.warn('[i18n] rerenderAppForLanguage failed:', err);
  }
}

if (typeof window !== 'undefined') {
  window.rerenderAppForLanguage = rerenderAppForLanguage;
  window.renderScanHistoryView = renderScanHistoryView;
  window.saveAutoScanSettingsFromUI = saveAutoScanSettingsFromUI;
  window.triggerScanFromHistoryTab = triggerScanFromHistoryTab;
  window.clearAllScanHistory = clearAllScanHistory;
  window.openScanDetailModal = openScanDetailModal;
  window.closeScanDetailModal = closeScanDetailModal;
  window.copyCurrentScanRecordJson = copyCurrentScanRecordJson;
}

