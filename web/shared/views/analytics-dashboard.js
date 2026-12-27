// Extracted from web/shared/analytics.js: pagination, assistant sorting, HUD, dashboard, guide & banner renderers.
(function (global) {
  'use strict';

  function createAnalyticsDashboardHelpers(deps) {
    const { getState, _bi, _isZh, escapeHtml, refreshIcons, registerAction, getEditorDisplayName, isEditorDetected, getSessionCardMeta, toggleTopBanner } = deps;

    function renderPaginationBar(containerId, totalItems, currentPage, pageSize, targetTab) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (totalItems <= 0) {
      el.innerHTML = "";
      return;
    }
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const startItem = (safePage - 1) * pageSize + 1;
    const endItem = Math.min(totalItems, safePage * pageSize);

    // Build compact page number list (max 5 visible buttons for dedicated pagination row)
    const pages = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push('...');
      const from = Math.max(2, safePage - 1);
      const to = Math.min(totalPages - 1, safePage + 1);
      for (let i = from; i <= to; i++) pages.push(i);
      if (safePage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }

    const prevAct = safePage > 1 ? registerAction('setPage', { target: targetTab, page: safePage - 1 }) : '';
    const nextAct = safePage < totalPages ? registerAction('setPage', { target: targetTab, page: safePage + 1 }) : '';

    const pageBtns = pages.map(p => {
      if (p === '...') {
        return `<span class="px-1 text-[11px] opacity-55 font-mono select-none">…</span>`;
      }
      const isCur = p === safePage;
      const act = isCur ? '' : registerAction('setPage', { target: targetTab, page: p });
      return `<button type="button" ${act ? `data-oms-action="${act}"` : 'disabled'} class="min-w-[26px] h-6 px-1.5 rounded-lg text-[11px] font-mono transition ${isCur ? 'bg-brand-600 text-white font-bold shadow-sm' : 'border hover:border-emerald-500/45'}" style="${isCur ? '' : 'background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);'}">${p}</button>`;
    }).join("");

    el.innerHTML = `
      <div class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-mono" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);">
        <span class="px-1" title="${_bi(`当前页显示 ${startItem}-${endItem}，共 ${totalItems} 项`, `Showing ${startItem}-${endItem} of ${totalItems} items`)}">${_bi(`第 ${safePage}/${totalPages} 页 · ${startItem}-${endItem}/${totalItems}`, `Page ${safePage}/${totalPages} · ${startItem}-${endItem}/${totalItems}`)}</span>
        <button type="button" ${prevAct ? `data-oms-action="${prevAct}"` : 'disabled'} title="${_bi('上一页', 'Previous page')}" class="h-6 px-2 rounded-lg border transition ${prevAct ? 'hover:border-emerald-500/45 cursor-pointer' : 'opacity-40 cursor-not-allowed'}" style="background: var(--surface-input); border-color: var(--border-subtle); color: var(--ink-primary);">‹</button>
        <div class="inline-flex items-center gap-1">${pageBtns}</div>
        <button type="button" ${nextAct ? `data-oms-action="${nextAct}"` : 'disabled'} title="${_bi('下一页', 'Next page')}" class="h-6 px-2 rounded-lg border transition ${nextAct ? 'hover:border-emerald-500/45 cursor-pointer' : 'opacity-40 cursor-not-allowed'}" style="background: var(--surface-input); border-color: var(--border-subtle); color: var(--ink-primary);">›</button>
      </div>
    `;
  }

    function compareAssistantsByUsageAndPriority(a, b, primaryField = "calls", secondaryField = "sessions") {
    const aPrimary = Number((a && a[primaryField]) || 0);
    const bPrimary = Number((b && b[primaryField]) || 0);
    const aSecondary = Number((a && a[secondaryField]) || 0);
    const bSecondary = Number((b && b[secondaryField]) || 0);
    const aHasUsage = aPrimary > 0 || aSecondary > 0;
    const bHasUsage = bPrimary > 0 || bSecondary > 0;

    if (aHasUsage !== bHasUsage) {
      return Number(bHasUsage) - Number(aHasUsage);
    }
    if (aHasUsage && bHasUsage) {
      if (bPrimary !== aPrimary) return bPrimary - aPrimary;
      if (bSecondary !== aSecondary) return bSecondary - aSecondary;
      const prioDiff = Number((b && b.langPriority) || 0) - Number((a && a.langPriority) || 0);
      if (prioDiff !== 0) return prioDiff;
      const detDiff = Number(Boolean(b && b.detected)) - Number(Boolean(a && a.detected));
      if (detDiff !== 0) return detDiff;
      return String((a && a.en) || (a && a.id) || "").localeCompare(String((b && b.en) || (b && b.id) || ""));
    }
    const detDiff = Number(Boolean(b && b.detected)) - Number(Boolean(a && a.detected));
    if (detDiff !== 0) return detDiff;
    const prioDiff = Number((b && b.langPriority) || 0) - Number((a && a.langPriority) || 0);
    if (prioDiff !== 0) return prioDiff;
    return String((a && a.en) || (a && a.id) || "").localeCompare(String((b && b.en) || (b && b.id) || ""));
  }

    function renderGlobalHUD() {
      const { rawAnalytics, dashboardFocusEditor, detectedEditors, fusedSkillsMap, autoScanConfig } = getState();
    const elUpdated = document.getElementById("analytics-updated-at");
    const elTotal = document.getElementById("stat-analytics-total");
    const elEditors = document.getElementById("stat-analytics-editors");
    const elSkills = document.getElementById("stat-analytics-skills");
    const elSessions = document.getElementById("stat-analytics-sessions");
    const elFocusLabel = document.getElementById("hud-focus-label");
    const elSessionsSub = document.getElementById("hud-sessions-sub");
    const elAutoScanPill = document.getElementById("hud-autoscan-pill");
    const hudLogos = document.getElementById("hud-editor-logos");

    const editorStats = rawAnalytics.editor_stats || {};
    const hasFocus = dashboardFocusEditor && dashboardFocusEditor !== "all";
    const focusedStats = hasFocus ? (editorStats[dashboardFocusEditor] || { total_calls: 0, sessions_count: 0 }) : null;

    if (elUpdated) elUpdated.textContent = rawAnalytics.updated_at || "-";
    if (elTotal) {
      const val = hasFocus ? (focusedStats.total_calls || 0) : (rawAnalytics.total_invocations || 0);
      elTotal.textContent = Number(val).toLocaleString();
    }
    if (elFocusLabel) {
      elFocusLabel.textContent = hasFocus
        ? _bi(`当前焦点: ${getEditorDisplayName(dashboardFocusEditor)}`, `Focus: ${getEditorDisplayName(dashboardFocusEditor)}`)
        : _bi("全部 AI 助手去重汇总", "All AI assistants combined");
    }

    const installedList = (detectedEditors || []).filter(e => e && (e.installed || e.default_enabled));
    const activeEditorCount = installedList.length || Object.keys(editorStats).length || 4;
    if (elEditors) elEditors.textContent = activeEditorCount;

    const totalSessions = hasFocus
      ? Number(focusedStats.sessions_count || 0)
      : (Object.values(editorStats).reduce((acc, st) => acc + Number(st?.sessions_count || 0), 0) || (rawAnalytics.sessions_tree || []).length);
    if (elSessions) elSessions.textContent = totalSessions.toLocaleString();
    if (elSessionsSub) {
      elSessionsSub.textContent = hasFocus
        ? _bi(`${getEditorDisplayName(dashboardFocusEditor)} 会话归档`, `${getEditorDisplayName(dashboardFocusEditor)} chat archive`)
        : _bi("跨助手多轮对话索引", "Cross-assistant conversation index");
    }

    const totalSkillsCount = Object.keys(fusedSkillsMap).length || 0;
    if (elSkills) elSkills.textContent = totalSkillsCount;

    if (elAutoScanPill) {
      const enabled = autoScanConfig && autoScanConfig.enabled !== false;
      const mins = Number((autoScanConfig && autoScanConfig.interval_minutes) || 0);
      elAutoScanPill.textContent = enabled
        ? (mins > 0
            ? _bi(`自动扫描每 ${mins} 分钟 · 点此配置规则`, `Auto-scan every ${mins}m · Configure`)
            : _bi("仅启动自动扫描 · 点此配置规则", "Scan on startup · Configure"))
        : _bi("自动扫描已关闭 · 点此配置规则", "Auto-scan off · Configure");
    }

    if (hudLogos && typeof getEditorLogoSvg === 'function') {
      const langPrio = (id) => (typeof getEditorLanguagePriority === 'function' ? getEditorLanguagePriority(id) : 0);
      const fallbackFeatured = _isZh() ? ["workbuddy", "doubao", "qwenworkcn", "qoder"] : ["claude", "codex", "cursor", "antigravity"];
      const candidateIds = Array.from(new Set([
        ...Object.keys(editorStats),
        ...installedList.map(e => e.id),
        ...fallbackFeatured
      ])).filter(id => id && id !== "vscode");
      const rankedIds = candidateIds.map(id => {
        const st = editorStats[id] || {};
        const meta = typeof getEditorMeta === 'function' ? getEditorMeta(id) : { en: id };
        return {
          id,
          calls: Number(st.total_calls || st.invocations || st.calls || 0),
          sessions: Number(st.sessions_count || 0),
          detected: isEditorDetected(id),
          langPriority: langPrio(id),
          en: meta.en || id
        };
      }).sort((a, b) => compareAssistantsByUsageAndPriority(a, b, "calls", "sessions"))
        .map(item => item.id)
        .slice(0, 4);

      hudLogos.innerHTML = rankedIds.map(id => `
        <div class="w-8 h-8 rounded-lg border flex items-center justify-center hover:border-emerald-500/40 transition" style="background: var(--surface-input); border-color: var(--border-subtle);" title="${escapeHtml(getEditorDisplayName(id))}">${getEditorLogoSvg(id, 'w-6 h-6')}</div>
      `).join("");
    }
  }

    function renderDashboardView() {
      const { rawAnalytics, dashboardFocusEditor, detectedEditors, fusedSkillsMap } = getState();
    const matrixEl = document.getElementById("dashboard-assistant-matrix");
    const focusBadgeEl = document.getElementById("dashboardFocusBadge");
    const focusResetBtn = document.getElementById("dashboardFocusResetBtn");
    const editorStats = rawAnalytics.editor_stats || {};
    const sessionsTree = rawAnalytics.sessions_tree || [];

    const hasFocus = Boolean(dashboardFocusEditor && dashboardFocusEditor !== "all");
    if (focusBadgeEl) {
      focusBadgeEl.textContent = hasFocus
        ? _bi(`当前视角: ${getEditorDisplayName(dashboardFocusEditor)}`, `Focus: ${getEditorDisplayName(dashboardFocusEditor)}`)
        : _bi("全部 AI 助手视角", "All AI Assistants");
    }
    if (focusResetBtn) {
      focusResetBtn.classList.toggle("hidden", !hasFocus);
    }

    if (matrixEl) {
      const candidateIds = Array.from(new Set([
        ...Object.keys(editorStats),
        ...(detectedEditors || []).filter(e => e.installed || e.default_enabled).map(e => e.id),
        ...sessionsTree.map(g => g.editor).filter(Boolean)
      ])).filter(id => id && id !== "vscode");

      const totalCallsAll = candidateIds.reduce((sum, id) => {
        const st = editorStats[id];
        return sum + Number(st?.total_calls || st?.invocations || st?.calls || 0);
      }, 0) || 1;

      const cards = candidateIds.map(id => {
        const st = editorStats[id] || {};
        const calls = Number(st.total_calls || st.invocations || st.calls || 0);
        const sessionsCount = Number(st.sessions_count || sessionsTree.filter(g => g.editor === id).length || 0);
        const installed = isEditorDetected(id);
        const dist = st.skill_distribution || {};
        const topSkills = Object.entries(dist)
          .filter(([name]) => name && name !== "无关联技能")
          .sort((a, b) => b[1] - a[1])
          .slice(0, 2);
        const latestSession = sessionsTree.find(g => g.editor === id);
        const lastTime = latestSession ? (latestSession.formatted_last_time || "-") : "-";
        const meta = typeof getEditorMeta === 'function' ? getEditorMeta(id) : { id, zh: getEditorDisplayName(id), en: id };
        const langPriority = typeof getEditorLanguagePriority === 'function' ? getEditorLanguagePriority(id) : 0;
        return { id, meta, calls, sessions: sessionsCount, sessionsCount, installed, detected: installed, langPriority, en: meta.en || id, topSkills, lastTime };
      }).filter(item => item.installed || item.calls > 0 || item.sessionsCount > 0)
        .sort((a, b) => compareAssistantsByUsageAndPriority(a, b, "calls", "sessions"));

      if (cards.length === 0) {
        matrixEl.innerHTML = `<div class="col-span-full p-6 text-center text-xs opacity-60">${_bi('暂无 AI 助手数据，请点击「立即扫描」发现本机已安装助手与对话记录。', 'No AI assistant data yet. Click "Scan Now" to discover local assistants and chat logs.')}</div>`;
      } else {
        matrixEl.innerHTML = cards.map(item => {
          const isFocused = dashboardFocusEditor === item.id;
          const pct = item.calls > 0 ? Math.max(4, Math.round((item.calls / totalCallsAll) * 100)) : 0;
          const logo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(item.id, "w-7 h-7") : "";
          const actId = registerAction('toggleDashboardFocus', { editor: item.id });
          const primaryName = _isZh() ? item.meta.zh : (item.meta.en || item.meta.zh);
          const subTitle = _isZh()
            ? (item.meta.zh !== item.meta.en ? item.meta.en : (item.meta.vendor || item.id))
            : (item.meta.vendor || item.id);
          const skillsChips = item.topSkills.length > 0
            ? item.topSkills.map(([sName, sCount]) => `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 truncate max-w-[130px]" title="${escapeHtml(sName)}">${escapeHtml(sName)} · ${sCount}</span>`).join("")
            : `<span class="text-[10px] opacity-55 font-mono">${_bi('暂无关联技能调用', 'No skill invocations')}</span>`;

          return `
            <div data-oms-action="${actId}" class="p-3.5 rounded-2xl border cursor-pointer transition space-y-2.5 ${isFocused ? 'border-emerald-500 ring-2 ring-emerald-500/25 shadow-md' : 'border-white/15 hover:border-sky-500/45'}" style="background: var(--surface-subtle);">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center space-x-2.5 min-w-0">
                  <span class="w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0" style="background: var(--surface-card); border-color: var(--border-subtle);">${logo}</span>
                  <div class="min-w-0">
                    <div class="flex items-center space-x-1.5 min-w-0">
                      <span class="text-xs font-bold truncate" style="color: var(--ink-primary);">${escapeHtml(primaryName)}</span>
                      ${isFocused ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500 text-white flex-shrink-0">${_bi('焦点', 'Focus')}</span>` : ''}
                    </div>
                    <div class="text-[10px] opacity-60 truncate font-mono">${escapeHtml(subTitle)}</div>
                  </div>
                </div>
                <span class="px-1.5 py-0.5 rounded-full text-[10px] font-mono flex-shrink-0 ${item.installed ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25' : 'bg-slate-500/15 text-slate-400 border border-slate-500/25'}">${item.installed ? _bi('本机已安装', 'Installed') : _bi('历史记录', 'History')}</span>
              </div>

              <div class="space-y-1">
                <div class="flex items-center justify-between text-[11px] font-mono">
                  <span>${_bi('调用', 'Calls')} <strong class="text-emerald-600 dark:text-emerald-400">${item.calls}</strong> ${_bi('次', '')} (${pct}%)</span>
                  <span class="opacity-75">${_bi('会话', 'Chats')} <strong>${item.sessionsCount}</strong>${_bi(' 条', '')}</span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                  <div class="h-full rounded-full ${isFocused ? 'bg-emerald-500' : 'bg-gradient-to-r from-emerald-500 to-sky-500'}" style="width: ${pct}%"></div>
                </div>
              </div>

              <div class="flex items-center justify-between gap-2 pt-1 border-t" style="border-color: var(--border-subtle);">
                <div class="flex items-center flex-wrap gap-1 min-w-0">${skillsChips}</div>
                <span class="text-[10px] font-mono opacity-55 flex-shrink-0">${escapeHtml(item.lastTime === '-' ? _bi('未活跃', 'Idle') : item.lastTime.slice(5, 16))}</span>
              </div>
            </div>
          `;
        }).join("");
      }
    }

    const topSkillsEl = document.getElementById("dashboard-top-skills");
    const topSkillsSubEl = document.getElementById("dashboard-top-skills-subtitle");
    if (topSkillsSubEl) {
      topSkillsSubEl.textContent = hasFocus
        ? _bi(`${getEditorDisplayName(dashboardFocusEditor)} 高频调用技能排行（点击可查看详情）`, `Top invoked skills in ${getEditorDisplayName(dashboardFocusEditor)} (click for details)`)
        : _bi("按全部 AI 助手跨端实际调用频次降序排列，点击可查看详情", "Ranked by cross-assistant invocation frequency. Click for details.");
    }
    if (topSkillsEl) {
      const sorted = Object.values(fusedSkillsMap)
        .map(s => {
          const countForView = hasFocus ? Number((s.by_editor && s.by_editor[dashboardFocusEditor]) || 0) : Number(s.total_count || 0);
          return { skill: s, countForView };
        })
        .filter(it => it.countForView > 0)
        .sort((a, b) => b.countForView - a.countForView)
        .slice(0, 8);

      if (sorted.length === 0) {
        topSkillsEl.innerHTML = `<div class="p-6 text-center text-xs opacity-60">${hasFocus ? _bi('该 AI 助手暂无关联技能调用记录', 'No skill invocation records for this assistant') : _bi('暂无调用记录，请点击「立即扫描」或前往技能库浏览。', 'No records yet. Click "Scan Now" or browse the Skills Catalog.')}</div>`;
      } else {
        const maxCalls = sorted[0].countForView || 1;
        const dashDomainEnMap = {
          governance: 'Governance & Dev',
          dingtalk: 'DingTalk Collab',
          gstack: 'Engineering Workflow',
          platform: 'Enterprise Platform',
          hardware: 'AI & Peripherals',
          efficiency: 'Office & Diagrams'
        };
        topSkillsEl.innerHTML = sorted.map(({ skill: s, countForView }, idx) => {
          const pct = Math.max(6, Math.round((countForView / maxCalls) * 100));
          const actId = registerAction('openSkill', { name: s.name });
          const dashDomainLabel = _isZh() ? (s.domain_name || s.domain || '') : (dashDomainEnMap[s.domain] || s.domain || 'General');
          return `
            <div data-oms-action="${actId}" class="p-2.5 rounded-xl border border-white/10 hover:border-emerald-500/40 cursor-pointer transition flex items-center justify-between gap-3" style="background: var(--surface-subtle);">
              <div class="flex items-center space-x-2.5 min-w-0 flex-1">
                <span class="w-5 h-5 rounded-md bg-emerald-500/15 text-emerald-500 font-mono text-[11px] font-bold flex items-center justify-center flex-shrink-0">${idx + 1}</span>
                <span class="font-mono font-semibold text-xs truncate">${escapeHtml(s.name)}</span>
                <span class="text-[10px] opacity-60 truncate hidden sm:inline">${escapeHtml(dashDomainLabel)}</span>
              </div>
              <div class="flex items-center space-x-3 flex-shrink-0">
                <div class="w-20 h-1.5 rounded-full bg-slate-500/20 overflow-hidden hidden sm:block">
                  <div class="h-full rounded-full bg-emerald-500" style="width: ${pct}%"></div>
                </div>
                <span class="font-mono text-xs font-bold text-emerald-500 tabular-nums w-14 text-right">${countForView} ${_bi('次', 'x')}</span>
              </div>
            </div>
          `;
        }).join("");
      }
    }

    const recentSessionsEl = document.getElementById("dashboard-recent-sessions");
    const recentSessionsSubEl = document.getElementById("dashboard-recent-sessions-subtitle");
    if (recentSessionsSubEl) {
      recentSessionsSubEl.textContent = hasFocus
        ? _bi(`${getEditorDisplayName(dashboardFocusEditor)} 最近活跃会话`, `Recent active chats in ${getEditorDisplayName(dashboardFocusEditor)}`)
        : _bi("最近活跃的 AI 助手对话记录", "Latest active conversations across AI assistants");
    }
    if (recentSessionsEl) {
      const filteredGroups = hasFocus
        ? sessionsTree.filter(g => g.editor === dashboardFocusEditor)
        : sessionsTree;
      const groups = filteredGroups.slice(0, 5);
      if (groups.length === 0) {
        recentSessionsEl.innerHTML = `<div class="text-xs opacity-60 py-4 text-center">${hasFocus ? _bi('该 AI 助手暂无会话记录', 'No conversations for this assistant') : _bi('暂无最近会话记录', 'No recent conversations')}</div>`;
      } else {
        recentSessionsEl.innerHTML = groups.map(g => {
          const actId = registerAction('openSession', { sessionId: g.session_id });
          const editorName = getEditorDisplayName(g.editor);
          const logo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(g.editor, 'w-4 h-4') : '';
          const { sessionTitle, firstPromptPreview, showSubPreview } = getSessionCardMeta(g);
          const fullTime = String(g.formatted_last_time || '');
          const compactTime = fullTime.length >= 16 ? fullTime.slice(5, 16) : fullTime;
          return `
            <div data-oms-action="${actId}" class="px-3 py-2.5 rounded-xl border border-white/10 hover:border-purple-500/40 cursor-pointer transition space-y-1" style="background: var(--surface-subtle);">
              <!-- Row 1 (2-Layer aligned): Assistant Icon + Session Title | Compact Time + Turns -->
              <div class="flex items-center justify-between gap-2 min-w-0">
                <div class="flex items-center gap-1.5 min-w-0 flex-1">
                  <span class="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 border" style="border-color: var(--border-subtle); background: var(--surface-card);" title="${escapeHtml(editorName)}">${logo}</span>
                  <span class="text-xs font-bold leading-snug truncate" style="color: var(--ink-primary);" title="${escapeHtml(sessionTitle)}">${escapeHtml(sessionTitle)}</span>
                </div>
                <span class="text-[10px] font-mono tabular-nums opacity-70 whitespace-nowrap flex-shrink-0" style="color: var(--ink-secondary);" title="${escapeHtml(fullTime)}">${escapeHtml(compactTime)}${compactTime ? ' · ' : ''}${g.message_count || 0} ${_bi('轮', 'turns')}</span>
              </div>
              <!-- Row 2: First Prompt Preview (hidden when duplicate of title) -->
              ${showSubPreview ? `<p class="text-[11px] truncate opacity-75" style="color: var(--ink-secondary);" title="${escapeHtml(firstPromptPreview)}">${escapeHtml(firstPromptPreview)}</p>` : ''}
            </div>
          `;
        }).join("");
      }
    }
  }

  function renderGuideCards() {
    const isGuided = (typeof localStorage !== 'undefined') && localStorage.getItem('ohmyskills_guided') === 'true';
    const badge = document.getElementById("guide-status-badge");
    if (badge) {
      if (isGuided) {
        badge.className = "px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
        badge.textContent = "已完成新手引导";
      } else {
        badge.className = "px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30";
        badge.textContent = "首次访问优先引导";
      }
    }
    if (typeof window.renderGuideWorkspace === 'function') {
      window.renderGuideWorkspace();
    }
  }

  function renderTopBanner() {
    const { isTopBannerCollapsed } = getState();
    const banner = document.getElementById("ohmyskills-top-banner");
    if (!banner) return;

    // 核心引导提示词：基础快速扫描、启动本地看板服务并引导用户使用
    const topPrompt = "使用 ohmyskills 自检本机环境并扫描已纳管技能，启动本地看板服务并引导我开始使用";

    const isLong = topPrompt.length > 200;
    const previewText = isLong ? topPrompt.slice(0, 200) + '...' : topPrompt;

    if (isTopBannerCollapsed) {
      // 默认折叠：单行紧凑栏
      banner.innerHTML = `
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div class="flex items-center space-x-2.5 min-w-0 flex-1">
            <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-mono font-bold flex-shrink-0 flex items-center space-x-1">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-400"></i>
              <span>OhMySkills 核心推荐</span>
            </span>
            <div class="truncate text-slate-200 font-mono text-xs flex-1 cursor-pointer" data-oms-action="${isLong ? registerAction('openPrompt', { title: 'OhMySkills 核心提示词', text: topPrompt, meta: '推荐意图' }) : registerAction('copy', { text: topPrompt })}" title="${isLong ? '提示词超过200字，点击右侧卡片查看全文' : '点击复制提示词'}">
              <span>${escapeHtml(previewText)}</span>
              ${isLong ? `<span class="text-amber-400 hover:text-amber-300 font-sans ml-1.5 underline text-[11px] font-semibold">[超过200字，点击在右侧查看全文]</span>` : ''}
            </div>
          </div>
          <div class="flex items-center space-x-2 flex-shrink-0">
            <button data-oms-action="${registerAction('copy', { text: topPrompt })}" class="px-2.5 py-1 text-xs rounded bg-brand-600 hover:bg-brand-500 text-white font-mono font-semibold transition flex items-center space-x-1 shadow-sm">
              <i data-lucide="copy" class="w-3 h-3"></i>
              <span>复制提示词</span>
            </button>
            <button data-oms-on-click="switchMainTab('guide')" class="px-2.5 py-1 text-xs rounded bg-dark-950 hover:bg-dark-800 text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 font-medium transition flex items-center space-x-1">
              <i data-lucide="compass" class="w-3 h-3"></i>
              <span>前往完整使用引导 →</span>
            </button>
            <button data-oms-on-click="toggleTopBanner()" class="p-1 rounded hover:bg-dark-800 text-slate-400 hover:text-slate-200 transition" title="展开更多指引">
              <i data-lucide="chevron-down" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      `;
    } else {
      // 展开状态
      banner.innerHTML = `
        <div class="space-y-3 text-xs">
          <div class="flex items-center justify-between border-b border-dark-800 pb-2.5">
            <div class="flex items-center space-x-2">
              <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-mono font-bold flex items-center space-x-1">
                <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-400"></i>
                <span>OhMySkills 核心指引 (展开视图)</span>
              </span>
              <span class="text-slate-400 text-xs">无需记忆技能名，直接向 AI 说出大白话即可触发智能路由</span>
            </div>
            <div class="flex items-center space-x-2">
              <button data-oms-on-click="switchMainTab('guide')" class="px-2.5 py-1 text-xs rounded bg-dark-950 hover:bg-dark-800 text-cyan-300 border border-cyan-500/30 transition flex items-center space-x-1">
                <i data-lucide="compass" class="w-3 h-3"></i>
                <span>查看极简两步使用引导</span>
              </button>
              <button data-oms-on-click="toggleTopBanner()" class="p-1 rounded hover:bg-dark-800 text-slate-400 hover:text-slate-200 transition" title="收起为单行条">
                <i data-lucide="chevron-up" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
          <div class="p-3.5 rounded-lg bg-dark-950 border border-dark-800 flex items-center justify-between gap-3">
            <div class="font-mono text-slate-200 text-xs leading-relaxed flex-1 select-text">
              ${escapeHtml(previewText)}
              ${isLong ? `<button data-oms-action="${registerAction('openPrompt', { title: 'OhMySkills 核心提示词', text: topPrompt, meta: '推荐意图' })}" class="text-amber-400 hover:text-amber-300 font-sans ml-2 underline font-bold">[超过200字，点击在右侧查看全文]</button>` : ''}
            </div>
            <button data-oms-action="${registerAction('copy', { text: topPrompt })}" class="px-3 py-1.5 rounded bg-brand-600 hover:bg-brand-500 text-white font-mono text-xs transition flex items-center space-x-1 flex-shrink-0 font-semibold shadow-sm">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>复制提示词</span>
            </button>
          </div>
        </div>
      `;
    }

    refreshIcons(banner);
  }

    return { renderPaginationBar, compareAssistantsByUsageAndPriority, renderGlobalHUD, renderDashboardView, renderGuideCards, renderTopBanner };
  }

  global.AnalyticsDashboardView = { createAnalyticsDashboardHelpers };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createAnalyticsDashboardHelpers };
  }
})(typeof window !== 'undefined' ? window : globalThis);
