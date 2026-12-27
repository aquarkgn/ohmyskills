// Extracted from web/shared/analytics.js: editor/skill dropdowns, filter bars & editor metadata strip.
(function (global) {
  'use strict';

  function createAnalyticsFilterHelpers(deps) {
    const { getState, _bi, _isZh, escapeHtml, refreshIcons, registerAction, getAiAssistantCatalogItems, getEditorDisplayName, isEditorDetected } = deps;

  function renderEditorDropdownList(opts) {
    const {
      listId,
      tabsId,
      activeTab,
      query,
      activeFilter,
      tabAction,
      selectAction,
      allSubLabel,
      totalCount,
      metricField = "calls",
      metricSuffix = "次"
    } = opts;
    const listEl = document.getElementById(listId);
    const tabsEl = document.getElementById(tabsId);
    if (!listEl) return;

    const items = getAiAssistantCatalogItems(metricField);
    const q = (query || "").trim().toLowerCase();

    if (tabsEl) {
      const tabDefs = [
        { id: "all", label: _bi(`全部 (${items.length})`, `All (${items.length})`) },
        { id: "detected", label: _bi(`本机已安装 (${items.filter(i => i.detected).length})`, `Installed (${items.filter(i => i.detected).length})`) },
        { id: "global", label: _bi(`国际 (${items.filter(i => i.region !== "cn").length})`, `Global (${items.filter(i => i.region !== "cn").length})`) },
        { id: "cn", label: _bi(`国产 (${items.filter(i => i.region === "cn").length})`, `CN (${items.filter(i => i.region === "cn").length})`) }
      ];
      tabsEl.innerHTML = tabDefs.map(t => {
        const active = activeTab === t.id;
        const act = registerAction(tabAction, { tab: t.id });
        return `<button type="button" data-oms-action="${act}" class="px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${active ? 'bg-emerald-500 text-white font-bold shadow-sm' : 'opacity-75 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'}">${escapeHtml(t.label)}</button>`;
      }).join("");
    }

    const filtered = items.filter(item => {
      if (activeTab === "detected" && !item.detected) return false;
      if (activeTab === "global" && item.region === "cn") return false;
      if (activeTab === "cn" && item.region !== "cn") return false;
      if (!q) return true;
      return item.id.toLowerCase().includes(q) ||
        item.zh.toLowerCase().includes(q) ||
        item.en.toLowerCase().includes(q) ||
        item.vendor.toLowerCase().includes(q);
    });

    const allAct = registerAction(selectAction, { editor: "all" });
    const allActive = activeFilter === "all";
    let html = "";
    if (!q && activeTab === "all") {
      html += `
        <button type="button" data-oms-action="${allAct}" class="col-span-1 sm:col-span-2 w-full px-3 py-2 rounded-xl text-left transition flex items-center justify-between border ${allActive ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300 font-bold' : 'border-transparent hover:bg-black/5 dark:hover:bg-white/10'}">
          <div class="flex items-center space-x-2.5 min-w-0">
            <span class="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center flex-shrink-0">
              <i data-lucide="layers" class="w-5 h-5 text-emerald-500"></i>
            </span>
            <div class="min-w-0">
              <div class="text-xs font-semibold truncate">${_bi('全部 AI 助手', 'All AI Assistants')}</div>
              <div class="text-[10px] opacity-60 truncate">${escapeHtml(allSubLabel)}</div>
            </div>
          </div>
        </button>
      `;
    }

    if (filtered.length === 0) {
      html += `<div class="col-span-1 sm:col-span-2 py-6 text-center text-xs opacity-60">${_bi('未找到匹配的 AI 助手', 'No matching AI assistants')}</div>`;
    } else {
      html += filtered.map(item => {
        const active = activeFilter === item.id;
        const iconSvg = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(item.id, "w-7 h-7") : "";
        const primary = _isZh() ? item.zh : (item.en || item.zh);
        const sub = item.zh !== item.en ? (_isZh() ? item.en : item.zh) : (item.vendor || item.id);
        const dot = item.detected
          ? `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" title="${_bi('本机已安装', 'Installed')}"></span>`
          : "";
        const cnTag = item.region === "cn"
          ? `<span class="px-1 py-0.5 rounded text-[9px] font-mono bg-rose-500/10 text-rose-500 border border-rose-500/20 flex-shrink-0">CN</span>`
          : "";
        const featuredTag = item.langPriority > 0
          ? `<span class="px-1 py-0.5 rounded text-[9px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 flex-shrink-0">${_bi('主推', 'Top')}</span>`
          : "";
        const metricVal = Number(item[metricField] || 0);
        const metricBadge = metricVal > 0
          ? `<span class="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md opacity-75 flex-shrink-0 border whitespace-nowrap" style="border-color: var(--border-subtle); background: var(--surface-subtle);">${metricVal}${escapeHtml(metricSuffix)}</span>`
          : "";
        const act = registerAction(selectAction, { editor: item.id });
        return `
          <button type="button" data-oms-action="${act}" class="w-full px-2.5 py-2 rounded-xl text-left transition flex items-center justify-between gap-2 border ${active ? 'bg-emerald-500/15 border-emerald-500/45 shadow-sm' : 'border-transparent hover:bg-black/5 dark:hover:bg-white/10'}">
            <div class="flex items-center space-x-2.5 min-w-0 flex-1">
              <span class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border" style="border-color: var(--border-subtle); background: var(--surface-card);">${iconSvg}</span>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="text-xs font-semibold truncate" title="${escapeHtml(primary)}">${escapeHtml(primary)}</span>
                </div>
                <div class="flex items-center gap-1 min-w-0 mt-0.5">
                  <span class="text-[10px] opacity-60 truncate">${escapeHtml(sub)}</span>
                  ${featuredTag}
                  ${dot}
                  ${cnTag}
                </div>
              </div>
            </div>
            ${metricBadge}
          </button>
        `;
      }).join("");
    }

    listEl.innerHTML = html;
    refreshIcons(listEl);
  }

  function renderEditorFilterBar(opts) {
    const {
      barId,
      triggerId,
      panelId,
      searchInputId,
      tabsId,
      listId,
      labelPrefix,
      activeFilter,
      isOpen,
      query,
      toggleAction,
      clearAction,
      onQueryChange,
      renderListFn,
      totalCount,
      countField = "total_calls",
      countSuffix = ""
    } = opts;
    const bar = document.getElementById(barId);
    if (!bar) return;

    const isAll = !activeFilter || activeFilter === "all";
    const activeMeta = !isAll && typeof getEditorMeta === 'function' ? getEditorMeta(activeFilter) : null;
    const currentLang = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'zh';
    const activeLabel = isAll
      ? _bi("全部 AI 助手", "All Assistants")
      : (activeMeta ? (currentLang === 'en' ? (activeMeta.en || activeMeta.zh) : (activeMeta.zh || activeMeta.en)) : getEditorDisplayName(activeFilter));
    const activeIcon = isAll
      ? `<i data-lucide="cpu" class="w-4 h-4 text-sky-500 flex-shrink-0"></i>`
      : (typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(activeFilter, "w-4 h-4") : "");

    const toggleAct = registerAction(toggleAction, {});
    const clearAct = registerAction(clearAction, { editor: "all" });

    bar.innerHTML = `
      <div class="relative inline-flex items-center max-w-full">
        <button type="button" id="${triggerId}" data-oms-action="${toggleAct}" class="prism-glass-inner rounded-xl px-3 py-1.5 text-xs font-medium border transition flex items-center space-x-2 max-w-full ${!isAll ? 'border-emerald-500/45 ring-1 ring-emerald-500/25' : 'border-white/20 dark:border-slate-700/70 hover:border-sky-500/40'}" style="background: var(--surface-subtle); color: var(--ink-primary);">
          <span class="text-[11px] opacity-60 flex-shrink-0">${escapeHtml(labelPrefix)}:</span>
          ${activeIcon}
          <span class="font-semibold whitespace-nowrap">${escapeHtml(activeLabel)}</span>
          <i data-lucide="chevron-down" class="w-3.5 h-3.5 opacity-60 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}"></i>
        </button>
        ${!isAll ? `<button type="button" data-oms-action="${clearAct}" title="${_bi('清除 AI 助手筛选', 'Clear assistant filter')}" class="ml-1 p-1.5 rounded-lg opacity-65 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition flex-shrink-0"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>` : ''}
      </div>
      ${isOpen ? `
        <div id="${panelId}" class="absolute left-0 top-full mt-2 w-[360px] sm:w-[560px] max-w-[calc(100vw-2rem)] z-[70] rounded-2xl border shadow-2xl backdrop-blur-2xl overflow-hidden" style="background: var(--surface-popover); border-color: var(--border-subtle); color: var(--ink-primary);">
          <div class="p-2.5 border-b space-y-2" style="border-color: var(--border-subtle);">
            <div class="relative">
              <i data-lucide="search" class="w-3.5 h-3.5 opacity-50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
              <input type="text" id="${searchInputId}" value="${escapeHtml(query)}" placeholder="${_bi('搜索 AI 助手 / 厂商 / English...', 'Search assistant / vendor...')}" class="w-full rounded-xl pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40 border" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);" />
            </div>
            <div id="${tabsId}" class="flex items-center flex-wrap gap-1"></div>
          </div>
          <div id="${listId}" class="max-h-[340px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2"></div>
        </div>
      ` : ''}
    `;

    refreshIcons(bar);

    if (isOpen) {
      renderListFn();
      const searchInp = document.getElementById(searchInputId);
      if (searchInp) {
        searchInp.addEventListener("input", (ev) => {
          onQueryChange(ev.target.value || "");
          renderListFn();
        });
      }
    }
  }

    function renderSessionSkillDropdownList() {
      const { sessionSkillDropdownQuery, sessionSkillOptions, fusedSkillsMap, sessionSkill } = getState();
    const listEl = document.getElementById("sessionSkillDropdownList");
    if (!listEl) return;

    const q = (sessionSkillDropdownQuery || "").trim().toLowerCase();
    const enriched = sessionSkillOptions.map(item => {
      const meta = fusedSkillsMap[item.name] || null;
      const summary = meta
        ? (((_isZh() ? meta.description_zh : meta.description_en) || meta.description || "").replace(/\s+/g, " ").trim() || _bi("暂无摘要说明", "No summary"))
        : _bi("未在当前技能冷库索引中", "Not indexed in local vault");
      const domainLabel = meta ? (meta.domain_name || meta.domain || "") : "";
      return { ...item, summary, domainLabel };
    });

    const filtered = enriched.filter(item =>
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.domainLabel.toLowerCase().includes(q)
    );
    const totalCount = sessionSkillOptions.reduce((sum, item) => sum + item.count, 0);

    let html = "";
    if (!q) {
      const allAct = registerAction('selectSessionSkill', { skill: 'all' });
      const allActive = !sessionSkill || sessionSkill === 'all';
      html += `
        <button type="button" data-oms-action="${allAct}" class="w-full px-3 py-2 rounded-xl text-left transition flex items-center justify-between gap-2 border ${allActive ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300 font-bold' : 'border-transparent hover:bg-black/5 dark:hover:bg-white/10'}">
          <div class="flex items-center space-x-2 min-w-0">
            <span class="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center flex-shrink-0">
              <i data-lucide="sparkles" class="w-4 h-4 text-emerald-500"></i>
            </span>
            <div class="min-w-0">
              <div class="text-xs font-semibold truncate">${_bi('全部关联技能', 'All Linked Skills')}</div>
              <div class="text-[10px] opacity-60 truncate">${_bi('显示全部技能调用及无关联会话', 'Show all linked and unlinked chats')}</div>
            </div>
          </div>
        </button>
      `;
    }

    if (filtered.length === 0) {
      html += `<div class="py-6 text-center text-xs opacity-60">${_bi('未找到匹配的技能', 'No matching skills')}</div>`;
    } else {
      html += filtered.map(item => {
        const active = sessionSkill === item.name;
        const act = registerAction('selectSessionSkill', { skill: item.name });
        return `
          <button type="button" data-oms-action="${act}" class="w-full px-3 py-2 rounded-xl text-left transition space-y-1 border ${active ? 'bg-emerald-500/15 border-emerald-500/45 shadow-sm' : 'border-transparent hover:bg-black/5 dark:hover:bg-white/10'}">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center space-x-1.5 min-w-0">
                <span class="text-xs font-mono font-semibold truncate ${active ? 'text-emerald-600 dark:text-emerald-300' : ''}">${escapeHtml(item.name)}</span>
                ${item.domainLabel ? `<span class="px-1.5 py-0.5 rounded text-[9px] bg-sky-500/10 text-sky-600 dark:text-sky-300 border border-sky-500/20 flex-shrink-0">${escapeHtml(item.domainLabel)}</span>` : ''}
              </div>
            </div>
            <div class="text-[11px] opacity-65 truncate">${escapeHtml(item.summary)}</div>
          </button>
        `;
      }).join("");
    }

    listEl.innerHTML = html;
    refreshIcons(listEl);
  }

    function renderSkillEditorMetaStrip() {
      const { skillEditorFilter, detectedEditors, rawAnalytics, EDITORS_META } = getState();
    const strip = document.getElementById("skillEditorMetaStrip");
    if (!strip) return;
    if (!skillEditorFilter || skillEditorFilter === "all") {
      strip.classList.add("hidden");
      strip.innerHTML = "";
      return;
    }

    const ssotMeta = typeof getEditorMeta === 'function' ? getEditorMeta(skillEditorFilter) : null;
    const regMeta = (typeof EDITORS_REGISTRY !== 'undefined' && EDITORS_REGISTRY[skillEditorFilter]) || {};
    const fallbackMeta = EDITORS_META[skillEditorFilter] || {};
    const detectedEntry = (detectedEditors || []).find(item => item.id === skillEditorFilter);
    const detected = isEditorDetected(skillEditorFilter);
    const meta = {
      name: (ssotMeta && ssotMeta.zh) || fallbackMeta.name || regMeta.name || (typeof getEditorDisplayName === 'function' ? getEditorDisplayName(skillEditorFilter) : skillEditorFilter),
      badge: (ssotMeta && ssotMeta.en) || fallbackMeta.badge || regMeta.badge || skillEditorFilter,
      configPath: fallbackMeta.configPath || (detectedEntry && detectedEntry.path) || (Array.isArray(regMeta.configPaths) ? regMeta.configPaths[0] : "") || "-",
      protocol: fallbackMeta.protocol || regMeta.format || "SKILL.md"
    };
    const stats = (rawAnalytics.editor_stats && rawAnalytics.editor_stats[skillEditorFilter]) || { total_calls: 0, sessions_count: 0 };
    const builtinCount = (typeof EDITORS_BUILTIN_SKILLS !== 'undefined' && EDITORS_BUILTIN_SKILLS[skillEditorFilter]) ? EDITORS_BUILTIN_SKILLS[skillEditorFilter].length : 0;
    const officialLogo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(skillEditorFilter, "w-7 h-7") : `<i data-lucide="cpu" class="w-6 h-6 text-sky-400"></i>`;

    strip.classList.remove("hidden");
    strip.innerHTML = `
      <div class="prism-glass-inner rounded-xl px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 border" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
        <div class="flex items-center space-x-3 min-w-0">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0" style="border-color: var(--border-subtle); background: var(--surface-card);">
            ${officialLogo}
          </div>
          <div class="min-w-0">
            <div class="flex items-center flex-wrap gap-1.5">
              <span class="text-xs font-bold">${escapeHtml(meta.name)}</span>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-500/15 text-sky-500 border border-sky-500/25">${escapeHtml(meta.badge)}</span>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-mono ${detected ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/25' : 'bg-slate-500/15 text-slate-400 border border-slate-500/25'}">${detected ? _bi('本机已安装', 'Installed') : _bi('未安装', 'Not Installed')}</span>
            </div>
            <div class="text-[11px] font-mono opacity-70 truncate mt-0.5">
              <span>${_bi('路径:', 'Path:')} ${escapeHtml(meta.configPath)}</span>
              <span class="mx-1.5">·</span>
              <span>${_bi('协议:', 'Format:')} ${escapeHtml(meta.protocol)}</span>
            </div>
          </div>
        </div>
        <div class="flex items-center space-x-3 text-[11px] font-mono flex-shrink-0">
          <span>${_bi('端调用', 'Calls')} <b class="text-emerald-500">${stats.total_calls || 0}</b></span>
          <span class="opacity-30">|</span>
          <span>${_bi('会话', 'Chats')} <b class="text-sky-500">${stats.sessions_count || 0}</b></span>
          <span class="opacity-30">|</span>
          <span>${_bi('内置', 'Built-in')} <b class="text-purple-400">${builtinCount}</b></span>
        </div>
      </div>
    `;
    refreshIcons(strip);
  }

    return { renderEditorDropdownList, renderEditorFilterBar, renderSessionSkillDropdownList, renderSkillEditorMetaStrip };
  }

  global.AnalyticsFiltersView = { createAnalyticsFilterHelpers };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createAnalyticsFilterHelpers };
  }
})(typeof window !== 'undefined' ? window : globalThis);
