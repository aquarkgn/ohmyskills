/**
 * OhMySkills - Core Local Governance & Analytics Engine
 * Unified 3-Dimension Workbench:
 * 1. Skills Fused Cards (Hover reveals description & sorted prompt call history)
 * 2. Editors Dimension (Built-in skills list, description, and invocation breakdown)
 * 3. Sessions Mode (Triad governance of Editor, Skill, and Invoked Prompt)
 */

const _isZh = () => (typeof I18n === 'undefined' || !I18n.getLang) ? true : I18n.getLang() === 'zh';
const _bi = (zh, en) => _isZh() ? zh : en;

// Toast Notification System
const Toast = {
  show(message, type = 'success', duration = 2500, options = {}) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const normType = String(type || 'success').toLowerCase();
    const styleMap = {
      error: { box: 'border-rose-500/50 text-rose-200', icon: 'alert-circle', iconColor: 'text-rose-400' },
      warn: { box: 'border-amber-500/50 text-amber-200', icon: 'alert-triangle', iconColor: 'text-amber-400' },
      warning: { box: 'border-amber-500/50 text-amber-200', icon: 'alert-triangle', iconColor: 'text-amber-400' },
      info: { box: 'border-sky-500/50 text-sky-200', icon: 'info', iconColor: 'text-sky-400' },
      success: { box: 'border-emerald-500/50 text-emerald-200', icon: 'check-circle', iconColor: 'text-emerald-400' }
    };
    const st = styleMap[normType] || styleMap.success;
    toast.className = `pointer-events-auto flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-medium border shadow-2xl backdrop-blur-md transition-all duration-300 transform translate-y-2 opacity-0 bg-dark-900/95 ${st.box}`;
    toast.innerHTML = `<i data-lucide="${st.icon}" class="w-4 h-4 ${st.iconColor} flex-shrink-0"></i><span class="min-w-0"></span>`;
    const span = toast.querySelector('span');
    if (span) span.textContent = String(message || '');
    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      toast.classList.add('opacity-0', 'translate-x-4');
      setTimeout(() => toast.remove(), 300);
    };
    if (options && options.actionLabel && typeof options.onAction === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.textContent = String(options.actionLabel);
      actionBtn.className = 'ml-1 px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white border border-white/20 text-[11px] font-mono font-semibold whitespace-nowrap transition flex-shrink-0';
      actionBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        options.onAction();
        dismiss();
      });
      toast.appendChild(actionBtn);
    }
    container.appendChild(toast);
    refreshIcons(toast);
    requestAnimationFrame(() => toast.classList.remove('translate-y-2', 'opacity-0'));
    setTimeout(dismiss, duration);
  },
  _fallbackCopyText(clean) {
    const textarea = document.createElement("textarea");
    textarea.value = clean;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  },
  copyText(text, onSuccess, onError) {
    const clean = String(text || "").trim();
    if (!clean) {
      if (typeof onError === 'function') onError();
      return;
    }
    const finishSuccess = () => {
      if (typeof onSuccess === 'function') onSuccess(clean);
    };
    const fallback = () => {
      if (this._fallbackCopyText(clean)) {
        finishSuccess();
      } else if (typeof onError === 'function') {
        onError();
      }
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(clean).then(finishSuccess).catch(fallback);
    } else {
      fallback();
    }
  },
  copy(text, markGuided = false) {
    if (!text) return;
    const clean = String(text).trim();
    const markOnboardingDone = () => {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ohmyskills_guided', 'true');
        const badge = document.getElementById("guide-status-badge");
        if (badge) {
          badge.className = "px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
          badge.textContent = _bi("已完成新手引导", "Onboarding Complete");
        }
      }
    };

    this.copyText(
      clean,
      () => {
        const snippet = clean.slice(0, 36) + (clean.length > 36 ? '...' : '');
        Toast.show(_bi(`已复制提示词: ${snippet}`, `Copied prompt: ${snippet}`));
        if (markGuided) markOnboardingDone();
      },
      () => {
        Toast.show(_bi('复制失败，请手动选择内容', 'Copy failed, please select text manually'), 'warn');
      }
    );
  }
};

function refreshIcons(rootEl) {
  if (typeof window === 'undefined' || !window.lucide) return;
  try {
    if (rootEl && rootEl.nodeType === 1) {
      window.lucide.createIcons({ root: rootEl });
    } else {
      window.lucide.createIcons();
    }
  } catch (e) {
    window.lucide.createIcons();
  }
}

const AnalyticsEngine = (() => {
  // Raw Data State
  let rawRegistry = { total: 0, skills: {}, domains: {} };
  let rawAnalytics = { updated_at: "-", total_invocations: 0, skills_summary: {}, editor_stats: {}, recent_invocations: [] };
  let rawHistory = { records: {} };
  let jumpCapabilities = null;

  // Fused Skills Map: skillName -> FusedSkill
  let fusedSkillsMap = {};

  // Tab & Filter States
  let currentTab = "skills"; // "dashboard" | "skills" | "sessions" | "scans" | "guide" | "faq"
  let dashboardFocusEditor = "all";
  
  // Tab 1 (Skills + Unified Editor Recognition) States
  let currentDomain = "all";
  let skillTypeFilter = "all"; // "all" | "builtin" | "custom"
  let skillEditorFilter = "all"; // "all" | "antigravity" | "claude" | "codex" | ...
  let aiDropdownOpen = false;
  let aiDropdownQuery = "";
  let aiDropdownTab = "all"; // "all" | "detected" | "global" | "cn"
  let showMoreSkillEditors = false;
  let skillSearch = "";
  let skillSort = "calls_desc"; // "calls_desc" | "last_used" | "name_asc"
  let skillsPage = 1;
  const skillsPageSize = 24;

  // Tab 3 (Sessions) States
  let sessionEditor = "all";
  let sessionDropdownOpen = false;
  let sessionDropdownQuery = "";
  let sessionDropdownTab = "all";
  let sessionSkill = "all";
  let sessionSkillDropdownOpen = false;
  let sessionSkillDropdownQuery = "";
  let sessionSkillOptions = [];
  let sessionSearch = "";
  let sessionViewMode = "tree"; // 统一为结构化会话列表视图
  let sessionSortBy = "time_desc"; // "time_desc" | "time_asc" | "turns_desc" | "skills_desc" | "prompt_len_desc" | "response_len_desc"
  let sessionAssocFilter = "all"; // "all" | "associated" | "unassociated"
  let sessionOnlyHasResponse = false;
  let sessionExpandedSet = new Set();
  let sessionsPage = 1;
  const sessionsPageSize = 20;

  // Fallback skill metadata registry for editor-only or stats-only skills
  const _skillFallbackStore = new Map();

  function scrollWorkspaceTop() {
    const scroller = document.querySelector('.scroll-contain');
    if (scroller && typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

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

  // Safe action payload registry (avoids inline onclick string interpolation bugs)
  const _actionStore = new Map();
  let _actionSeq = 0;

  function registerAction(type, payload) {
    if (_actionStore.size >= 4000) {
      let removeCount = 1000;
      for (const k of _actionStore.keys()) {
        _actionStore.delete(k);
        if (--removeCount <= 0) break;
      }
    }
    const id = `act_${++_actionSeq}`;
    _actionStore.set(id, { type, payload });
    return id;
  }

  if (typeof document !== 'undefined' && !document.__omsActionBound) {
    document.__omsActionBound = true;
    document.addEventListener('click', (e) => {
      const target = e.target && e.target.closest ? e.target.closest('[data-oms-action]') : null;
      if (!target) return;
      if (target.dataset.omsStop === '1') {
        e.stopPropagation();
      }
      const entry = _actionStore.get(target.dataset.omsAction);
      if (!entry) return;
      const { type, payload } = entry;
      if (type === 'copy') {
        Toast.copy(payload.text);
      } else if (type === 'openPrompt') {
        openPromptInspector(payload.title, payload.text, payload.meta);
      } else if (type === 'openResponse') {
        openResponseInspector(payload.title, payload.text, payload.meta, payload.options || {});
      } else if (type === 'openTurn') {
        openSessionTurnInspector(payload.sessionId, payload.turnIndex);
      } else if (type === 'openSkill') {
        openSkillInspector(payload.name, payload.fallback || null);
      } else if (type === 'openSession') {
        AnalyticsEngine.openSessionPage(payload.sessionId);
      } else if (type === 'openSessionInApp') {
        openSessionInOriginalApp(payload.editor, payload.sessionId, payload.target || '', payload.sourceApp || '');
      } else if (type === 'filterSkill') {
        AnalyticsEngine.setSessionSkillFilter(payload.skill);
      } else if (type === 'jumpToSkill') {
        jumpToSkillInCatalog(payload.skill);
      } else if (type === 'toggleContent') {
        AnalyticsEngine.toggleContentExpansion(payload.containerId, payload.btnId, payload.totalLen, payload.label, Boolean(payload.expandOnly));
      } else if (type === 'setPage') {
        if (payload.target === 'skills') {
          skillsPage = payload.page;
          renderSkillsFusedCards();
        } else if (payload.target === 'sessions') {
          sessionsPage = payload.page;
          renderSessionsView();
        } else if (payload.target === 'scans') {
          window._scansPage = payload.page;
          if (typeof window.renderScanHistoryView === 'function') window.renderScanHistoryView();
        }
        scrollWorkspaceTop();
      } else if (type === 'selectSkillEditor') {
        e.__omsDropdownHandled = true;
        skillEditorFilter = payload.editor || "all";
        aiDropdownOpen = false;
        skillsPage = 1;
        renderSkillsFusedCards();
      } else if (type === 'toggleAiDropdown') {
        e.__omsDropdownHandled = true;
        aiDropdownOpen = !aiDropdownOpen;
        renderSkillEditorFilterBar();
        if (aiDropdownOpen) {
          setTimeout(() => {
            const inp = document.getElementById("aiAssistantSearchInput");
            if (inp) inp.focus();
          }, 20);
        }
      } else if (type === 'setAiDropdownTab') {
        e.__omsDropdownHandled = true;
        aiDropdownTab = payload.tab || "all";
        renderAiDropdownList();
      } else if (type === 'selectSessionEditor') {
        e.__omsDropdownHandled = true;
        sessionEditor = payload.editor || "all";
        sessionDropdownOpen = false;
        sessionsPage = 1;
        renderSessionsView();
      } else if (type === 'toggleSessionDropdown') {
        e.__omsDropdownHandled = true;
        sessionDropdownOpen = !sessionDropdownOpen;
        if (sessionDropdownOpen && sessionSkillDropdownOpen) {
          sessionSkillDropdownOpen = false;
          renderSessionSkillFilterBar();
        }
        renderSessionEditorFilterBar();
        if (sessionDropdownOpen) {
          setTimeout(() => {
            const inp = document.getElementById("sessionAssistantSearchInput");
            if (inp) inp.focus();
          }, 20);
        }
      } else if (type === 'setSessionDropdownTab') {
        e.__omsDropdownHandled = true;
        sessionDropdownTab = payload.tab || "all";
        renderSessionDropdownList();
      } else if (type === 'toggleSessionSkillDropdown') {
        e.__omsDropdownHandled = true;
        sessionSkillDropdownOpen = !sessionSkillDropdownOpen;
        if (sessionSkillDropdownOpen && sessionDropdownOpen) {
          sessionDropdownOpen = false;
          renderSessionEditorFilterBar();
        }
        renderSessionSkillFilterBar();
        if (sessionSkillDropdownOpen) {
          setTimeout(() => {
            const inp = document.getElementById("sessionSkillSearchInput");
            if (inp) inp.focus();
          }, 20);
        }
      } else if (type === 'selectSessionSkill') {
        e.__omsDropdownHandled = true;
        sessionSkillDropdownOpen = false;
        sessionSkillDropdownQuery = "";
        setSessionSkillFilter(payload.skill || "all");
      } else if (type === 'toggleMoreSkillEditors') {
        showMoreSkillEditors = !showMoreSkillEditors;
        renderSkillEditorFilterBar();
      } else if (type === 'toggleDashboardFocus') {
        const nextFocus = payload.editor || "all";
        setDashboardFocusEditor(dashboardFocusEditor === nextFocus ? "all" : nextFocus);
      } else if (type === 'selectEditorSubnav') {
        skillEditorFilter = payload.editor || "all";
        skillsPage = 1;
        if (typeof selectSidebarNav === 'function' && currentTab !== 'skills') {
          selectSidebarNav('skills');
        } else {
          renderSkillsFusedCards();
        }
      }
    });
  }

  function sanitizePromptText(str) {
    if (!str || typeof str !== 'string') return "";
    let out = str
      .replace(/<task-notification>[\s\S]*?<\/task-notification>/gi, '')
      .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, '')
      .replace(/<voice_instructions>[\s\S]*?<\/voice_instructions>/gi, '')
      .replace(/<tool-use-id>[\s\S]*?<\/tool-use-id>/gi, '')
      .replace(/<task-id>[\s\S]*?<\/task-id>/gi, '');
    const talkerMatch = out.match(/<talker_agent_context>([\s\S]*?)<\/talker_agent_context>/i);
    if (talkerMatch) {
      const userLine = talkerMatch[1].split(/\r?\n/).find(l => l.includes('user:'));
      if (userLine) {
        const after = userLine.slice(userLine.indexOf('user:') + 5).trim().replace(/^"|"$/g, '').trim();
        out = out.replace(/<talker_agent_context>[\s\S]*?<\/talker_agent_context>/gi, after);
      } else {
        out = out.replace(/<talker_agent_context>[\s\S]*?<\/talker_agent_context>/gi, '');
      }
    }
    return out
      .replace(/^(?:@(?:image|share-html|file)#\S+\s*|@skill:\S+\s*)+/i, '')
      .trim();
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeQuotes(str) {
    if (!str) return "";
    return String(str)
      .replace(/\\/g, "\\x5c")
      .replace(/'/g, "\\x27")
      .replace(/"/g, "\\x22")
      .replace(/</g, "\\x3c")
      .replace(/>/g, "\\x3e")
      .replace(/&/g, "\\x26")
      .replace(/\r/g, " ")
      .replace(/\n/g, " ");
  }

  function pathBasename(path, fallback = "") {
    return String(path || "").split(/[\\/]/).filter(Boolean).pop() || fallback;
  }

  function tokenizeSearchQuery(query) {
    const clean = String(query || "").trim().toLowerCase();
    if (!clean) return [];
    const baseTokens = clean.split(/[\s,，、/|;:]+/).filter(Boolean);
    const tokens = [];
    for (const tok of baseTokens) {
      if (!tokens.includes(tok)) tokens.push(tok);
      // Split mixed CJK/ASCII boundaries e.g. "workbuddy技能" -> ["workbuddy", "技能"]
      const subParts = tok.match(/[a-z0-9._-]+|[\u4e00-\u9fff]+/g);
      if (subParts && subParts.length > 1) {
        for (const sp of subParts) {
          if (sp.length >= 1 && !tokens.includes(sp)) tokens.push(sp);
        }
      }
      // Split long CJK chunks (> 4 chars) into overlapping bigrams for fuzzy match
      if (/^[\u4e00-\u9fff]+$/.test(tok) && tok.length > 4) {
        for (let i = 0; i <= tok.length - 2; i += 2) {
          const bg = tok.slice(i, i + 2);
          if (!tokens.includes(bg)) tokens.push(bg);
        }
      }
    }
    return tokens.slice(0, 12);
  }

  function isFuzzySubsequence(needle, haystack) {
    if (!needle || !haystack || needle.length < 2) return false;
    let ni = 0;
    for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
      if (haystack[hi] === needle[ni]) ni++;
    }
    return ni === needle.length;
  }

  function scoreFieldTokens(text, tokens, exactWeight, tokenWeight, fuzzyWeight = 0) {
    if (!text || tokens.length === 0) return 0;
    const lower = String(text).toLowerCase();
    const joined = tokens.join(" ");
    let score = 0;
    if (lower === joined) score += exactWeight * 1.5;
    else if (lower.startsWith(joined)) score += exactWeight * 1.2;
    else if (lower.includes(joined)) score += exactWeight;

    let hitCount = 0;
    for (const t of tokens) {
      if (lower.includes(t)) {
        hitCount++;
        score += tokenWeight;
      } else if (fuzzyWeight > 0 && t.length >= 3 && isFuzzySubsequence(t, lower)) {
        hitCount += 0.5;
        score += fuzzyWeight;
      }
    }
    if (tokens.length > 1 && hitCount >= tokens.length) {
      score += tokenWeight * 1.5;
    }
    return score;
  }

  function highlightKeywords(text, searchStr) {
    if (!text) return "";
    const raw = String(text);
    if (!searchStr || !searchStr.trim()) return escapeHtml(raw);
    const words = tokenizeSearchQuery(searchStr);
    if (words.length === 0) return escapeHtml(raw);
    const pattern = words
      .sort((a, b) => b.length - a.length)
      .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');
    const reg = new RegExp(`(${pattern})`, 'gi');
    let out = "";
    let lastIndex = 0;
    let m;
    while ((m = reg.exec(raw)) !== null) {
      if (m.index > lastIndex) {
        out += escapeHtml(raw.slice(lastIndex, m.index));
      }
      out += `<mark class="bg-amber-400/45 text-amber-950 dark:text-amber-100 px-0.5 rounded font-semibold">${escapeHtml(m[0])}</mark>`;
      lastIndex = m.index + m[0].length;
      if (m[0].length === 0) reg.lastIndex++;
    }
    if (lastIndex < raw.length) {
      out += escapeHtml(raw.slice(lastIndex));
    }
    return out;
  }

  function highlightSearchMatch(text, searchStr) {
    if (!text) return "";
    const raw = String(text);
    const maxPreviewLen = 800;
    const clipped = raw.length > maxPreviewLen ? `${raw.slice(0, maxPreviewLen)}...` : raw;
    return highlightKeywords(clipped, searchStr);
  }

  /**
   * Safe, zero-dependency Markdown Formatter with Table, Code Blocks, Headings & Keywords Highlighting
   */
  function renderMarkdown(content, searchStr = "") {
    if (!content) return "";
    let text = String(content);

    // 1. Code blocks protection
    const codeBlocks = [];
    text = text.replace(/```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g, (match, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push({ lang, code });
      return `___CODE_BLOCK_${idx}___`;
    });

    // 2. Inline code protection
    const inlineCodes = [];
    text = text.replace(/`([^`\n]+)`/g, (match, code) => {
      const idx = inlineCodes.length;
      inlineCodes.push(code);
      return `___INLINE_CODE_${idx}___`;
    });

    // Escape HTML in prose
    text = escapeHtml(text);
    // Restore safe <br>
    text = text.replace(/&lt;br\s*\/?&gt;/gi, "<br/>");

    // 3. Process Markdown Tables
    const lines = text.split(/\r?\n/);
    const outLines = [];
    let inTable = false;
    let tableLines = [];

    function flushTable() {
      if (tableLines.length < 2) {
        outLines.push(...tableLines);
        tableLines = [];
        inTable = false;
        return;
      }
      const headerLine = tableLines[0].trim();
      const sepLine = tableLines[1].trim();
      if (!sepLine.includes("-") || !sepLine.includes("|")) {
        outLines.push(...tableLines);
        tableLines = [];
        inTable = false;
        return;
      }
      const headers = headerLine.split("|").map(s => s.trim()).filter((s, idx, arr) => !(idx === 0 && s === "") && !(idx === arr.length - 1 && s === ""));
      const dataRows = tableLines.slice(2).map(row => {
        return row.split("|").map(s => s.trim()).filter((s, idx, arr) => !(idx === 0 && s === "") && !(idx === arr.length - 1 && s === ""));
      });

      let tableHtml = `<div class="overflow-x-auto my-2.5 rounded-lg border border-slate-700/60 shadow-inner bg-dark-950/40"><table class="min-w-full divide-y divide-slate-700/60 text-xs text-left">`;
      tableHtml += `<thead class="bg-dark-950/90 text-slate-200 font-bold"><tr>`;
      headers.forEach(h => {
        tableHtml += `<th class="px-3 py-2 border-r border-slate-800 last:border-r-0 whitespace-nowrap">${h}</th>`;
      });
      tableHtml += `</tr></thead>`;
      tableHtml += `<tbody class="divide-y divide-slate-800/60 bg-dark-900/60 text-slate-200">`;
      dataRows.forEach(row => {
        tableHtml += `<tr class="hover:bg-dark-850/80 transition-colors">`;
        for (let i = 0; i < headers.length; i++) {
          const cell = row[i] !== undefined ? row[i] : "";
          tableHtml += `<td class="px-3 py-2 border-r border-slate-800/60 last:border-r-0 leading-relaxed align-top">${cell}</td>`;
        }
        tableHtml += `</tr>`;
      });
      tableHtml += `</tbody></table></div>`;
      outLines.push(tableHtml);
      tableLines = [];
      inTable = false;
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (trimmed.startsWith("|") && (trimmed.endsWith("|") || trimmed.includes("|"))) {
        inTable = true;
        tableLines.push(trimmed);
      } else {
        if (inTable) flushTable();
        outLines.push(line);
      }
    }
    if (inTable) flushTable();

    // 4. Headings & Lists line-by-line
    const parsedLines = [];
    let inUl = false;
    let inOl = false;

    for (let line of outLines) {
      if (line.startsWith("<div class=\"overflow-x-auto")) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(line);
        continue;
      }

      const trimmed = line.trim();

      // Horizontal rule
      if (/^([-*_])\1{2,}$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(`<hr class="my-2.5 border-dark-800/80" />`);
        continue;
      }

      // Headings
      if (/^#### (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^#### (.*)$/, `<h4 class="text-xs font-semibold text-slate-200 mt-2.5 mb-1">$1</h4>`));
        continue;
      }
      if (/^### (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^### (.*)$/, `<h3 class="text-xs font-bold text-cyan-300 mt-3 mb-1.5 flex items-center space-x-1.5"><span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span><span>$1</span></h3>`));
        continue;
      }
      if (/^## (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^## (.*)$/, `<h2 class="text-sm font-bold text-white mt-3.5 mb-2 pb-1 border-b border-dark-800 flex items-center space-x-2"><span class="w-2 h-2 rounded-full bg-brand-400"></span><span>$1</span></h2>`));
        continue;
      }
      if (/^# (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^# (.*)$/, `<h1 class="text-base font-bold text-white mt-4 mb-2 pb-1 border-b border-dark-800">$1</h1>`));
        continue;
      }

      // Blockquote
      if (/^> (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^> (.*)$/, `<blockquote class="border-l-2 border-brand-500 bg-brand-500/5 px-3 py-1.5 my-1.5 rounded-r text-slate-300 text-xs">$1</blockquote>`));
        continue;
      }

      // Ordered list: 1. Item
      const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (olMatch) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (!inOl) { parsedLines.push(`<ol class="my-1.5 space-y-1 pl-1">`); inOl = true; }
        parsedLines.push(`<li class="flex items-start space-x-1.5 text-xs text-slate-200"><span class="text-brand-400 font-mono font-bold flex-shrink-0 text-[11px]">${olMatch[1]}.</span><span>${olMatch[2]}</span></li>`);
        continue;
      }

      // Unordered list: - Item or * Item
      const ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
      if (ulMatch) {
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        if (!inUl) { parsedLines.push(`<ul class="my-1.5 space-y-1 pl-1">`); inUl = true; }
        parsedLines.push(`<li class="flex items-start space-x-2 text-xs text-slate-200"><span class="w-1.5 h-1.5 rounded-full bg-cyan-400 mt-1.5 flex-shrink-0"></span><span>${ulMatch[1]}</span></li>`);
        continue;
      }

      if (inUl) { parsedLines.push("</ul>"); inUl = false; }
      if (inOl) { parsedLines.push("</ol>"); inOl = false; }

      if (trimmed === "") {
        parsedLines.push(`<div class="h-1.5"></div>`);
      } else {
        parsedLines.push(`<p class="leading-relaxed my-0.5">${line}</p>`);
      }
    }
    if (inUl) parsedLines.push("</ul>");
    if (inOl) parsedLines.push("</ol>");

    text = parsedLines.join("\n");

    // 5. Inline bold / italic / links
    text = text.replace(/\*\*([^*]+)\*\*/g, `<strong class="font-bold text-white">$1</strong>`);
    text = text.replace(/\*([^*]+)\*/g, `<em class="italic text-slate-300">$1</em>`);
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, title, url) => {
      const safeUrl = escapeHtml(url);
      if (/^(https?:\/\/|\/|#|file:\/\/)/.test(url)) {
        return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-cyan-400 hover:text-cyan-300 underline font-mono text-[11px] break-all">${title}</a>`;
      }
      return title;
    });

    // 6. Restore inline code
    inlineCodes.forEach((code, idx) => {
      text = text.replace(new RegExp(`___INLINE_CODE_${idx}___`, "g"), `<code class="px-1.5 py-0.5 rounded bg-dark-950 text-cyan-300 font-mono text-[11px] border border-cyan-500/25">${escapeHtml(code)}</code>`);
    });

    // 7. Restore code blocks
    codeBlocks.forEach((block, idx) => {
      const langBadge = block.lang ? `<div class="text-[10px] text-slate-500 font-mono mb-1 uppercase font-semibold">${escapeHtml(block.lang)}</div>` : "";
      text = text.replace(new RegExp(`___CODE_BLOCK_${idx}___`, "g"), `<div class="my-2"><pre class="bg-dark-950 p-3 rounded-lg border border-dark-800 overflow-x-auto text-xs font-mono text-emerald-300 select-text leading-relaxed">${langBadge}<code>${escapeHtml(block.code)}</code></pre></div>`);
    });

    // 8. Highlight keywords safely outside tags
    if (searchStr && searchStr.trim()) {
      const words = searchStr.trim().toLowerCase().split(/\s+/).filter(Boolean);
      if (words.length > 0) {
        const parts = text.split(/(<[^>]+>)/g);
        for (let i = 0; i < parts.length; i++) {
          if (!parts[i].startsWith("<")) {
            words.forEach(w => {
              const safe = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
              const reg = new RegExp(`(${safe})`, "gi");
              parts[i] = parts[i].replace(reg, `<mark class="bg-amber-400/40 text-amber-200 px-0.5 rounded font-semibold">$1</mark>`);
            });
          }
        }
        text = parts.join("");
      }
    }

    return text;
  }

  let collapsibleUid = 0;
  function isContentLong(rawText) {
    if (!rawText) return false;
    const trimmed = String(rawText).trim();
    if (trimmed.length > 120) return true;
    const lines = trimmed.split(/\r?\n/).filter(Boolean);
    if (lines.length >= 3) return true;
    if (trimmed.includes("| ---") || trimmed.includes("```")) return true;
    return false;
  }

  function renderPreviewSnippet(rawText, renderedHtml, clampClass = "collapsible-3lines") {
    const trimmed = (rawText || "").trim();
    if (!trimmed) return "";
    if (!isContentLong(trimmed)) {
      return `<div class="formatted-markdown select-text leading-snug">${renderedHtml}</div>`;
    }
    return `
      <div class="${clampClass} formatted-markdown leading-snug">
        ${renderedHtml}
        <div class="fade-overlay"></div>
      </div>
    `;
  }

  function renderCollapsibleBox(rawText, renderedHtml, label = "完整内容", compact = false) {
    const rawLen = (rawText || "").trim().length;
    if (!isContentLong(rawText)) {
      return `<div class="formatted-markdown select-text leading-snug">${renderedHtml}</div>`;
    }

    collapsibleUid++;
    const containerId = `collapsible-cnt-${collapsibleUid}`;
    const btnId = `collapsible-btn-${collapsibleUid}`;
    const clampClass = compact ? "collapsible-4lines" : "collapsible-3lines";
    const btnCls = compact
      ? "inline-flex items-center space-x-1 px-2 py-0.5 rounded-md border text-[10px] font-mono transition opacity-85 hover:opacity-100 mt-1"
      : "w-full py-1.5 px-3 rounded-lg bg-dark-950/70 hover:bg-dark-850/90 border border-dark-800/80 hover:border-slate-700 text-slate-400 hover:text-white text-xs font-mono transition flex items-center justify-center space-x-1.5 mt-1 shadow-sm group";

    return `
      <div class="relative">
        <div id="${containerId}" data-oms-action="${registerAction('toggleContent', { containerId, btnId, totalLen: rawLen, label, expandOnly: true, clampClass })}" data-oms-stop="1" title="点击展开${label}" class="${clampClass} formatted-markdown select-text leading-snug cursor-pointer">
          ${renderedHtml}
          <div class="fade-overlay"></div>
        </div>
        <div class="${compact ? 'flex justify-end' : ''}">
          <button id="${btnId}" data-oms-action="${registerAction('toggleContent', { containerId, btnId, totalLen: rawLen, label, expandOnly: false, clampClass })}" data-oms-stop="1" class="${btnCls}" style="${compact ? 'background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);' : ''}">
            <span class="group-hover:text-cyan-300">${compact ? `展开${label} · ${rawLen}字` : `显示更多 (展开${label} · ${rawLen} 字)`}</span>
            <i data-lucide="chevron-down" class="w-3 h-3 text-slate-500 group-hover:text-cyan-300 transition-transform"></i>
          </button>
        </div>
      </div>
    `;
  }

  function toggleContentExpansion(containerId, btnId, totalLen, label = "完整内容", expandOnly = false, clampClass = "collapsible-3lines") {
    const container = document.getElementById(containerId);
    const btn = document.getElementById(btnId);
    if (!container || !btn) return;
    const activeClamp = container.classList.contains("collapsible-4lines")
      ? "collapsible-4lines"
      : (container.classList.contains("collapsible-3lines") ? "collapsible-3lines" : clampClass);
    const isCollapsed = container.classList.contains("collapsible-3lines") || container.classList.contains("collapsible-4lines");
    if (expandOnly && !isCollapsed) return;
    const isCompact = activeClamp === "collapsible-4lines";
    if (isCollapsed) {
      container.classList.remove("collapsible-3lines", "collapsible-4lines", "cursor-pointer");
      container.removeAttribute("title");
      const overlay = container.querySelector(".fade-overlay");
      if (overlay) overlay.classList.add("hidden");
      btn.innerHTML = `<span class="text-cyan-500 dark:text-cyan-300 font-semibold">${isCompact ? '收起' : '收起内容'}</span><i data-lucide="chevron-up" class="w-3 h-3 ml-0.5 text-cyan-500 dark:text-cyan-400"></i>`;
      btn.classList.add("border-cyan-500/40");
    } else {
      container.classList.add(activeClamp, "cursor-pointer");
      container.setAttribute("title", `点击展开${label}`);
      const overlay = container.querySelector(".fade-overlay");
      if (overlay) overlay.classList.remove("hidden");
      btn.innerHTML = `<span class="group-hover:text-cyan-300">${isCompact ? `展开${label} · ${totalLen}字` : `显示更多 (展开${label} · ${totalLen} 字)`}</span><i data-lucide="chevron-down" class="w-3 h-3 ml-0.5 text-slate-500 group-hover:text-cyan-300"></i>`;
      btn.classList.remove("border-cyan-500/40");
    }
    refreshIcons(btn);
  }

  // Editor Meta Definitions
  const EDITORS_META = {
    antigravity: {
      id: "antigravity",
      name: "Google Antigravity",
      badge: "AGY Native",
      color: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
      accent: "indigo",
      configPath: "~/.gemini/antigravity/brain/*/transcript.jsonl",
      protocol: "Agent Skills (SKILL.md) / Multi-Agent / Sidecars",
      desc: "Google DeepMind 开发的智能体原生开发环境，支持多 Agent 编排与离线技能自动装配。"
    },
    claude: {
      id: "claude",
      name: "Claude Code / Desktop",
      badge: "Anthropic Claude",
      color: "bg-purple-500/20 text-purple-300 border-purple-500/30",
      accent: "purple",
      configPath: "~/.claude/projects/*/*.jsonl",
      protocol: "Agent Skills (SKILL.md) / Subagent Workflows / MCP",
      desc: "Anthropic 官方编码 Agent，深度集成 MCP 协议与项目级 SKILL.md 场景化技能。"
    },
    codex: {
      id: "codex",
      name: "OpenAI Codex",
      badge: "OpenAI Codex",
      color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
      accent: "cyan",
      configPath: "~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl",
      protocol: "Codex Skills / CLI Terminal / Agent Execution",
      desc: "OpenAI 高度优化的代码智能体执行器，具备完善的会话增量记忆与技能调度引擎。"
    },
    qoder: {
      id: "qoder",
      name: "Qoder 国际版",
      badge: "Qoder",
      color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
      accent: "emerald",
      configPath: "~/.qoder/skills",
      protocol: "Qoder Global Skills / Workspace Agent",
      desc: "Alibaba Qoder 国际版 AI 编程助手，支持标准 SKILL.md 技能装配与任务执行。"
    },
    "qoder-cn": {
      id: "qoder-cn",
      name: "Qoder 国内版",
      badge: "Qoder CN",
      color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
      accent: "emerald",
      configPath: "~/.qoder-cn/skill-usage.json",
      protocol: "Qoder Enterprise Skills / Workspace Agent",
      desc: "国内企业级 AI 编码助手，原生纳管本地技能调用并提供高效的任务执行记录。"
    }
  };

  /**
   * Resolve tab identifier from window location hash
   */
  function getTabFromHash() {
    if (typeof window === 'undefined' || !window.location) return null;
    const hash = (window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
    if (!hash) return null;
    const validTabs = ["dashboard", "guide", "skills", "sessions", "scans", "faq", "about"];
    if (validTabs.includes(hash)) return hash;
    if (hash === 'editors' || hash === 'explore-registries' || hash === 'registries' || hash === 'explore') return 'skills';
    return null;
  }

  /**
   * Main Initialization & Data Loading
   */
  async function fetchJsonWithLocalFallback(name) {
    const direct = await fetch(name).catch(() => null);
    if (direct && direct.ok) return direct.json();
    const api = await fetch(`http://127.0.0.1:39091/${name}`).catch(() => null);
    if (api && api.ok) return api.json();
    return null;
  }

  let detectedEditors = [];
  let scanHistory = [];
  let autoScanConfig = {
    enabled: true,
    scan_on_startup: true,
    interval_minutes: 60,
    last_auto_scan_at: null
  };
  let scanRulesConfig = null;
  let _autoScanTimer = null;
  let _autoScanBootTriggered = false;

  function applyWorkbenchPayload(payload) {
    if (!payload) return false;
    if (payload.registry) rawRegistry = payload.registry;
    if (payload.analytics) rawAnalytics = payload.analytics;
    if (payload.history) rawHistory = payload.history;
    if (Array.isArray(payload.detected_editors)) detectedEditors = payload.detected_editors;
    if (Array.isArray(payload.scan_history)) scanHistory = payload.scan_history;
    if (payload.auto_scan_config) autoScanConfig = payload.auto_scan_config;
    if (payload.scan_rules_config) scanRulesConfig = payload.scan_rules_config;
    return true;
  }

  function restartAutoScanTimer() {
    if (_autoScanTimer) {
      clearInterval(_autoScanTimer);
      _autoScanTimer = null;
    }
    if (!autoScanConfig || !autoScanConfig.enabled) return;
    const mins = Number(autoScanConfig.interval_minutes || 0);
    if (mins <= 0) return;
    if (typeof EngineBridge === 'undefined' || !EngineBridge.isNative()) return;

    _autoScanTimer = setInterval(async () => {
      try {
        await refreshViaScan('scheduled');
      } catch (err) {
        console.warn('[AutoScan] Scheduled scan skipped:', err);
      }
    }, mins * 60 * 1000);
  }

  function scheduleStartupAutoScan() {
    if (_autoScanBootTriggered) return;
    _autoScanBootTriggered = true;
    restartAutoScanTimer();
    if (
      autoScanConfig &&
      autoScanConfig.enabled &&
      autoScanConfig.scan_on_startup &&
      typeof EngineBridge !== 'undefined' &&
      EngineBridge.isNative()
    ) {
      setTimeout(async () => {
        if (typeof window !== 'undefined' && window.__OMS_DISABLE_STARTUP_SCAN) return;
        try {
          await refreshViaScan('startup');
        } catch (err) {
          console.warn('[AutoScan] Startup scan skipped:', err);
        }
      }, 1800);
    }
  }

  function renderColdStartPanel(hasData) {
    const panel = document.getElementById("cold-start-onboarding");
    if (!panel) return;
    if (hasData) {
      panel.classList.add("hidden");
      return;
    }
    panel.classList.remove("hidden");
    const listEl = document.getElementById("cold-start-editors-list");
    if (listEl) {
      const items = detectedEditors.filter(e => e.default_enabled || e.installed);
      listEl.innerHTML = items.map(e => `
        <div class="p-2.5 rounded-xl bg-dark-950 border ${e.installed ? 'border-emerald-500/40' : 'border-dark-800'} flex items-center justify-between">
          <span class="font-medium text-slate-200 truncate">${escapeHtml(e.name)}</span>
          <span class="px-1.5 py-0.5 rounded text-[10px] font-mono ${e.installed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-dark-800 text-slate-500'}">
            ${e.installed ? '本机已安装' : '未安装'}
          </span>
        </div>
      `).join("");
    }
  }

  async function init() {
    let loadedNative = false;
    try {
      if (typeof EngineBridge !== 'undefined' && typeof EngineBridge.getWorkbenchData === 'function') {
        const nativePayload = await EngineBridge.getWorkbenchData();
        loadedNative = applyWorkbenchPayload(nativePayload);
      }
      if (!loadedNative) {
        const [regData, anaData, histData] = await Promise.all([
          fetchJsonWithLocalFallback("registry.json"),
          fetchJsonWithLocalFallback("analytics.json"),
          fetchJsonWithLocalFallback("history.json")
        ]);
        if (regData) rawRegistry = regData;
        if (anaData) rawAnalytics = anaData;
        if (histData) rawHistory = histData;
      }
    } catch (e) {
      console.warn("AnalyticsEngine init error:", e);
    }

    const hasData = (rawRegistry && rawRegistry.total > 0) || (rawAnalytics && rawAnalytics.total_invocations > 0);
    renderColdStartPanel(hasData);

    const hashTab = getTabFromHash();
    const isGuided = (typeof localStorage !== 'undefined') && localStorage.getItem('ohmyskills_guided') === 'true';
    currentTab = hashTab || (hasData ? "dashboard" : (isGuided ? "dashboard" : "guide"));

    buildFusedSkills();
    renderGlobalHUD();
    renderDashboardView();
    renderGuideCards();
    initSessionSkillOptions();
    switchTab(currentTab, true);
    if (typeof EngineBridge !== 'undefined' && typeof EngineBridge.getJumpCapabilities === 'function') {
      EngineBridge.getJumpCapabilities().then((caps) => {
        if (caps) {
          jumpCapabilities = caps;
          if (currentTab === 'sessions') {
            renderSessionsView();
          }
        }
      }).catch(() => {});
    }
    scheduleStartupAutoScan();
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        if (typeof window.initUpdateChecker === 'function') {
          window.initUpdateChecker();
        }
      }, 1500);
    }
  }

  /**
   * Fuse native editor built-in skills with static registry and dynamic analytics
   */
  function buildFusedSkills() {
    fusedSkillsMap = {};

    // 1. Seed from verified EDITORS_BUILTIN_SKILLS (Native Built-in Skills per Editor)
    if (typeof EDITORS_BUILTIN_SKILLS !== 'undefined') {
      for (const [editorKey, skillsList] of Object.entries(EDITORS_BUILTIN_SKILLS)) {
        skillsList.forEach(bs => {
          fusedSkillsMap[bs.name] = {
            name: bs.name,
            domain: bs.domain || "governance",
            domain_name: bs.domain_name || "治理与开发底座",
            skill_type: "builtin",
            is_builtin: true,
            editor: editorKey,
            description: bs.description_zh || bs.description_en || "官方原生内置技能",
            description_zh: bs.description_zh,
            description_en: bs.description_en,
            triggers: bs.triggers || [],
            preset_prompts: bs.prompts || [],
            is_core: false,
            total_count: 0,
            last_used: 0,
            formatted_last_used: "-",
            by_editor: { antigravity: 0, claude: 0, codex: 0, qoder: 0, [editorKey]: 0 },
            top_prompts: []
          };
        });
      }
    }

    // 2. Seed / Merge from registry.json (Custom & User Managed Skills)
    for (const [key, s] of Object.entries(rawRegistry.skills || {})) {
      if (!fusedSkillsMap[key]) {
        fusedSkillsMap[key] = {
          name: s.name,
          domain: s.domain || "governance",
          domain_name: s.domain_name || s.domain || "治理与开发底座",
          skill_type: "custom",
          is_builtin: false,
          description: s.description || "暂无描述",
          triggers: s.triggers || [],
          preset_prompts: s.prompts || [],
          is_core: s.name === "ohmyskills",
          installed_editors: Array.isArray(s.installed_editors) ? s.installed_editors : [],
          total_count: 0,
          last_used: 0,
          formatted_last_used: "-",
          by_editor: { antigravity: 0, claude: 0, codex: 0, qoder: 0 },
          top_prompts: []
        };
      } else {
        // Enrich existing built-in skill with registry triggers/prompts if present
        if (s.domain) fusedSkillsMap[key].domain = s.domain;
        if (s.domain_name) fusedSkillsMap[key].domain_name = s.domain_name;
        if (Array.isArray(s.installed_editors) && s.installed_editors.length > 0) {
          fusedSkillsMap[key].installed_editors = Array.from(new Set([...(fusedSkillsMap[key].installed_editors || []), ...s.installed_editors]));
        }
        if (s.triggers && s.triggers.length > 0) {
          s.triggers.forEach(t => {
            if (!fusedSkillsMap[key].triggers.includes(t)) fusedSkillsMap[key].triggers.push(t);
          });
        }
      }
    }

    // 3. Merge from analytics.json (skills_summary)
    for (const [key, summ] of Object.entries(rawAnalytics.skills_summary || {})) {
      if (!fusedSkillsMap[key]) {
        fusedSkillsMap[key] = {
          name: summ.skill_name || key,
          domain: "governance",
          domain_name: "治理与开发底座",
          skill_type: "custom",
          is_builtin: false,
          description: "本地已纳管并识别调用的专项技能",
          triggers: [],
          preset_prompts: [],
          is_core: key === "ohmyskills",
          total_count: 0,
          last_used: 0,
          formatted_last_used: "-",
          by_editor: { antigravity: 0, claude: 0, codex: 0, qoder: 0 },
          top_prompts: []
        };
      }
      fusedSkillsMap[key].total_count = summ.total_count || 0;
      fusedSkillsMap[key].last_used = summ.last_used || 0;
      fusedSkillsMap[key].formatted_last_used = summ.formatted_last_used || "-";
      fusedSkillsMap[key].by_editor = Object.assign(
        { antigravity: 0, claude: 0, codex: 0, qoder: 0 },
        fusedSkillsMap[key].by_editor || {},
        summ.by_editor || {}
      );
      if (summ.top_prompts && summ.top_prompts.length > 0) {
        fusedSkillsMap[key].top_prompts = summ.top_prompts;
      }
    }

    // 4. Overlay from history.json (if counts or prompts exist)
    if (rawHistory.records) {
      for (const [key, rec] of Object.entries(rawHistory.records)) {
        if (fusedSkillsMap[key]) {
          if (rec.count && rec.count > fusedSkillsMap[key].total_count) {
            fusedSkillsMap[key].total_count = rec.count;
          }
          if (rec.last_used && rec.last_used > fusedSkillsMap[key].last_used) {
            fusedSkillsMap[key].last_used = rec.last_used;
          }
          if (rec.prompts && rec.prompts.length > 0) {
            rec.prompts.forEach(hp => {
              if (!fusedSkillsMap[key].top_prompts.some(tp => tp.prompt === hp.prompt)) {
                fusedSkillsMap[key].top_prompts.push(hp);
              }
            });
          }
        }
      }
    }
  }

  /**
   * Helper: Filter out meaningless, fragmented session prompt noise
   */
  function isMeaninglessPrompt(p) {
    if (!p || typeof p !== 'string') return true;
    const raw = p.trim();
    if (/^<(task-notification|system-reminder|tool-use-id)/i.test(raw)) {
      const stripped = sanitizePromptText(raw);
      if (stripped.length < 5) return true;
    }
    const s = sanitizePromptText(raw);
    if (s.length < 5) return true;
    const meaninglessPatterns = [
      /^继续(任务|执行)?$/i,
      /^跳过.*继续(任务|执行)?$/i,
      /^好的$/i,
      /^下一步$/i,
      /^按照上述(要求)?执行$/i,
      /^收到$/i,
      /^ok(ay)?$/i,
      /^yes$/i,
      /^开始(执行)?$/i,
      /^压缩后开始执行$/i
    ];
    return meaninglessPatterns.some(rx => rx.test(s));
  }

  /**
   * Helper: Standardize prompt with OhMySkills meta-router invocation prefix
   * Ensures AI assistants know exactly where to locate and mount the cold skill!
   */
  function formatExecutablePrompt(skillName, promptText) {
    if (!promptText) return "";
    let clean = promptText.trim();
    clean = clean.replace(/^[0-9]+[\.、]\s*/, '').replace(/^[-*]\s*/, '').trim();

    if (skillName === "ohmyskills") {
      if (!clean.toLowerCase().includes("ohmyskills")) {
        return _bi(
          `使用 ohmyskills 自动分析意图并装配技能：${clean}`,
          `Use ohmyskills to match intent and run skill: ${clean}`
        );
      }
      return clean;
    }

    if (clean.toLowerCase().includes("ohmyskills")) {
      return clean;
    }

    return _bi(
      `使用 ohmyskills 调度 ${skillName} 技能：${clean}`,
      `Use ohmyskills to run ${skillName}: ${clean}`
    );
  }

  /**
   * Helper: Get sorted prompt list for a skill
   * Primary: invocation count descending -> last_used descending
   * Automatically sanitizes meaningless fragments and prefixes with standard meta router syntax
   */
  function getSortedPromptsForSkill(s) {
    const list = [];

    // Real invocation prompts (cleaned and prefixed)
    if (s.top_prompts && s.top_prompts.length > 0) {
      s.top_prompts.forEach(p => {
        if (!isMeaninglessPrompt(p.prompt)) {
          const execPrompt = formatExecutablePrompt(s.name, p.prompt);
          if (!list.some(it => it.prompt === execPrompt)) {
            list.push({
              prompt: execPrompt,
              raw_prompt: p.prompt,
              count: p.count || 1,
              last_used: p.last_used || p.created_at || 0,
              is_preset: false,
              tag: _bi(`已实测 ${p.count || 1} 次`, `Used ${p.count || 1}x`)
            });
          }
        }
      });
    }

    // Sort by count desc, then last_used desc
    list.sort((a, b) => (b.count - a.count) || (b.last_used - a.last_used));

    // Append preset prompts from registry if missing
    if (s.preset_prompts && s.preset_prompts.length > 0) {
      s.preset_prompts.forEach(p => {
        const execPrompt = formatExecutablePrompt(s.name, p.prompt);
        if (!list.some(it => it.prompt === execPrompt)) {
          list.push({
            prompt: execPrompt,
            raw_prompt: p.prompt,
            count: 0,
            last_used: 0,
            is_preset: true,
            tag: p.title || "标准调度句式"
          });
        }
      });
    }

    // Smart default prompt if still empty
    if (list.length === 0) {
      const trigger = (s.triggers && s.triggers.length > 0) ? s.triggers[0] : s.name;
      list.push({
        prompt: `使用 ohmyskills 调度 ${s.name} 技能：触发意图 ${trigger}`,
        raw_prompt: trigger,
        count: 0,
        last_used: 0,
        is_preset: true,
        tag: "推荐意图提示词"
      });
    }

    return list;
  }

  /**
   * Global HUD Cards Rendering (AI Assistant Dimension)
   */
  function renderGlobalHUD() {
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

  function setDashboardFocusEditor(ed) {
    dashboardFocusEditor = ed || "all";
    renderGlobalHUD();
    renderDashboardView();
    refreshIcons(document.getElementById("tab-view-dashboard"));
  }

  function jumpDashboardToSkills() {
    if (dashboardFocusEditor && dashboardFocusEditor !== "all") {
      skillEditorFilter = dashboardFocusEditor;
      skillsPage = 1;
    }
    switchTab("skills");
  }

  function jumpDashboardToSessions() {
    if (dashboardFocusEditor && dashboardFocusEditor !== "all") {
      sessionEditor = dashboardFocusEditor;
      sessionsPage = 1;
    }
    switchTab("sessions");
  }

  /**
   * Dashboard Overview View Rendering (AI Assistant Dimension Panorama + Linked Insights)
   */
  function renderDashboardView() {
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

  /**
   * Render Tab: 使用引导 status badge
   */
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

  /**
   * Top Banner in Tab 1 (技能全景卡片): 默认折叠，仅展示第1条最推荐提示词 + 悬停200字 + 跳转完整引导
   */
  let isTopBannerCollapsed = true;

  function toggleTopBanner() {
    isTopBannerCollapsed = !isTopBannerCollapsed;
    renderTopBanner();
  }

  function renderTopBanner() {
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

  /**
   * TAB 1: RENDER SKILLS FUSED CARDS
   * Fusion of Skills Catalog & Analytics Image
   * Card face: Key metrics, distribution bar with official logos, badges
   * Hover: Priority translation card and original content comparison
   */
  function isEditorDetected(ed) {
    if (!ed || ed === "all") return true;
    const found = (detectedEditors || []).find(item => item.id === ed);
    if (found) return Boolean(found.installed || found.default_enabled);
    return Boolean(rawAnalytics.editor_stats && rawAnalytics.editor_stats[ed]?.total_calls > 0);
  }

  function matchesEditorFilter(skill, editorId) {
    if (!editorId || editorId === "all") return true;
    const normTarget = String(editorId).toLowerCase().replace(/_/g, "-");
    if (skill.editor && String(skill.editor).toLowerCase().replace(/_/g, "-") === normTarget) return true;
    if (Array.isArray(skill.installed_editors)) {
      if (skill.installed_editors.some(ed => String(ed).toLowerCase().replace(/_/g, "-") === normTarget)) {
        return true;
      }
    }
    if (skill.by_editor) {
      for (const [k, v] of Object.entries(skill.by_editor)) {
        if (String(k).toLowerCase().replace(/_/g, "-") === normTarget && Number(v || 0) > 0) {
          return true;
        }
      }
    }
    return false;
  }

  function renderSkillsFusedCards() {
    renderSkillEditorFilterBar();
    renderSkillEditorMetaStrip();

    const grid = document.getElementById("skillsCatalogGrid");
    const countEl = document.getElementById("filtered-skills-count");
    const resetBtn = document.getElementById("skillFilterResetBtn");
    const clearSearchBtn = document.getElementById("skillSearchClearBtn");
    if (clearSearchBtn) {
      if (skillSearch.length > 0) clearSearchBtn.classList.remove("hidden");
      else clearSearchBtn.classList.add("hidden");
    }
    if (resetBtn) {
      const hasActiveFilters = Boolean(skillSearch || skillEditorFilter !== "all" || skillTypeFilter !== "all" || currentDomain !== "all");
      if (hasActiveFilters) resetBtn.classList.remove("hidden");
      else resetBtn.classList.add("hidden");
    }
    if (!grid) return;
    grid.innerHTML = "";

    let skills = Object.values(fusedSkillsMap);

    // 1. Apply Editor Recognition Filter
    if (skillEditorFilter !== "all") {
      skills = skills.filter(s => matchesEditorFilter(s, skillEditorFilter));
    }

    // 2. Apply Skill Type Filter (all | builtin | custom)
    if (skillTypeFilter !== "all") {
      skills = skills.filter(s => s.skill_type === skillTypeFilter);
    }

    // 3. Apply Domain Filter
    if (currentDomain !== "all") {
      skills = skills.filter(s => s.domain === currentDomain);
    }

    // 4. Apply Search Filter (tokenized fuzzy search + relevance scoring)
    const searchTokens = tokenizeSearchQuery(skillSearch);
    const scoreMap = new Map();
    if (searchTokens.length > 0) {
      skills = skills.filter(s => {
        const editorDisplay = s.editor && typeof getEditorDisplayName === 'function' ? getEditorDisplayName(s.editor) : "";
        const installedStr = Array.isArray(s.installed_editors) ? s.installed_editors.join(" ") : "";
        const triggersStr = Array.isArray(s.triggers) ? s.triggers.join(" ") : "";
        const promptsStr = Array.isArray(s.top_prompts) ? s.top_prompts.map(p => p.prompt || "").join(" ") : "";
        const presetStr = Array.isArray(s.preset_prompts) ? s.preset_prompts.map(p => `${p.title || ""} ${p.prompt || ""}`).join(" ") : "";
        const score =
          scoreFieldTokens(s.name, searchTokens, 100, 35, 12) +
          scoreFieldTokens(triggersStr, searchTokens, 55, 22, 8) +
          scoreFieldTokens(`${s.description_zh || ""} ${s.description_en || ""} ${s.description || ""}`, searchTokens, 35, 14, 5) +
          scoreFieldTokens(`${promptsStr} ${presetStr}`, searchTokens, 20, 10, 0) +
          scoreFieldTokens(`${s.editor || ""} ${editorDisplay} ${installedStr}`, searchTokens, 18, 8, 0);
        if (score > 0) {
          scoreMap.set(s.name, score);
          return true;
        }
        return false;
      });
    }

    // 4. Apply Sorting (relevance first when searching)
    skills.sort((a, b) => {
      if (searchTokens.length > 0) {
        const diff = (scoreMap.get(b.name) || 0) - (scoreMap.get(a.name) || 0);
        if (diff !== 0) return diff;
      }
      // ohmyskills always pinned top first
      if (a.name === 'ohmyskills') return -1;
      if (b.name === 'ohmyskills') return 1;

      if (skillSort === "calls_desc") {
        return (b.total_count - a.total_count) || (b.last_used - a.last_used);
      } else if (skillSort === "last_used") {
        return (b.last_used - a.last_used) || (b.total_count - a.total_count);
      } else if (skillSort === "name_asc") {
        return a.name.localeCompare(b.name);
      }
      return 0;
    });

    if (countEl) countEl.textContent = _bi(`共 ${skills.length} 项`, `${skills.length} items`);

    if (skills.length === 0) {
      grid.innerHTML = `<div class="col-span-full p-12 text-center text-slate-500 text-xs">${_bi('未找到匹配的技能，请尝试切换分类或调整搜索关键词', 'No matching skills found. Try changing filters or search keywords.')}</div>`;
      renderPaginationBar("skillsCatalogPagination", 0, 1, skillsPageSize, "skills");
      return;
    }

    const totalSkills = skills.length;
    const totalPages = Math.max(1, Math.ceil(totalSkills / skillsPageSize));
    if (skillsPage > totalPages) skillsPage = totalPages;
    const pagedSkills = skills.slice((skillsPage - 1) * skillsPageSize, skillsPage * skillsPageSize);

    const currentLang = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'zh';
    const domainEnMap = {
      governance: 'Governance & Dev',
      dingtalk: 'DingTalk Collab',
      gstack: 'Engineering Workflow',
      platform: 'Enterprise Platform',
      hardware: 'AI & Peripherals',
      efficiency: 'Office & Diagrams'
    };

    pagedSkills.forEach(s => {
      const isCore = s.name === 'ohmyskills';
      const isBuiltin = s.skill_type === 'builtin';
      const sortedPrompts = getSortedPromptsForSkill(s);

      // Bilingual description for comfortable card reading
      let cleanDesc;
      if (currentLang === 'en') {
        const translated = (typeof SkillTranslator !== 'undefined' && SkillTranslator.translate)
          ? SkillTranslator.translate(s.name, s.description || s.description_en || '', 'en')
          : null;
        cleanDesc = s.description_en || (translated && translated.translated) || s.description || 'No description';
      } else {
        cleanDesc = s.description_zh || s.description || '暂无说明';
      }

      // Total invocations & Last used
      const totalCalls = s.total_count || 0;
      const formattedLastUsed = s.formatted_last_used !== '-' ? s.formatted_last_used : (isBuiltin ? _bi('随端装配', 'Built-in') : _bi('暂无调用记录', 'No calls yet'));

      // Top 1 curated prompt
      const topPromptObj = sortedPrompts[0] || {
        prompt: _bi(`使用 ohmyskills 自动分析意图并调用技能 ${s.name}`, `Use ohmyskills to route and invoke skill ${s.name}`),
        tag: _bi('推荐意图', 'Suggested')
      };
      const rawPrompt = topPromptObj.prompt || '';
      const isPromptLong = rawPrompt.length > 200;
      const promptPreview = isPromptLong ? rawPrompt.slice(0, 200) + '...' : rawPrompt;

      // Type Badge HTML (Readable 11px font)
      const editorBadge = isBuiltin && s.editor
        ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30 font-mono font-medium flex items-center space-x-1.5" title="${_bi('所属编辑器', 'Assistant')}"><span class="inline-flex">${typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(s.editor, "w-4 h-4") : ''}</span><span>${escapeHtml(typeof getEditorDisplayName === 'function' ? getEditorDisplayName(s.editor) : s.editor)}</span></span>`
        : '';
      const typeBadge = isBuiltin
        ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono font-medium flex items-center space-x-1" title="${_bi('编辑器官方原生内置技能', 'Official built-in skill')}"><span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span><span>${_bi('内置技能', 'Built-in')}</span></span>${editorBadge}`
        : `<span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-medium flex items-center space-x-1" title="${_bi('用户本地自定义技能', 'Local custom skill')}"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>${_bi('自定义技能', 'Custom')}</span></span>`;

      const triggersCount = (s.triggers || []).length;

      const card = document.createElement("div");
      card.className = isCore
        ? "fused-skill-card group bg-[#0e1626] border-2 border-emerald-500/80 hover:border-emerald-400 rounded-xl p-5 flex flex-col justify-between space-y-4 cursor-pointer transition-all duration-200 shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 hover:-translate-y-0.5"
        : (isBuiltin
            ? "fused-skill-card group bg-[#0e1626] border border-purple-500/40 hover:border-purple-400 rounded-xl p-5 flex flex-col justify-between space-y-4 cursor-pointer transition-all duration-200 shadow-sm hover:shadow-xl hover:bg-[#121c32] hover:-translate-y-0.5"
            : "fused-skill-card group bg-[#0e1626] border border-slate-800 hover:border-emerald-500/70 rounded-xl p-5 flex flex-col justify-between space-y-4 cursor-pointer transition-all duration-200 shadow-sm hover:shadow-xl hover:bg-[#121c32] hover:-translate-y-0.5");
      card.id = `skill-card-${s.name}`;
      card.onclick = () => openSkillInspector(s.name);

      const copyAct = registerAction('copy', { text: rawPrompt });
      const promptAct = isPromptLong
        ? registerAction('openPrompt', { title: _bi(`${s.name} 提示词全文`, `${s.name} Full Prompt`), text: rawPrompt, meta: _bi(`技能: ${s.name}`, `Skill: ${s.name}`) })
        : copyAct;
      const openSkillAct = registerAction('openSkill', { name: s.name });
      const domainLabel = currentLang === 'en' ? (domainEnMap[s.domain] || s.domain || 'General') : (s.domain_name || s.domain);

      card.innerHTML = `
        <div class="space-y-3">
          <!-- Row 1: Full Skill Name & Invocation Count (No truncation battle) -->
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center space-x-2 min-w-0 flex-1">
              <span class="w-2.5 h-2.5 rounded-full ${totalCalls > 0 ? 'bg-emerald-400 shadow-sm shadow-emerald-400' : (isBuiltin ? 'bg-purple-400' : 'bg-slate-600')} flex-shrink-0"></span>
              <span class="font-mono font-bold text-white text-sm sm:text-[15px] truncate" title="${escapeHtml(s.name)}">${escapeHtml(s.name)}</span>
            </div>
            <span class="font-mono text-xs font-bold flex-shrink-0 px-2 py-0.5 rounded-md bg-dark-950/80 border border-dark-800/80 ${totalCalls > 0 ? 'text-emerald-400' : 'text-slate-400'}">
              ${totalCalls > 0 ? totalCalls + _bi(' 次', 'x') : (isBuiltin ? _bi('内置', 'Built-in') : _bi('冷储备', 'Vault'))}
            </span>
          </div>

          <!-- Row 2: Type, Domain & Last Used -->
          <div class="flex items-center justify-between gap-2 text-[11px]">
            <div class="flex items-center space-x-1.5 flex-wrap gap-y-1">
              ${isCore ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500 text-dark-950 font-bold uppercase">${_bi('核心置顶', 'Pinned')}</span>` : ''}
              ${typeBadge}
              <span class="text-[11px] px-2 py-0.5 rounded-full bg-dark-950 text-slate-300 border border-dark-800 font-medium">${escapeHtml(domainLabel)}</span>
            </div>
            <span class="text-[10px] text-slate-400 font-mono truncate max-w-[120px] flex-shrink-0">${escapeHtml(formattedLastUsed)}</span>
          </div>

          <!-- Description on Card Face -->
          <div>
            <p class="text-xs sm:text-[13px] text-slate-300 leading-5 font-sans line-clamp-2 min-h-[2.5rem] bg-dark-950/60 px-2.5 py-2 rounded-lg border border-dark-800/60" title="${escapeHtml(cleanDesc)}">
              ${escapeHtml(cleanDesc)}
            </p>
          </div>

          <!-- 1 Single Curated Prompt -->
          <div class="space-y-1 pt-0.5">
            <div class="flex items-center justify-between text-[11px] text-slate-400">
              <span class="font-mono font-medium text-slate-400">${_bi('推荐提示词:', 'Suggested Prompt:')}</span>
              <span class="text-[10px] text-emerald-400 font-mono">${escapeHtml(topPromptObj.tag || _bi('常用', 'Common'))}</span>
            </div>
            <div data-oms-action="${promptAct}" data-oms-stop="1" class="p-2.5 rounded-lg bg-dark-950 hover:bg-dark-850 border border-dark-800 hover:border-emerald-500/50 cursor-pointer transition flex items-center justify-between gap-2 group/prompt" title="${isPromptLong ? _bi('点击在右侧卡片查看完整提示词', 'Click to view full prompt') : _bi('点击复制提示词', 'Click to copy prompt')}">
              <div class="truncate text-xs font-mono text-slate-200 select-text">
                <span>${escapeHtml(promptPreview)}</span>
                ${isPromptLong ? `<span class="text-amber-400 hover:text-amber-300 font-sans ml-1.5 underline text-[11px] font-semibold flex-shrink-0">[${_bi('查看全文', 'Expand')}]</span>` : ''}
              </div>
              <button data-oms-action="${copyAct}" data-oms-stop="1" class="px-2.5 py-0.5 rounded text-[11px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 group-hover/prompt:bg-emerald-500 group-hover/prompt:text-white transition flex-shrink-0 font-medium">
                ${_bi('复制', 'Copy')}
              </button>
            </div>
          </div>
        </div>

        <!-- Footer: Triggers count & Drawer CTA -->
        <div class="flex items-center justify-between pt-3 border-t border-dark-800/80 text-xs text-slate-400 font-mono">
          <span class="text-slate-500 text-[11px]">${_bi(`共 ${triggersCount} 个触发词`, `${triggersCount} triggers`)}</span>
          <button data-oms-action="${openSkillAct}" data-oms-stop="1" class="text-emerald-400 hover:text-emerald-300 font-medium flex items-center space-x-1 text-xs transition">
            <span>${_bi('详情与参数', 'Details')}</span>
            <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      `;

      grid.appendChild(card);
    });

    renderPaginationBar("skillsCatalogPagination", totalSkills, skillsPage, skillsPageSize, "skills");
    refreshIcons(grid);
  }

  /**
   * 分层混合排序：融合实际使用频率与语言主推默认顺序
   * 1. 有实际使用记录（主频次 > 0 或次频次 > 0）排在零使用记录之前
   * 2. 有使用记录组内：主频次降序 -> 次频次降序 -> langPriority 降序 -> 已安装 -> 英文名
   * 3. 零使用记录组内（含冷启动）：已安装 -> langPriority 降序 -> 英文名
   */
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

  /**
   * Build unified, deduplicated AI assistant platform catalog for dropdown
   */
  function getAiAssistantCatalogItems(metricField = "calls") {
    const primaryField = metricField === "sessions" ? "sessions" : "calls";
    const secondaryField = primaryField === "sessions" ? "calls" : "sessions";
    const map = (typeof EDITORS_BILINGUAL_MAP !== 'undefined' && EDITORS_BILINGUAL_MAP) || {};
    const canonicalIds = Object.keys(map);
    const detectedIds = (detectedEditors || []).map(e => e.id).filter(Boolean);
    const allIds = Array.from(new Set([...canonicalIds, ...detectedIds]))
      .filter(id => id !== "vscode"); // vscode is merged into copilot ("VS Code / Copilot")
    const editorStats = rawAnalytics.editor_stats || {};

    return allIds.map(id => {
      const meta = (typeof getEditorMeta === 'function') ? getEditorMeta(id) : { id, zh: id, en: id, vendor: "", region: "global" };
      const calls = Number(editorStats[id]?.total_calls || 0);
      const sessions = Number(editorStats[id]?.sessions_count || 0);
      const detected = isEditorDetected(id);
      const hasBuiltins = typeof EDITORS_BUILTIN_SKILLS !== 'undefined' && Array.isArray(EDITORS_BUILTIN_SKILLS[id]) && EDITORS_BUILTIN_SKILLS[id].length > 0;
      const langPriority = typeof getEditorLanguagePriority === 'function' ? getEditorLanguagePriority(id) : 0;
      return {
        id,
        zh: meta.zh || id,
        en: meta.en || id,
        vendor: meta.vendor || "",
        region: meta.region || "global",
        calls,
        sessions,
        detected,
        hasBuiltins,
        langPriority
      };
    }).sort((a, b) => compareAssistantsByUsageAndPriority(a, b, primaryField, secondaryField));
  }

  /**
   * 共享渲染函数：AI 助手下拉菜单候选列表（供技能图谱与对话历史复用）
   */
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

  function renderAiDropdownList() {
    renderEditorDropdownList({
      listId: "aiAssistantDropdownList",
      tabsId: "aiAssistantDropdownTabs",
      activeTab: aiDropdownTab,
      query: aiDropdownQuery,
      activeFilter: skillEditorFilter,
      tabAction: "setAiDropdownTab",
      selectAction: "selectSkillEditor",
      allSubLabel: "All AI Assistant Platforms",
      totalCount: rawAnalytics.total_invocations || Object.keys(fusedSkillsMap).length,
      metricField: "calls",
      metricSuffix: _bi("次", "x")
    });
  }

  function renderSessionDropdownList() {
    const sessStats = rawAnalytics.editor_stats || {};
    const totalSess = Object.values(sessStats).reduce((acc, st) => acc + Number(st.sessions_count || 0), 0) || (rawAnalytics.sessions_tree || []).length;
    renderEditorDropdownList({
      listId: "sessionAssistantDropdownList",
      tabsId: "sessionAssistantDropdownTabs",
      activeTab: sessionDropdownTab,
      query: sessionDropdownQuery,
      activeFilter: sessionEditor,
      tabAction: "setSessionDropdownTab",
      selectAction: "selectSessionEditor",
      allSubLabel: _bi("全部 AI 助手对话记录", "All AI Assistant Conversations"),
      totalCount: totalSess,
      metricField: "sessions",
      metricSuffix: _bi("会话", " chats")
    });
  }

  /**
   * 共享渲染函数：AI 助手触发按钮与浮动面板（全站统一样式）
   */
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

  /**
   * Render unified AI助手 Dropdown inside Skills Catalog
   */
  function renderSkillEditorFilterBar() {
    renderEditorFilterBar({
      barId: "skillEditorFilterBar",
      triggerId: "aiAssistantDropdownTrigger",
      panelId: "aiAssistantDropdownPanel",
      searchInputId: "aiAssistantSearchInput",
      tabsId: "aiAssistantDropdownTabs",
      listId: "aiAssistantDropdownList",
      labelPrefix: _bi("AI助手", "Assistant"),
      activeFilter: skillEditorFilter,
      isOpen: aiDropdownOpen,
      query: aiDropdownQuery,
      toggleAction: "toggleAiDropdown",
      clearAction: "selectSkillEditor",
      onQueryChange: (v) => { aiDropdownQuery = v; },
      renderListFn: renderAiDropdownList,
      totalCount: rawAnalytics.total_invocations || Object.keys(fusedSkillsMap).length,
      countField: "total_calls",
      countSuffix: _bi("次", "x")
    });
  }

  /**
   * Render unified AI助手 Dropdown inside Sessions Workbench
   */
  function renderSessionEditorFilterBar() {
    const sessStats = rawAnalytics.editor_stats || {};
    const totalSess = Object.values(sessStats).reduce((acc, st) => acc + Number(st.sessions_count || 0), 0) || (rawAnalytics.sessions_tree || []).length;
    renderEditorFilterBar({
      barId: "sessionEditorFilterBar",
      triggerId: "sessionAssistantDropdownTrigger",
      panelId: "sessionAssistantDropdownPanel",
      searchInputId: "sessionAssistantSearchInput",
      tabsId: "sessionAssistantDropdownTabs",
      listId: "sessionAssistantDropdownList",
      labelPrefix: _bi("AI助手", "Assistant"),
      activeFilter: sessionEditor,
      isOpen: sessionDropdownOpen,
      query: sessionDropdownQuery,
      toggleAction: "toggleSessionDropdown",
      clearAction: "selectSessionEditor",
      onQueryChange: (v) => { sessionDropdownQuery = v; },
      renderListFn: renderSessionDropdownList,
      totalCount: totalSess,
      countField: "sessions_count",
      countSuffix: "会话"
    });
  }

  function renderSessionSkillDropdownList() {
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

  function renderSessionSkillFilterBar() {
    const wrapper = document.getElementById("sessionSkillSelectWrapper");
    if (!wrapper) return;

    const isAll = !sessionSkill || sessionSkill === "all";
    const activeItem = !isAll ? sessionSkillOptions.find(it => it.name === sessionSkill) : null;
    const activeLabel = isAll ? _bi("全部关联技能", "All Linked Skills") : sessionSkill;
    const activeCount = isAll ? sessionSkillOptions.length : (activeItem ? activeItem.count : 0);

    const toggleAct = registerAction('toggleSessionSkillDropdown', {});
    const clearAct = registerAction('selectSessionSkill', { skill: 'all' });

    wrapper.innerHTML = `
      <div class="relative inline-flex items-center max-w-full">
        <button type="button" id="sessionSkillDropdownTrigger" data-oms-action="${toggleAct}" class="prism-glass-inner rounded-xl px-3 py-1.5 text-xs font-medium border transition flex items-center space-x-2 max-w-full ${!isAll ? 'border-emerald-500/45 ring-1 ring-emerald-500/25' : 'border-white/20 dark:border-slate-700/70 hover:border-sky-500/40'}" style="background: var(--surface-subtle); color: var(--ink-primary);">
          <span class="text-[11px] opacity-60 flex-shrink-0">${_bi('技能:', 'Skill:')}</span>
          <i data-lucide="sparkles" class="w-4 h-4 text-emerald-500 flex-shrink-0"></i>
          <span class="font-semibold whitespace-nowrap ${!isAll ? 'font-mono' : ''}">${escapeHtml(activeLabel)}</span>
          <i data-lucide="chevron-down" class="w-3.5 h-3.5 opacity-60 flex-shrink-0 transition-transform ${sessionSkillDropdownOpen ? 'rotate-180' : ''}"></i>
        </button>
        ${!isAll ? `<button type="button" data-oms-action="${clearAct}" title="${_bi('清除技能筛选', 'Clear skill filter')}" class="ml-1 p-1.5 rounded-lg opacity-65 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition flex-shrink-0"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>` : ''}
      </div>
      ${sessionSkillDropdownOpen ? `
        <div id="sessionSkillDropdownPanel" class="absolute left-0 top-full mt-2 w-[340px] sm:w-[440px] z-[70] rounded-2xl border shadow-2xl backdrop-blur-2xl overflow-hidden" style="background: var(--surface-popover); border-color: var(--border-subtle); color: var(--ink-primary);">
          <div class="p-2.5 border-b" style="border-color: var(--border-subtle);">
            <div class="relative">
              <i data-lucide="search" class="w-3.5 h-3.5 opacity-50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
              <input type="text" id="sessionSkillSearchInput" value="${escapeHtml(sessionSkillDropdownQuery)}" placeholder="${_bi('搜索技能名称、领域或摘要...', 'Search skill name, domain, or summary...')}" class="w-full rounded-xl pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40 border" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);" />
            </div>
          </div>
          <div id="sessionSkillDropdownList" class="max-h-[320px] overflow-y-auto space-y-1 p-2"></div>
        </div>
      ` : ''}
    `;

    refreshIcons(wrapper);

    if (sessionSkillDropdownOpen) {
      renderSessionSkillDropdownList();
      const searchInp = document.getElementById("sessionSkillSearchInput");
      if (searchInp) {
        searchInp.addEventListener("input", (ev) => {
          sessionSkillDropdownQuery = ev.target.value || "";
          renderSessionSkillDropdownList();
        });
      }
    }
  }

  // Close AI助手应用 and 技能 dropdowns when clicking outside or pressing Escape
  if (typeof document !== 'undefined' && !window.__omsAiDropdownListenersBound) {
    window.__omsAiDropdownListenersBound = true;
    document.addEventListener("click", (e) => {
      if (e.__omsDropdownHandled) return;
      if (aiDropdownOpen) {
        const bar = document.getElementById("skillEditorFilterBar");
        if (bar && !bar.contains(e.target)) {
          aiDropdownOpen = false;
          renderSkillEditorFilterBar();
        }
      }
      if (sessionDropdownOpen) {
        const sBar = document.getElementById("sessionEditorFilterBar");
        if (sBar && !sBar.contains(e.target)) {
          sessionDropdownOpen = false;
          renderSessionEditorFilterBar();
        }
      }
      if (sessionSkillDropdownOpen) {
        const skBar = document.getElementById("sessionSkillSelectWrapper");
        if (skBar && !skBar.contains(e.target)) {
          sessionSkillDropdownOpen = false;
          renderSessionSkillFilterBar();
        }
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (aiDropdownOpen) {
          aiDropdownOpen = false;
          renderSkillEditorFilterBar();
        }
        if (sessionDropdownOpen) {
          sessionDropdownOpen = false;
          renderSessionEditorFilterBar();
        }
        if (sessionSkillDropdownOpen) {
          sessionSkillDropdownOpen = false;
          renderSessionSkillFilterBar();
        }
      }
    });
  }

  /**
   * Render compact status strip when a specific editor is selected
   */
  function renderSkillEditorMetaStrip() {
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

  /**
   * TAB 3: RENDER SESSIONS & PROMPT GOVERNANCE
   * Triad Management: [Editor] + [Association Status] + [Matched Skill] + [Invoked Prompt]
   * Dual View: [Prompt Fast Cards] vs [Session History Tree]
   */
  function renderSessionsView() {
    renderSessionEditorFilterBar();
    renderSessionSkillFilterBar();

    const cardsContainer = document.getElementById("sessionsCardsContainer");
    const treeContainer = document.getElementById("sessionsTreeContainer");
    const countEl = document.getElementById("sessions-match-count");

    // Sync button classes
    const treeBtn = document.getElementById("session-view-tree-btn");
    const cardsBtn = document.getElementById("session-view-cards-btn");
    if (treeBtn && cardsBtn) {
      if (sessionViewMode === "tree") {
        treeBtn.className = "session-view-btn active px-3 py-1.5 rounded-lg text-white bg-brand-600 shadow-sm transition flex items-center space-x-1.5 font-bold";
        cardsBtn.className = "session-view-btn px-3 py-1.5 rounded-lg opacity-75 hover:opacity-100 transition flex items-center space-x-1.5 font-medium";
      } else {
        cardsBtn.className = "session-view-btn active px-3 py-1.5 rounded-lg text-white bg-brand-600 shadow-sm transition flex items-center space-x-1.5 font-bold";
        treeBtn.className = "session-view-btn px-3 py-1.5 rounded-lg opacity-75 hover:opacity-100 transition flex items-center space-x-1.5 font-medium";
      }
    }

    // Toggle view containers
    if (cardsContainer && treeContainer) {
      if (sessionViewMode === "cards") {
        cardsContainer.classList.remove("hidden");
        treeContainer.classList.add("hidden");
      } else {
        cardsContainer.classList.add("hidden");
        treeContainer.classList.remove("hidden");
      }
    }

    if (sessionViewMode === "cards") {
      renderSessionsCards(countEl);
    } else {
      renderSessionsTree(countEl);
    }
  }

  function getEffectiveInvocations() {
    const existing = Array.isArray(rawAnalytics.recent_invocations) ? rawAnalytics.recent_invocations : [];
    if (existing.length > 0) return existing;
    const tree = Array.isArray(rawAnalytics.sessions_tree) ? rawAnalytics.sessions_tree : [];
    const flat = [];
    for (const g of tree) {
      const msgs = Array.isArray(g.messages) ? g.messages : [];
      for (const m of msgs) {
        const skills = String(m.matched_skill || '').split(',').map(s => s.trim()).filter(Boolean);
        const base = {
          id: `${g.editor || 'unknown'}-${g.session_id || ''}-${m.step_index || 0}`,
          editor: g.editor || '',
          session_id: g.session_id || '',
          session_title: g.session_title || '',
          timestamp: Number(m.timestamp || g.last_time || 0),
          formatted_time: m.formatted_time || g.formatted_last_time || '',
          user_input: m.user_prompt || '',
          prompt_snippet: String(m.user_prompt || '').slice(0, 120),
          assistant_response: m.assistant_response || '',
          images: Array.isArray(m.images) ? m.images : []
        };
        if (skills.length <= 1) {
          flat.push({ ...base, matched_skill: skills[0] || '' });
        } else {
          for (const sk of skills) {
            flat.push({ ...base, matched_skill: sk });
          }
        }
      }
    }
    flat.sort((a, b) => b.timestamp - a.timestamp);
    return flat.slice(0, 1000);
  }

  function renderSessionsCards(countEl) {
    const feedGrid = document.getElementById("sessionsFeedGrid");
    if (!feedGrid) return;

    let items = getEffectiveInvocations();
    const queryWords = sessionSearch ? sessionSearch.trim().toLowerCase().split(/\s+/).filter(Boolean) : [];

    // 1. Filter by Editor
    if (sessionEditor !== "all") {
      items = items.filter(it => it.editor === sessionEditor);
    }

    // 2. Filter by Association Status
    if (sessionAssocFilter === "associated") {
      items = items.filter(it => it.matched_skill && it.matched_skill.trim().length > 0);
    } else if (sessionAssocFilter === "unassociated") {
      items = items.filter(it => !it.matched_skill || it.matched_skill.trim().length === 0);
    }

    // 3. Filter by Specific Skill
    if (sessionSkill !== "all" && sessionAssocFilter !== "unassociated") {
      items = items.filter(it => it.matched_skill === sessionSkill);
    }

    // 4. Filter by Has AI Response
    if (sessionOnlyHasResponse) {
      items = items.filter(it => it.assistant_response && it.assistant_response.trim().length > 0);
    }

    // 5. Filter by Multi-Keyword Search (Prompt, AI Response, Matched Skill, Session ID)
    if (queryWords.length > 0) {
      items = items.filter(it => {
        const fullContent = `${it.user_input || ''} ${it.assistant_response || ''} ${it.matched_skill || ''} ${it.session_id || ''}`.toLowerCase();
        return queryWords.every(w => fullContent.includes(w));
      });
    }

    if (countEl) countEl.textContent = _bi(`共匹配 ${items.length} 条提示词记录`, `${items.length} matching prompts`);

    if (items.length === 0) {
      feedGrid.innerHTML = `<div class="p-12 text-center text-slate-500 text-xs col-span-full">${_bi('未找到符合条件的提示词记录', 'No matching prompt records found')}</div>`;
      renderPaginationBar("sessionsPagination", 0, 1, sessionsPageSize, "sessions");
      return;
    }

    const totalItems = items.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / sessionsPageSize));
    if (sessionsPage > totalPages) sessionsPage = totalPages;
    const pagedItems = items.slice((sessionsPage - 1) * sessionsPageSize, sessionsPage * sessionsPageSize);

    const cardsHtml = pagedItems.map(it => {
      const badgeColor = getEditorBadgeColor(it.editor);
      const editorLabel = getEditorDisplayName(it.editor);
      const editorLogo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(it.editor, "w-5 h-5") : '';
      const cardSkills = (it.matched_skill || '').split(',').map(s => s.trim()).filter(Boolean);
      const skillBadgeHtml = cardSkills.length > 0
        ? cardSkills.map(s => `<button type="button" data-oms-action="${registerAction('jumpToSkill', { skill: s })}" data-oms-stop="1" title="${_bi('点击跳转到技能库搜索并查看详情', 'Jump to skill in catalog')}" class="px-2.5 py-0.5 rounded-full bg-brand-500/20 hover:bg-brand-500/30 text-brand-300 font-mono text-xs font-semibold border border-brand-500/40 transition flex items-center space-x-1 cursor-pointer">
             <span>${escapeHtml(s)}</span>
           </button>`).join('')
        : `<span class="px-2.5 py-0.5 rounded-full bg-dark-950 text-slate-500 font-mono text-[11px] border border-dark-800">${_bi('未绑定具体技能', 'Unlinked')}</span>`;

      const cleanedInput = sanitizePromptText(it.user_input || '');
      const rawInput = (cleanedInput || (it.user_input && /^<(task-notification|system-reminder)/i.test(it.user_input.trim()) ? _bi('[系统任务回执]', '[System Task Notice]') : _bi('(系统内部触发或显式装载)', '(System trigger or explicit load)'))).trim();
      const renderedPrompt = renderMarkdown(rawInput, sessionSearch);
      const promptBodyHtml = renderPreviewSnippet(rawInput, renderedPrompt, 'collapsible-3lines');

      const rawResponse = (it.assistant_response || '').trim();
      const hasResponse = rawResponse.length > 0;
      const openCardAction = registerAction('openResponse', {
        title: _bi(`${editorLabel} 问答详情`, `${editorLabel} Q&A Details`),
        text: rawResponse,
        meta: `${it.formatted_time} · ${_bi('会话', 'Chat')} ${String(it.session_id || '').slice(0, 8)}...`,
        options: {
          badge: editorLabel,
          prompt: rawInput,
          skills: cardSkills
        }
      });

      let responseBlockHtml = '';
      if (hasResponse) {
        const renderedResponse = renderMarkdown(rawResponse, sessionSearch);
        const previewResponse = renderPreviewSnippet(rawResponse, renderedResponse, 'collapsible-3lines');
        responseBlockHtml = `
          <div class="pt-2.5 border-t border-dark-800/80 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <div class="flex items-center space-x-1.5 text-cyan-400 font-mono font-bold text-[11px]">
                <i data-lucide="bot" class="w-3.5 h-3.5 text-cyan-400"></i>
                <span>${_bi('AI 助手回复', 'AI Assistant Reply')}</span>
                <span class="text-[10px] text-slate-400 font-normal">(${rawResponse.length} ${_bi('字', 'chars')})</span>
              </div>
              <div class="flex items-center space-x-2">
                <button data-oms-action="${registerAction('copy', { text: rawResponse })}" data-oms-stop="1" class="text-slate-400 hover:text-white text-[11px] font-mono transition flex items-center space-x-1" title="${_bi('复制回复内容', 'Copy reply')}">
                  <i data-lucide="copy" class="w-3 h-3 text-cyan-400"></i>
                  <span>${_bi('复制回复', 'Copy Reply')}</span>
                </button>
              </div>
            </div>

            <div class="bg-dark-950 p-3 rounded-lg border border-dark-800/90 text-xs text-slate-200">
              ${previewResponse}
            </div>
          </div>
        `;
      }

      return `
        <div data-oms-action="${openCardAction}" class="session-turn-card bg-[#0e1626] border border-slate-800 hover:border-emerald-500/60 rounded-xl p-4 space-y-3 transition shadow-md flex flex-col justify-between">
          <div class="space-y-2.5">
            <!-- Session Header -->
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex items-center space-x-2">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase ${badgeColor} flex items-center space-x-1.5">
                  ${editorLogo}
                  <span>${escapeHtml(editorLabel)}</span>
                </span>
                <span class="font-mono text-slate-400 text-xs">${escapeHtml(it.formatted_time)}</span>
              </div>
              <div class="flex items-center space-x-2">
                ${skillBadgeHtml}
              </div>
            </div>

            <!-- Session Body -->
            <div class="space-y-1">
              <span class="text-slate-500 font-mono text-[10px] block">${_bi('调用提示词:', 'Prompt:')}</span>
              <div class="bg-dark-950 p-3 rounded-lg border border-dark-800/80 text-xs text-slate-200">
                ${promptBodyHtml}
              </div>
            </div>

            <!-- AI 回答内容 -->
            ${responseBlockHtml}
          </div>

          <!-- Session Footer -->
          <div class="flex items-center justify-between pt-2.5 border-t border-dark-800/60 text-xs mt-1">
            <span class="text-[11px] text-slate-500 font-mono truncate max-w-[220px]" title="${escapeHtml(it.session_id)}">${_bi('会话:', 'Session:')} ${escapeHtml(it.session_id)}</span>
            
            <button data-oms-action="${registerAction('copy', { text: rawInput })}" class="px-2.5 py-1 rounded bg-brand-600/20 hover:bg-brand-600 text-brand-300 hover:text-white border border-brand-500/30 text-xs font-mono transition flex items-center space-x-1 font-medium shadow-sm">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>${_bi('复制提示词', 'Copy Prompt')}</span>
            </button>
          </div>
        </div>
      `;
    }).join("");

    feedGrid.innerHTML = cardsHtml;
    renderPaginationBar("sessionsPagination", totalItems, sessionsPage, sessionsPageSize, "sessions");
    refreshIcons(feedGrid);
  }

  const _FALLBACK_JUMP_ID_RULES = {
    doubao: (sid) => /^\d{1,32}$/.test(sid),
    codex: (sid) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sid),
    claude: (sid) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sid),
    antigravity: (sid) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sid),
    opencode: (sid) => /^[A-Za-z0-9._-]{1,128}$/.test(sid) && !sid.startsWith('-'),
    workbuddy: (sid) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sid),
    qwenworkcn: (sid) => /^[A-Za-z0-9_-]{1,64}$/.test(sid) && !sid.startsWith('-')
  };

  function _isValidSessionIdForJump(ed, sid) {
    if (typeof EngineBridge !== 'undefined' && EngineBridge.SESSION_JUMP_SPECS && EngineBridge.SESSION_JUMP_SPECS[ed]) {
      return EngineBridge.SESSION_JUMP_SPECS[ed].isValidId(sid);
    }
    const rule = _FALLBACK_JUMP_ID_RULES[ed];
    return rule ? rule(sid) : false;
  }

  function getSessionJumpMeta(g, caps = jumpCapabilities) {
    const empty = { eligible: false, tier: null, editor: '', sourceApp: '', defaultTarget: '', showInCard: false, showInDetail: false, cardIcon: 'external-link', cardTitle: '', detailButtons: [] };
    if (!g) return empty;
    const ed = String(g.editor || '').trim().toLowerCase();
    const sid = String(g.session_id || '').trim();
    const src = String(g.source_app || '').trim().toLowerCase();
    if (!_isValidSessionIdForJump(ed, sid)) return empty;

    if (ed === 'doubao') {
      const isWork = src === 'doubaowork';
      const defaultTarget = isWork ? 'doubaowork' : 'doubao';
      const noLocalDesktop = Boolean(caps && !caps.is_web && !caps.doubao && !caps.doubaowork);
      const cardTitle = noLocalDesktop
        ? _bi('未检测到豆包客户端，在默认浏览器打开网页版', 'No Doubao desktop app found; open in browser')
        : (isWork ? _bi('在豆包工作版打开此对话', 'Open in DoubaoWork app') : _bi('在豆包原应用打开此对话', 'Open in Doubao app'));
      const primaryBtn = isWork
        ? { target: 'doubaowork', label: _bi('在豆包工作版打开', 'Open in DoubaoWork'), title: _bi('在豆包工作版桌面端打开此对话', 'Open in DoubaoWork desktop app'), primary: true, icon: 'external-link' }
        : { target: 'doubao', label: _bi('在豆包打开', 'Open in Doubao'), title: _bi('在豆包桌面端打开此对话', 'Open in Doubao desktop app'), primary: true, icon: 'external-link' };
      const altBtn = isWork
        ? { target: 'doubao', label: _bi('豆包', 'Doubao'), title: _bi('尝试在豆包桌面端打开此对话', 'Try opening in Doubao desktop app'), primary: false }
        : { target: 'doubaowork', label: _bi('工作版', 'Work'), title: _bi('在豆包工作版打开此对话', 'Open in DoubaoWork desktop app'), primary: false };
      return {
        eligible: true,
        tier: 'A',
        editor: ed,
        sourceApp: src,
        defaultTarget: noLocalDesktop ? 'web' : defaultTarget,
        showInCard: true,
        showInDetail: true,
        cardIcon: 'external-link',
        cardTitle,
        detailButtons: [
          primaryBtn,
          altBtn,
          { target: 'web', label: _bi('网页版', 'Web'), title: _bi('在浏览器网页版打开此对话', 'Open in Doubao Web'), primary: false }
        ]
      };
    }

    if (ed === 'codex') {
      const useApp = !caps || caps.is_web || Boolean(caps.codex_app);
      const cardTitle = useApp
        ? _bi('在 Codex 客户端打开此对话', 'Open in Codex desktop app')
        : (caps.codex_cli ? _bi('未检测到桌面端，在终端续聊 Codex', 'Open Codex session in terminal') : _bi('复制 Codex 续聊命令', 'Copy Codex resume command'));
      return {
        eligible: true,
        tier: 'A',
        editor: ed,
        sourceApp: '',
        defaultTarget: useApp ? 'codex_app' : 'cli',
        showInCard: true,
        showInDetail: true,
        cardIcon: useApp ? 'external-link' : 'terminal',
        cardTitle,
        detailButtons: [
          { target: 'codex_app', label: _bi('在 Codex 打开', 'Open in Codex'), title: _bi('优先通过 codex:// 打开桌面端会话', 'Open session via codex:// desktop link'), primary: true, icon: 'external-link' },
          { target: 'cli', label: _bi('终端续聊', 'Terminal'), title: _bi('在系统终端执行 codex resume', 'Resume session in terminal'), primary: false, icon: 'terminal' },
          { target: 'copy', label: _bi('复制命令', 'Copy Cmd'), title: _bi('复制 codex resume 命令', 'Copy codex resume command'), primary: false }
        ]
      };
    }

    if (ed === 'claude') {
      return {
        eligible: true,
        tier: 'B',
        editor: ed,
        sourceApp: '',
        defaultTarget: 'cli',
        showInCard: true,
        showInDetail: true,
        cardIcon: 'terminal',
        cardTitle: _bi('在终端续聊 Claude Code 会话（无 CLI 时复制命令）', 'Resume Claude Code session in terminal'),
        detailButtons: [
          { target: 'cli', label: _bi('终端续聊', 'Resume in Terminal'), title: _bi('在系统终端执行 claude --resume', 'Run claude --resume in terminal'), primary: true, icon: 'terminal' },
          { target: 'copy', label: _bi('复制命令', 'Copy Cmd'), title: _bi('复制 claude --resume 命令', 'Copy claude --resume command'), primary: false }
        ]
      };
    }

    if (ed === 'antigravity') {
      return {
        eligible: true,
        tier: 'B',
        editor: ed,
        sourceApp: '',
        defaultTarget: 'cli',
        showInCard: true,
        showInDetail: true,
        cardIcon: 'terminal',
        cardTitle: _bi('在终端续聊 Antigravity 会话（无 CLI 时复制命令）', 'Resume Antigravity session in terminal'),
        detailButtons: [
          { target: 'cli', label: _bi('终端续聊', 'Resume in Terminal'), title: _bi('在系统终端执行 agy --resume', 'Run agy --resume in terminal'), primary: true, icon: 'terminal' },
          { target: 'copy', label: _bi('复制命令', 'Copy Cmd'), title: _bi('复制 agy --resume 命令', 'Copy agy --resume command'), primary: false }
        ]
      };
    }

    if (ed === 'opencode') {
      const hasCli = Boolean(caps && caps.opencode_cli);
      if (!hasCli) return empty;
      return {
        eligible: true,
        tier: 'B',
        editor: ed,
        sourceApp: '',
        defaultTarget: 'cli',
        showInCard: true,
        showInDetail: true,
        cardIcon: 'terminal',
        cardTitle: _bi('在终端续聊 OpenCode 会话', 'Resume OpenCode session in terminal'),
        detailButtons: [
          { target: 'cli', label: _bi('终端续聊', 'Resume in Terminal'), title: _bi('在系统终端执行 opencode --session', 'Run opencode --session in terminal'), primary: true, icon: 'terminal' },
          { target: 'copy', label: _bi('复制命令', 'Copy Cmd'), title: _bi('复制 opencode --session 命令', 'Copy opencode --session command'), primary: false }
        ]
      };
    }

    if (ed === 'workbuddy') {
      return {
        eligible: true,
        tier: 'A',
        editor: ed,
        sourceApp: '',
        defaultTarget: 'workbuddy',
        showInCard: true,
        showInDetail: true,
        cardIcon: 'external-link',
        cardTitle: _bi('在 WorkBuddy 打开此对话', 'Open in WorkBuddy app'),
        detailButtons: [
          { target: 'workbuddy', label: _bi('在 WorkBuddy 打开', 'Open in WorkBuddy'), title: _bi('通过 workbuddy://chat/<id> 直达客户端对话', 'Open conversation via workbuddy://chat/<id>'), primary: true, icon: 'external-link' }
        ]
      };
    }

    if (ed === 'qwenworkcn') {
      return {
        eligible: true,
        tier: 'A',
        editor: ed,
        sourceApp: '',
        defaultTarget: 'qwenworkcn',
        showInCard: true,
        showInDetail: true,
        cardIcon: 'external-link',
        cardTitle: _bi('在千问办公打开此对话', 'Open in QwenWorkCN app'),
        detailButtons: [
          { target: 'qwenworkcn', label: _bi('在千问办公打开', 'Open in QwenWorkCN'), title: _bi('通过 qwenwork-cn://notification-click?chatId=<id> 直达客户端对话', 'Open conversation via qwenwork-cn://notification-click?chatId=<id>'), primary: true, icon: 'external-link' }
        ]
      };
    }

    return empty;
  }

  function canOpenSessionInApp(g) {
    return getSessionJumpMeta(g).showInCard;
  }

  function _getJumpTargetLabel(targetUsed) {
    const key = String(targetUsed || '').toLowerCase();
    if (key === 'doubaowork' || key === 'work') return _bi('豆包工作版', 'DoubaoWork');
    if (key === 'doubao') return _bi('豆包', 'Doubao');
    if (key === 'web') return _bi('豆包网页版', 'Doubao Web');
    if (key === 'codex_app' || key === 'codex') return _bi('Codex', 'Codex');
    if (key === 'codex_cli') return _bi('Codex CLI', 'Codex CLI');
    if (key === 'claude_cli') return _bi('Claude Code CLI', 'Claude Code CLI');
    if (key === 'agy_cli') return _bi('Antigravity CLI', 'Antigravity CLI');
    if (key === 'opencode_cli') return _bi('OpenCode CLI', 'OpenCode CLI');
    if (key === 'workbuddy') return _bi('WorkBuddy', 'WorkBuddy');
    if (key === 'qwenworkcn') return _bi('千问办公', 'QwenWorkCN');
    return String(targetUsed || '');
  }

  async function openSessionInOriginalApp(editor, sessionId, target = '', sourceApp = '') {
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.openSessionInApp !== 'function') {
      Toast.show(_bi('当前环境不支持原应用跳转', 'App jump is unavailable in this environment'), 'warning');
      return;
    }
    const res = await EngineBridge.openSessionInApp(editor, sessionId, target, sourceApp);
    if (!res || !res.ok) {
      Toast.show(_bi(`无法打开原应用: ${(res && res.error) || '未知错误'}`, `Failed to open app: ${(res && res.error) || 'unknown error'}`), 'error', 3500);
      return;
    }

    const action = res.action || 'deep_link';
    const label = _getJumpTargetLabel(res.target_used || target || editor);
    const reason = res.fallback_reason || '';

    if (action === 'deep_link') {
      if (reason === 'doubao_not_installed') {
        Toast.show(_bi('未检测到豆包客户端，已改为在豆包工作版打开', 'Doubao app missing; opened in DoubaoWork'), 'warning', 3200);
      } else if (reason === 'doubaowork_not_installed') {
        Toast.show(_bi('未检测到豆包工作版，已改为在豆包打开', 'DoubaoWork missing; opened in Doubao'), 'warning', 3200);
      } else {
        Toast.show(_bi(`正在${label}中打开该对话...`, `Opening conversation in ${label}...`), 'success');
      }
      return;
    }
    if (action === 'browser') {
      if (reason === 'client_not_installed' || reason === 'client_launch_failed') {
        Toast.show(_bi('未检测到豆包客户端，已在默认浏览器打开网页版', 'Doubao desktop app not found; opened Web version'), 'warning', 3500);
      } else {
        Toast.show(_bi(`正在${label}中打开该对话...`, `Opening conversation in ${label}...`), 'success');
      }
      return;
    }
    if (action === 'terminal') {
      Toast.show(_bi(`已在终端启动续聊：${res.url_or_command || label}`, `Resumed in terminal: ${res.url_or_command || label}`), 'success', 3500);
      return;
    }
    if (action === 'app_home') {
      Toast.copyText(res.url_or_command || sessionId, () => {
        Toast.show(_bi(`已打开 ${label} 并复制会话 ID`, `Opened ${label} and copied session ID`), 'success', 3200);
      }, () => {
        Toast.show(_bi(`已打开 ${label}（请手动复制 ID）`, `Opened ${label} (copy ID manually)`), 'info', 3200);
      });
      return;
    }
    if (action === 'copy_command') {
      const copyValue = res.url_or_command || sessionId;
      const copyMsg = reason === 'cli_not_installed' || reason === 'client_and_cli_not_installed' || reason === 'client_not_installed'
        ? _bi(`未检测到可用客户端/CLI，已复制：${copyValue}`, `Client/CLI missing; copied: ${copyValue}`)
        : _bi(`已复制续聊命令：${copyValue}`, `Copied command: ${copyValue}`);
      Toast.copyText(copyValue, () => {
        Toast.show(copyMsg, reason ? 'info' : 'success', 3800);
      }, () => {
        Toast.show(_bi(`无法自动复制，请手动执行：${copyValue}`, `Copy failed; run manually: ${copyValue}`), 'warning', 4500);
      });
      return;
    }
    if (action === 'protocol_unconfirmed') {
      if (res.fallback_browser_url) {
        Toast.show(
          _bi(`已尝试拉起${label}，若未响应可打开网页版`, `Tried launching ${label}; open Web if no response`),
          'warning',
          6000,
          {
            actionLabel: _bi('在网页版打开', 'Open Web'),
            onAction: () => EngineBridge.openExternalUrl(res.fallback_browser_url)
          }
        );
      } else if (res.fallback_command) {
        Toast.show(
          _bi(`已尝试拉起${label}，也可复制终端命令`, `Tried launching ${label}; or copy CLI command`),
          'warning',
          6000,
          {
            actionLabel: _bi('复制命令', 'Copy Cmd'),
            onAction: () => Toast.copyText(res.fallback_command, () => Toast.show(_bi('已复制续聊命令', 'Copied command'), 'success'))
          }
        );
      } else {
        Toast.show(_bi(`已尝试拉起${label}`, `Tried launching ${label}`), 'info');
      }
      return;
    }
    Toast.show(_bi(`正在${label}中打开该对话...`, `Opening conversation in ${label}...`), 'success');
  }

  function getSessionCardMeta(g) {
    const cleanedFirst = sanitizePromptText((g && g.messages && g.messages[0] && g.messages[0].user_prompt) || '');
    const firstPromptPreview = cleanedFirst.replace(/\s+/g, ' ').slice(0, 140);
    const rawSessionTitle = String((g && g.session_title) || '').trim();
    const fallbackTitle = firstPromptPreview.slice(0, 64) || String((g && g.session_id) || '') || _bi('(系统会话)', '(System session)');
    const sessionTitle = rawSessionTitle || fallbackTitle;
    const normTitleCmp = sessionTitle.replace(/\s+/g, ' ').toLowerCase();
    const normFirstCmp = firstPromptPreview.replace(/\s+/g, ' ').toLowerCase();
    const showSubPreview = Boolean(
      firstPromptPreview &&
      normFirstCmp !== normTitleCmp &&
      !normTitleCmp.startsWith(normFirstCmp.slice(0, 28)) &&
      !normFirstCmp.startsWith(normTitleCmp.slice(0, 28))
    );
    return { sessionTitle, firstPromptPreview, showSubPreview };
  }

  function renderSessionsTree(countEl) {
    const treeContainer = document.getElementById("sessionsTreeContainer");
    if (!treeContainer) return;

    let groups = (rawAnalytics.sessions_tree || []);
    const queryWords = sessionSearch ? sessionSearch.trim().toLowerCase().split(/\s+/).filter(Boolean) : [];

    // 1. Filter by Editor
    if (sessionEditor !== "all") {
      groups = groups.filter(g => g.editor === sessionEditor);
    }

    // 2. Filter by Association Status
    if (sessionAssocFilter === "associated") {
      groups = groups.filter(g => g.skills_used && g.skills_used.length > 0);
    } else if (sessionAssocFilter === "unassociated") {
      groups = groups.filter(g => !g.skills_used || g.skills_used.length === 0);
    }

    // 3. Filter by Specific Skill
    if (sessionSkill !== "all" && sessionAssocFilter !== "unassociated") {
      groups = groups.filter(g => g.skills_used && g.skills_used.includes(sessionSkill));
    }

    // 4. Filter by Has AI Response
    if (sessionOnlyHasResponse) {
      groups = groups.filter(g => g.messages && g.messages.some(m => m.assistant_response && m.assistant_response.trim().length > 0));
    }

    // 5. Filter by Tokenized Fuzzy Search & Score
    const sessTokens = tokenizeSearchQuery(sessionSearch);
    const sessScoreMap = new Map();
    if (sessTokens.length > 0) {
      groups = groups.filter(g => {
        const groupSkills = (g.skills_used || []).join(' ');
        const editorName = typeof getEditorDisplayName === 'function' ? getEditorDisplayName(g.editor) : (g.editor || '');
        const messagesText = (g.messages || []).map(m => `${m.user_prompt || ''} ${m.assistant_response || ''} ${m.matched_skill || ''}`).join(' ');
        const score =
          scoreFieldTokens(g.session_title || '', sessTokens, 95, 32, 10) +
          scoreFieldTokens(groupSkills, sessTokens, 75, 25, 8) +
          scoreFieldTokens(`${g.editor || ''} ${editorName} ${g.session_id || ''}`, sessTokens, 45, 16, 0) +
          scoreFieldTokens(messagesText, sessTokens, 30, 12, 0);
        if (score > 0) {
          sessScoreMap.set(g.session_id, score);
          return true;
        }
        return false;
      });
    }

    // 6. Multi-Dimension Sort (relevance first when searching)
    groups = [...groups].sort((a, b) => {
      if (sessTokens.length > 0) {
        const diff = (sessScoreMap.get(b.session_id) || 0) - (sessScoreMap.get(a.session_id) || 0);
        if (diff !== 0) return diff;
      }
      const aTime = Number(a.last_timestamp || a.timestamp || 0);
      const bTime = Number(b.last_timestamp || b.timestamp || 0);
      if (sessionSortBy === "time_asc") {
        if (aTime !== bTime) return aTime - bTime;
        return String(a.formatted_last_time || "").localeCompare(String(b.formatted_last_time || ""));
      }
      if (sessionSortBy === "turns_desc") {
        const diff = Number(b.message_count || (b.messages || []).length || 0) - Number(a.message_count || (a.messages || []).length || 0);
        if (diff !== 0) return diff;
      } else if (sessionSortBy === "skills_desc") {
        const diff = (b.skills_used || []).length - (a.skills_used || []).length;
        if (diff !== 0) return diff;
      } else if (sessionSortBy === "prompt_len_desc") {
        const aLen = (a.messages || []).reduce((sum, m) => sum + String(m.user_prompt || "").length, 0);
        const bLen = (b.messages || []).reduce((sum, m) => sum + String(m.user_prompt || "").length, 0);
        if (bLen !== aLen) return bLen - aLen;
      } else if (sessionSortBy === "response_len_desc") {
        const aLen = (a.messages || []).reduce((sum, m) => sum + String(m.assistant_response || "").length, 0);
        const bLen = (b.messages || []).reduce((sum, m) => sum + String(m.assistant_response || "").length, 0);
        if (bLen !== aLen) return bLen - aLen;
      }
      if (bTime !== aTime) return bTime - aTime;
      return String(b.formatted_last_time || "").localeCompare(String(a.formatted_last_time || ""));
    });

    const totalMessages = groups.reduce((acc, g) => acc + (g.message_count || 0), 0);
    if (countEl) countEl.textContent = _bi(`共匹配 ${groups.length} 条会话记录 (含 ${totalMessages} 轮对话)`, `${groups.length} chats (${totalMessages} turns)`);

    if (groups.length === 0) {
      treeContainer.innerHTML = `<div class="p-12 text-center text-slate-500 text-xs bg-dark-900 border border-dark-800 rounded-xl">${_bi('未找到符合条件的会话记录', 'No matching conversations found')}</div>`;
      renderPaginationBar("sessionsPagination", 0, 1, sessionsPageSize, "sessions");
      return;
    }

    const totalGroups = groups.length;
    const totalPages = Math.max(1, Math.ceil(totalGroups / sessionsPageSize));
    if (sessionsPage > totalPages) sessionsPage = totalPages;
    const pagedGroups = groups.slice((sessionsPage - 1) * sessionsPageSize, sessionsPage * sessionsPageSize);

    const headerBarHtml = `
      <div class="flex items-center justify-between text-xs prism-glass-inner p-2.5 rounded-xl border" style="color: var(--ink-secondary); border-color: var(--border-subtle); background: var(--surface-subtle);">
        <div class="flex items-center space-x-2 font-mono text-[11px]">
          <span class="w-2 h-2 rounded-full bg-purple-400"></span>
          <span>${_bi('按最近活动时间倒序排列 · 点击会话行在主工作区查看完整多轮对答', 'Sorted by recent activity · Click any row to view full conversation turns')}${sessionEditor === 'qwenworkcn' ? _bi(' · 千问办公云端任务不落盘，仅显示本机记录', ' · QwenWorkCN cloud tasks are not stored locally') : ''}</span>
        </div>
      </div>
    `;

    const groupsHtml = pagedGroups.map(g => {
      const badgeColor = getEditorBadgeColor(g.editor);
      const editorLabel = getEditorDisplayName(g.editor);
      const editorLogo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(g.editor, "w-5 h-5") : '';
      const hasSkills = Boolean(g.skills_used && g.skills_used.length > 0);

      const visibleSkills = hasSkills ? g.skills_used.slice(0, 2) : [];
      const extraSkillsCount = hasSkills && g.skills_used.length > 2 ? g.skills_used.length - 2 : 0;

      const skillsBadges = hasSkills
        ? visibleSkills.map(s => `
            <button data-oms-action="${registerAction('jumpToSkill', { skill: s })}" data-oms-stop="1" title="${_bi('点击跳转到技能库搜索并查看详情', 'Jump to skill in catalog')}: ${escapeHtml(s)}" class="px-1.5 py-0.5 rounded bg-brand-500/20 hover:bg-brand-500/30 text-brand-300 font-mono text-[10px] font-bold border border-brand-500/30 transition flex items-center space-x-1 max-w-[125px] truncate cursor-pointer flex-shrink-0">
              <span class="truncate">${escapeHtml(s)}</span>
            </button>
          `).join("") + (extraSkillsCount > 0 ? `<span class="px-1.5 py-0.5 rounded bg-dark-950 text-slate-400 font-mono text-[10px] border border-dark-800 flex-shrink-0" title="${escapeHtml(g.skills_used.slice(2).join(', '))}">+${extraSkillsCount}</span>` : '')
        : `<span class="px-1.5 py-0.5 rounded bg-dark-950 text-slate-400 font-mono text-[10px] border border-dark-800 whitespace-nowrap flex-shrink-0">${_bi('无关联技能', 'No skills')}</span>`;

      const { sessionTitle, firstPromptPreview, showSubPreview } = getSessionCardMeta(g);
      const openSessionAct = registerAction('openSession', { sessionId: g.session_id });
      const copyIdAct = registerAction('copy', { text: g.session_id });

      const fullTime = String(g.formatted_last_time || '');
      const compactTime = fullTime.length >= 16 ? fullTime.slice(5, 16) : fullTime;
      const showRow2 = Boolean(showSubPreview || hasSkills);
      const jumpMeta = getSessionJumpMeta(g);
      const jumpBtnHtml = jumpMeta.showInCard
        ? `<button type="button" data-oms-action="${registerAction('openSessionInApp', { editor: g.editor, sessionId: g.session_id, target: jumpMeta.defaultTarget, sourceApp: jumpMeta.sourceApp })}" data-oms-stop="1" title="${escapeHtml(jumpMeta.cardTitle)}" aria-label="${escapeHtml(jumpMeta.cardTitle)}" class="p-1.5 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 border border-sky-500/30 text-xs font-mono transition flex items-center justify-center flex-shrink-0">
             <i data-lucide="${jumpMeta.cardIcon}" class="w-3 h-3"></i>
           </button>`
        : '';

      return `
        <div class="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-brand-500/50 rounded-xl overflow-hidden shadow-sm transition">
          <!-- Session Card: 2-Layer Layout (Row 1: Badge + Title | Time + Turns + Copy ID + Details; Row 2: Prompt preview + Skills) -->
          <div data-oms-action="${openSessionAct}" class="px-4 py-3 cursor-pointer hover:bg-dark-850/60 transition space-y-1.5 select-none">
            <!-- Row 1: Assistant Badge + Title | Time + Turns + Actions -->
            <div class="flex items-center justify-between gap-2.5 min-w-0">
              <div class="flex items-center gap-2 min-w-0 flex-1">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase ${badgeColor} flex items-center space-x-1.5 flex-shrink-0">
                  ${editorLogo}
                  <span>${escapeHtml(editorLabel)}</span>
                </span>

                <div class="text-sm sm:text-[15px] font-bold leading-snug truncate min-w-0" style="color: var(--ink-primary);" title="${escapeHtml(sessionTitle)}">
                  ${escapeHtml(sessionTitle)}
                </div>
              </div>

              <div class="flex items-center gap-2 flex-shrink-0">
                <span class="text-[11px] font-mono tabular-nums whitespace-nowrap opacity-80" style="color: var(--ink-secondary);" title="${escapeHtml(fullTime)}">
                  <span class="hidden lg:inline">${escapeHtml(fullTime)}</span>
                  <span class="lg:hidden">${escapeHtml(compactTime)}</span>
                </span>

                <span class="px-1.5 py-0.5 rounded bg-dark-950 text-purple-300 border border-purple-500/30 font-mono text-[11px] font-bold whitespace-nowrap flex-shrink-0">
                  ${g.message_count} ${_bi('轮', 'turns')}
                </span>

                ${jumpBtnHtml}

                <button type="button" data-oms-action="${copyIdAct}" data-oms-stop="1" title="${escapeHtml(_bi('复制此会话 ID', 'Copy Session ID') + ': ' + g.session_id)}" aria-label="${_bi('复制此会话 ID', 'Copy Session ID')}" class="p-1.5 rounded bg-dark-950 hover:bg-dark-800 text-slate-400 hover:text-white border border-dark-700 text-xs font-mono transition flex items-center justify-center flex-shrink-0">
                  <i data-lucide="copy" class="w-3 h-3"></i>
                </button>

                <span class="px-2 py-1 rounded-lg bg-brand-600/20 text-brand-300 border border-brand-500/30 text-[11px] font-mono font-semibold flex items-center space-x-1 whitespace-nowrap flex-shrink-0">
                  <span>${_bi('详情', 'Details')}</span>
                  <i data-lucide="arrow-up-right" class="w-3 h-3"></i>
                </span>
              </div>
            </div>

            <!-- Row 2: First Prompt Preview + Skills Badges (no single-letter clipping) -->
            ${showRow2 ? `
              <div class="flex items-center justify-between gap-2.5 min-w-0">
                ${showSubPreview ? `
                  <div class="text-xs leading-relaxed truncate opacity-75 min-w-0 flex-1" style="color: var(--ink-secondary);" title="${escapeHtml(firstPromptPreview)}">
                    ${escapeHtml(firstPromptPreview)}
                  </div>
                ` : ''}
                <div class="flex items-center gap-1 flex-shrink-0">
                  ${skillsBadges}
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join("");

    treeContainer.innerHTML = headerBarHtml + `<div class="space-y-3">${groupsHtml}</div>`;
    renderPaginationBar("sessionsPagination", totalGroups, sessionsPage, sessionsPageSize, "sessions");
    refreshIcons(treeContainer);
  }

  /**
   * Populate Skill Filter Dropdown in Tab 3
   */
  function initSessionSkillOptions() {
    const skillCounts = {};
    getEffectiveInvocations().forEach(it => {
      if (it.matched_skill && it.matched_skill.trim().length > 0) {
        skillCounts[it.matched_skill] = (skillCounts[it.matched_skill] || 0) + 1;
      }
    });

    const sortedSkills = Object.keys(skillCounts).sort((a, b) => skillCounts[b] - skillCounts[a]);
    sessionSkillOptions = sortedSkills.map(s => ({ name: s, count: skillCounts[s] }));
    if (currentTab === "sessions") {
      renderSessionSkillFilterBar();
    }
  }

  /**
   * Main View / Tab Switcher (5 Dimensions: Guide, Skills, Editors, Sessions, FAQ)
   */
  const TAB_HEADER_META = {
    dashboard: { title: "概览仪表盘", subtitle: "本地 AI 技能资产、跨端环境与调用态势总览" },
    skills: { title: "技能库", subtitle: "已纳管技能检索、编辑器识别筛选与标准提示词复用" },
    sessions: { title: "对话历史", subtitle: "跨平台对话历史检索、AI 回复查看与提示词流" },
    scans: { title: "扫描记录", subtitle: "历史自动扫描配置与历次扫描执行详情" },
    audit: { title: "规则体检", subtitle: "项目规则 Token 膨胀体检与 Meta-Router 编译" },
    guide: { title: "快速上手", subtitle: "快速接入多助手配置与通用引导提示词" },
    scenarios: { title: "常用场景", subtitle: "高频提示词模板，直接复制发给 AI 助手就能用" },
    faq: { title: "常见问题", subtitle: "使用流程、多端同步与本地隐私安全解答" },
    about: { title: "应用设置与关于", subtitle: "版本检测、命令行工具、扫描目录与项目信息" }
  };

  function switchTab(tab, updateHash = true) {
    currentTab = tab === "editors" ? "skills" : (tab || "dashboard");

    const tabs = ["dashboard", "guide", "scenarios", "skills", "sessions", "scans", "audit", "faq", "about"];
    tabs.forEach(t => {
      const view = document.getElementById(`tab-view-${t}`);
      if (view) {
        if (t === currentTab) {
          view.classList.remove("hidden");
        } else {
          view.classList.add("hidden");
        }
      }
    });
    document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
    const sideBtn = document.getElementById(currentTab === 'about' ? 'sidebarUpdateBtn' : `side-btn-${currentTab}`);
    if (sideBtn) {
      sideBtn.classList.add('active');
      if (typeof syncSidebarDroplet === 'function') syncSidebarDroplet(sideBtn);
    }

    if (updateHash && typeof window !== 'undefined' && window.location) {
      if (window.location.hash !== `#${currentTab}`) {
        try {
          history.replaceState(null, '', `#${currentTab}`);
        } catch (e) {
          window.location.hash = currentTab;
        }
      }
    }

    closeSkillInspector();
    closeSessionPage();
    renderActiveTab();
    refreshIcons(document.getElementById(`tab-view-${currentTab}`));
  }

  function renderActiveTab() {
    if (currentTab === "dashboard") {
      renderDashboardView();
    } else if (currentTab === "guide") {
      renderGuideCards();
    } else if (currentTab === "skills") {
      renderSkillsFusedCards();
    } else if (currentTab === "sessions") {
      renderSessionsView();
    } else if (currentTab === "scans") {
      if (typeof window.renderScanHistoryView === 'function') {
        window.renderScanHistoryView();
      }
    } else if (currentTab === "audit") {
      if (typeof window.renderAuditView === 'function') {
        window.renderAuditView();
      }
    } else if (currentTab === "faq") {
      // FAQ static content is ready
    } else if (currentTab === "about") {
      syncSidebarUpdateUI();
    }
  }

  async function refreshViaScan(trigger = "manual") {
    if (typeof EngineBridge !== 'undefined' && EngineBridge.isNative()) {
      const payload = await EngineBridge.runFullScan(trigger);
      applyWorkbenchPayload(payload);
      const hasData = (rawRegistry && rawRegistry.total > 0) || (rawAnalytics && rawAnalytics.total_invocations > 0);
      renderColdStartPanel(hasData);
      buildFusedSkills();
      renderGlobalHUD();
      renderDashboardView();
      renderGuideCards();
      initSessionSkillOptions();
      renderActiveTab();
      return true;
    }
    await init();
    return false;
  }

  // Filter setters
  function setDomainFilter(dom) {
    currentDomain = dom;
    skillsPage = 1;
    document.querySelectorAll(".domain-tab-btn").forEach(btn => {
      if (btn.getAttribute("data-domain") === dom) {
        btn.className = "domain-tab-btn active px-2.5 py-1 rounded-lg font-bold bg-brand-600 text-white shadow-sm transition whitespace-nowrap flex-shrink-0";
      } else {
        btn.className = "domain-tab-btn px-2.5 py-1 rounded-lg font-medium bg-dark-900 text-slate-300 hover:text-white border border-dark-800 transition whitespace-nowrap flex-shrink-0";
      }
    });
    renderSkillsFusedCards();
  }

  function setSkillTypeFilter(type) {
    skillTypeFilter = type || "all";
    skillsPage = 1;
    document.querySelectorAll(".type-filter-btn").forEach(btn => {
      const btnType = btn.getAttribute("data-type");
      if (btnType === skillTypeFilter) {
        btn.className = "type-filter-btn active px-2.5 py-1 rounded-lg font-bold bg-brand-600 text-white shadow-sm transition text-xs whitespace-nowrap";
      } else {
        btn.className = "type-filter-btn px-2.5 py-1 rounded-lg font-medium bg-dark-950 text-slate-300 hover:text-white border border-dark-800 transition text-xs whitespace-nowrap";
      }
    });
    renderSkillsFusedCards();
  }

  function setSkillSearch(query) {
    skillSearch = (query || "").trim().toLowerCase();
    skillsPage = 1;
    renderSkillsFusedCards();
  }

  function setSkillSort(sortBy) {
    skillSort = sortBy || "calls_desc";
    skillsPage = 1;
    renderSkillsFusedCards();
  }

  function setEditorFilter(ed) {
    skillEditorFilter = ed || "all";
    skillsPage = 1;
    if (currentTab !== "skills") {
      switchTab("skills");
    } else {
      renderSkillsFusedCards();
    }
  }

  function resetSkillFilters() {
    skillSearch = "";
    skillEditorFilter = "all";
    skillTypeFilter = "all";
    currentDomain = "all";
    skillsPage = 1;
    const input = document.getElementById("skillSearchInput");
    if (input) input.value = "";
    setDomainFilter("all");
    setSkillTypeFilter("all");
  }

  function setSessionEditorFilter(ed) {
    sessionEditor = ed;
    sessionsPage = 1;
    renderSessionsView();
  }

  function setSessionSkillFilter(skill) {
    sessionSkill = skill || "all";
    sessionsPage = 1;
    renderSessionSkillFilterBar();
    renderSessionsView();
  }

  function jumpToSkillInCatalog(skillName) {
    const targetName = (skillName || "").trim();
    if (!targetName) return;

    closeSessionPage();
    if (typeof selectSidebarNav === 'function') {
      selectSidebarNav('skills');
    } else {
      switchTab('skills');
    }

    // Reset restricting filters so the jumped skill is guaranteed to appear in the list
    skillEditorFilter = "all";
    skillTypeFilter = "all";
    currentDomain = "all";
    skillsPage = 1;

    document.querySelectorAll(".domain-tab-btn").forEach(btn => {
      if (btn.getAttribute("data-domain") === "all") {
        btn.className = "domain-tab-btn active px-2.5 py-1 rounded-lg font-bold bg-brand-600 text-white shadow-sm transition";
      } else {
        btn.className = "domain-tab-btn px-2.5 py-1 rounded-lg font-medium bg-dark-900 text-slate-300 hover:text-white border border-dark-800 transition";
      }
    });
    document.querySelectorAll(".type-filter-btn").forEach(btn => {
      if (btn.getAttribute("data-type") === "all") {
        btn.className = "type-filter-btn active px-2.5 py-1 rounded-lg font-bold bg-brand-600 text-white shadow-sm transition text-xs";
      } else {
        btn.className = "type-filter-btn px-2.5 py-1 rounded-lg font-medium bg-dark-950 text-slate-300 hover:text-white border border-dark-800 transition text-xs";
      }
    });

    const input = document.getElementById("skillSearchInput");
    if (input) input.value = targetName;
    const clearBtn = document.getElementById("skillSearchClearBtn");
    if (clearBtn) clearBtn.classList.remove("hidden");

    setSkillSearch(targetName);
    if (typeof openSkillInspector === 'function') {
      openSkillInspector(targetName);
    }
  }

  function setSessionSearch(query) {
    sessionSearch = (query || "").trim().toLowerCase();
    sessionsPage = 1;
    renderSessionsView();
  }

  function setSessionViewMode(mode) {
    sessionViewMode = mode || "tree";
    sessionsPage = 1;
    renderSessionsView();
  }

  function setSessionSortBy(sortKey) {
    sessionSortBy = sortKey || "time_desc";
    const sel = document.getElementById("sessionSortSelect");
    if (sel && sel.value !== sessionSortBy) sel.value = sessionSortBy;
    sessionsPage = 1;
    renderSessionsView();
  }

  function setSessionAssocFilter(assoc) {
    sessionAssocFilter = assoc || "all";
    sessionsPage = 1;
    document.querySelectorAll(".session-assoc-btn").forEach(btn => {
      const bAssoc = btn.getAttribute("data-assoc");
      if (bAssoc === sessionAssocFilter) {
        btn.className = "session-assoc-btn active px-2.5 py-0.5 rounded-md font-bold bg-brand-600 text-white transition text-xs";
      } else {
        btn.className = "session-assoc-btn px-2.5 py-0.5 rounded-md text-slate-300 hover:text-white transition text-xs";
      }
    });

    const skillWrapper = document.getElementById("sessionSkillSelectWrapper");
    if (skillWrapper) {
      if (sessionAssocFilter === "unassociated") {
        skillWrapper.classList.add("opacity-40", "pointer-events-none");
        sessionSkill = "all";
        sessionSkillDropdownOpen = false;
        renderSessionSkillFilterBar();
      } else {
        skillWrapper.classList.remove("opacity-40", "pointer-events-none");
      }
    }

    renderSessionsView();
  }

  function renderSessionTurnsHtml(g, highlightQueryOverride = "", targetTurnIndex = -1) {
    const activeQuery = String(highlightQueryOverride || sessionSearch || "").trim();
    return (g.messages || []).map((m, idx) => {
      const msgSkills = (m.matched_skill || '').split(',').map(s => s.trim()).filter(Boolean);
      const msgSkillBadge = msgSkills.length > 0
        ? msgSkills.map(s => `<button type="button" data-oms-action="${registerAction('jumpToSkill', { skill: s })}" data-oms-stop="1" title="点击跳转到技能库搜索并查看详情" class="px-1.5 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-mono text-[10px] font-semibold transition cursor-pointer">${activeQuery ? highlightKeywords(s, activeQuery) : escapeHtml(s)}</button>`).join('')
        : ``;

      const rawUserPrompt = (m.user_prompt || '').trim();
      const promptOneLine = rawUserPrompt.replace(/\s+/g, ' ');
      const promptHtml = activeQuery ? highlightSearchMatch(promptOneLine, activeQuery) : escapeHtml(promptOneLine);

      const rawResponse = (m.assistant_response || '').trim();
      const hasResponse = rawResponse.length > 0;
      const respOneLine = rawResponse.replace(/\s+/g, ' ');
      const respHtml = hasResponse
        ? (activeQuery ? highlightSearchMatch(respOneLine, activeQuery) : escapeHtml(respOneLine))
        : '';

      const images = Array.isArray(m.images) ? m.images.filter(Boolean) : [];
      const imgBadge = images.length > 0
        ? `<span class="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25 font-mono text-[10px] font-semibold flex items-center space-x-1"><i data-lucide="image" class="w-2.5 h-2.5"></i><span>${images.length}</span></span>`
        : '';

      const openTurnAct = registerAction('openTurn', { sessionId: g.session_id, turnIndex: idx });
      const turnKey = `${g.session_id}::${idx}`;
      const isTargetTurn = Number.isInteger(targetTurnIndex) && targetTurnIndex === idx;

      return `
        <div data-oms-action="${openTurnAct}" data-turn-index="${idx}" data-turn-key="${escapeHtml(turnKey)}" class="session-turn-card prism-surface-card rounded-xl px-3 py-2 space-y-1 transition ${isTargetTurn ? 'ring-2 ring-emerald-500 border-emerald-500/70 bg-emerald-500/10 shadow-lg' : ''}">
          <div class="flex items-center justify-between gap-2 text-[11px]">
            <div class="flex items-center flex-wrap gap-1.5 min-w-0">
              <span class="font-mono font-bold text-brand-500 dark:text-brand-300">#${m.step_index}</span>
              <span class="font-mono opacity-75 text-[10px]" style="color: var(--ink-secondary);">${escapeHtml(m.formatted_time)}</span>
              ${imgBadge}
              ${msgSkillBadge}
            </div>
            <div class="flex items-center space-x-1 flex-shrink-0">
              <span class="text-[10px] font-mono opacity-60 hidden sm:inline mr-1" style="color: var(--ink-secondary);">${_bi(`问 ${rawUserPrompt.length} · 答 ${rawResponse.length}`, `Q ${rawUserPrompt.length} · A ${rawResponse.length}`)}</span>
              <button data-oms-action="${registerAction('copy', { text: rawUserPrompt })}" data-oms-stop="1" class="px-1.5 py-0.5 rounded border text-[10px] font-mono transition flex items-center space-x-1 opacity-75 hover:opacity-100" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);" title="${_bi('复制提问', 'Copy prompt')}">
                <i data-lucide="copy" class="w-2.5 h-2.5 text-indigo-500"></i>
                <span>${_bi('问', 'Q')}</span>
              </button>
              ${hasResponse ? `
                <button data-oms-action="${registerAction('copy', { text: rawResponse })}" data-oms-stop="1" class="px-1.5 py-0.5 rounded border text-[10px] font-mono transition flex items-center space-x-1 opacity-75 hover:opacity-100" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);" title="${_bi('复制完整回答', 'Copy full reply')}">
                  <i data-lucide="copy" class="w-2.5 h-2.5 text-emerald-500"></i>
                  <span>${_bi('答', 'A')}</span>
                </button>
              ` : ''}
              <i data-lucide="panel-right-open" class="w-3.5 h-3.5 opacity-55 ml-0.5" style="color: var(--ink-secondary);" title="${_bi('点击查看详情', 'Click for details')}"></i>
            </div>
          </div>

          <div class="flex items-baseline gap-2 min-w-0 text-xs">
            <span class="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex-shrink-0">${_bi('问', 'Q')}</span>
            <p class="truncate min-w-0 flex-1" style="color: var(--ink-primary);">${promptHtml || `<span class="opacity-50">${_bi('(空提问)', '(Empty prompt)')}</span>`}</p>
          </div>

          <div class="flex items-baseline gap-2 min-w-0 text-xs">
            <span class="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex-shrink-0">${_bi('答', 'A')}</span>
            ${hasResponse
              ? `<p class="truncate min-w-0 flex-1 opacity-85" style="color: var(--ink-secondary);">${respHtml}</p>`
              : `<p class="truncate min-w-0 flex-1 text-[11px] font-mono opacity-55 italic" style="color: var(--ink-secondary);">${_bi('无 AI 回答记录', 'No AI reply recorded')}</p>`
            }
          </div>
        </div>
      `;
    }).join("");
  }

  function openSessionPage(sessionId, options = {}) {
    const groups = (rawAnalytics && rawAnalytics.sessions_tree) || [];
    const g = groups.find(item => item.session_id === sessionId);
    if (!g) return;

    const listShell = document.getElementById("sessionsListShell");
    const detailContainer = document.getElementById("sessionInlineDetailContainer");
    if (!detailContainer) return;

    const highlightQuery = String((options && options.highlightQuery) || sessionSearch || "").trim();
    const targetTurnIndex = Number.isInteger(options && options.targetTurnIndex) ? options.targetTurnIndex : -1;

    const badgeColor = getEditorBadgeColor(g.editor);
    const editorLabel = getEditorDisplayName(g.editor);
    const editorLogo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(g.editor, "w-5 h-5") : '';
    const skillsBadges = (g.skills_used && g.skills_used.length > 0)
      ? g.skills_used.map(s => `<button type="button" data-oms-action="${registerAction('jumpToSkill', { skill: s })}" data-oms-stop="1" title="点击跳转到技能库搜索并查看详情" class="px-1.5 py-0.5 rounded bg-brand-500/15 hover:bg-brand-500/30 text-brand-300 font-mono text-[10px] font-semibold border border-brand-500/25 transition cursor-pointer">${escapeHtml(s)}</button>`).join("")
      : ``;

    const sessionTitle = String(g.session_title || '').trim();
    const renderedTitle = highlightQuery ? highlightKeywords(sessionTitle, highlightQuery) : escapeHtml(sessionTitle);
    const detailJumpMeta = getSessionJumpMeta(g);
    const detailJumpBtns = detailJumpMeta.showInDetail
      ? detailJumpMeta.detailButtons.map((btn) => {
          const btnCls = btn.primary
            ? 'px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 border border-sky-500/30 text-[11px] font-mono font-semibold transition flex items-center space-x-1'
            : 'px-2 py-1 rounded-lg bg-dark-900 hover:bg-dark-800 text-slate-300 hover:text-white border border-dark-700 text-[11px] font-mono transition flex items-center space-x-1';
          const iconHtml = btn.icon ? `<i data-lucide="${btn.icon}" class="w-3 h-3"></i>` : '';
          return `<button type="button" data-oms-action="${registerAction('openSessionInApp', { editor: g.editor, sessionId: g.session_id, target: btn.target, sourceApp: detailJumpMeta.sourceApp })}" class="${btnCls}" title="${escapeHtml(btn.title || btn.label)}">${iconHtml}<span>${escapeHtml(btn.label)}</span></button>`;
        }).join('\n        ')
      : '';

    detailContainer.innerHTML = `
      <div class="prism-surface-card rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <button data-oms-on-click="AnalyticsEngine.closeSessionPage()" class="px-2.5 py-1 rounded-lg bg-dark-900 hover:bg-dark-800 text-slate-200 border border-dark-700 text-xs font-mono transition flex items-center space-x-1">
            <i data-lucide="arrow-left" class="w-3.5 h-3.5"></i>
            <span>${_bi('返回', 'Back')}</span>
          </button>
          <span class="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase ${badgeColor} flex items-center space-x-1">
            ${editorLogo}
            <span>${escapeHtml(editorLabel)}</span>
          </span>
          ${sessionTitle ? `<span class="text-sm font-bold truncate max-w-[420px]" style="color: var(--ink-primary);" title="${escapeHtml(sessionTitle)}">${renderedTitle}</span>` : ''}
          <span class="text-xs font-mono text-slate-300">${escapeHtml(g.formatted_last_time)}</span>
          <span class="text-[11px] font-mono text-purple-300">${g.message_count} 轮</span>
          ${skillsBadges ? `<div class="flex items-center gap-1 flex-wrap">${skillsBadges}</div>` : ''}
        </div>
        <div class="flex items-center space-x-1.5 flex-shrink-0">
          ${detailJumpBtns}
          <span class="text-[11px] text-slate-500 font-mono hidden md:inline max-w-[180px] truncate" title="${escapeHtml(g.session_id)}">${escapeHtml(g.session_id)}</span>
          <button data-oms-action="${registerAction('copy', { text: g.session_id })}" class="px-2 py-1 rounded-lg bg-dark-900 hover:bg-dark-800 text-slate-300 hover:text-white border border-dark-700 text-[11px] font-mono transition flex items-center space-x-1" title="复制完整会话 ID">
            <i data-lucide="copy" class="w-3 h-3"></i>
            <span>复制ID</span>
          </button>
        </div>
      </div>
      <div class="space-y-1.5">
        ${renderSessionTurnsHtml(g, highlightQuery, targetTurnIndex)}
      </div>
    `;

    if (listShell) listShell.classList.add("hidden");
    detailContainer.classList.remove("hidden");
    refreshIcons(detailContainer);

    if (targetTurnIndex >= 0) {
      requestAnimationFrame(() => {
        const targetCard = detailContainer.querySelector(`.session-turn-card[data-turn-index="${targetTurnIndex}"]`);
        if (targetCard && typeof targetCard.scrollIntoView === 'function') {
          targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          scrollWorkspaceTop();
        }
      });
    } else if (highlightQuery) {
      requestAnimationFrame(() => {
        const firstMark = detailContainer.querySelector('mark');
        if (firstMark && typeof firstMark.scrollIntoView === 'function') {
          firstMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          scrollWorkspaceTop();
        }
      });
    } else {
      scrollWorkspaceTop();
    }
  }

  function closeSessionPage() {
    const listShell = document.getElementById("sessionsListShell");
    const detailContainer = document.getElementById("sessionInlineDetailContainer");
    if (detailContainer) {
      detailContainer.classList.add("hidden");
      detailContainer.innerHTML = "";
    }
    if (listShell) listShell.classList.remove("hidden");
    if (typeof closeSkillInspector === 'function') {
      closeSkillInspector();
    }
  }

  if (typeof window !== 'undefined' && !window.__omsEscBound) {
    window.__omsEscBound = true;
    window.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && String(e.key || "").toLowerCase() === "k") {
        e.preventDefault();
        if (typeof window.openSpotlightSearch === "function" && typeof window.closeSpotlightSearch === "function") {
          const spot = document.getElementById("spotlightSearchModal");
          const isOpen = spot && !spot.classList.contains("hidden");
          if (isOpen) {
            window.closeSpotlightSearch();
          } else {
            window.openSpotlightSearch("all");
          }
        } else {
          const s = document.getElementById("skillSearchInput");
          if (s) s.focus();
        }
        return;
      }
      if (e.key !== "Escape") return;

      // Close strictly in visual z-index order (topmost overlay first)
      const lightbox = document.getElementById("imageLightboxModal");
      if (lightbox && !lightbox.classList.contains("hidden") && typeof window.closeImageLightbox === "function") {
        e.preventDefault();
        window.closeImageLightbox();
        return;
      }
      const spotlight = document.getElementById("spotlightSearchModal");
      if (spotlight && !spotlight.classList.contains("hidden") && typeof window.closeSpotlightSearch === "function") {
        e.preventDefault();
        window.closeSpotlightSearch();
        return;
      }
      const highZModals = [
        ["updatePromptModal", "closeUpdatePromptModal"],
        ["scanRuleAddDirModal", "closeScanRuleAddModal"],
        ["customScanDirsModal", "closeCustomScanDirsModal"],
        ["registriesModal", "closeRegistriesModal"]
      ];
      for (const [modalId, closeFn] of highZModals) {
        const el = document.getElementById(modalId);
        if (el && !el.classList.contains("hidden") && typeof window[closeFn] === "function") {
          e.preventDefault();
          window[closeFn]();
          return;
        }
      }
      const drawer = document.getElementById("skillPopover");
      if (drawer && drawer.classList.contains("active") && typeof window.closeSkillInspector === "function") {
        e.preventDefault();
        window.closeSkillInspector();
        return;
      }
      const detailModal = document.getElementById("scanDetailModal");
      if (detailModal && !detailModal.classList.contains("hidden") && typeof window.closeScanDetailModal === "function") {
        e.preventDefault();
        window.closeScanDetailModal();
      }
    });
  }

  function toggleSessionExpand(sessionId) {
    openSessionPage(sessionId);
  }

  function expandAllSessions() {}

  function collapseAllSessions() {
    closeSessionPage();
  }

  function toggleHasResponseFilter() {
    sessionOnlyHasResponse = !sessionOnlyHasResponse;
    sessionsPage = 1;
    const btn = document.getElementById("sessionHasRespToggleBtn");
    if (btn) {
      if (sessionOnlyHasResponse) {
        btn.className = "flex-shrink-0 px-2.5 py-1.5 rounded-lg border text-xs font-mono transition flex items-center space-x-1 bg-brand-600/30 border-brand-500 text-brand-300 font-bold shadow-sm";
      } else {
        btn.className = "flex-shrink-0 px-2.5 py-1.5 rounded-lg border text-xs font-mono transition flex items-center space-x-1 bg-dark-950 border-dark-700 text-slate-400 hover:text-slate-200";
      }
    }
    renderSessionsView();
  }

  // Helpers
  function getEditorBadgeColor(ed) {
    if (typeof window !== 'undefined' && typeof window.getEditorBadgeColor === 'function' && window.getEditorBadgeColor !== getEditorBadgeColor) {
      return window.getEditorBadgeColor(ed);
    }
    switch (ed) {
      case "antigravity": return "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30";
      case "claude": return "bg-purple-500/20 text-purple-300 border border-purple-500/30";
      case "codex": return "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30";
      case "qoder": return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30";
      default: return "bg-slate-500/20 text-slate-300 border border-slate-500/30";
    }
  }

  function getEditorDisplayName(ed) {
    if (typeof window !== 'undefined' && typeof window.getEditorDisplayName === 'function' && window.getEditorDisplayName !== getEditorDisplayName) {
      return window.getEditorDisplayName(ed);
    }
    switch (ed) {
      case "antigravity": return "Antigravity";
      case "claude": return "Claude Code";
      case "codex": return "Codex";
      case "qoder": return "Qoder";
      default: return ed;
    }
  }

  function searchSpotlight(query, tab = "all", limit = 40) {
    const tokens = tokenizeSearchQuery(query);
    const items = [];

    if (tab === "all" || tab === "skills") {
      const allSkills = Object.values(fusedSkillsMap || {});
      for (const s of allSkills) {
        const editorDisplay = s.editor && typeof getEditorDisplayName === 'function' ? getEditorDisplayName(s.editor) : "";
        const installedStr = Array.isArray(s.installed_editors) ? s.installed_editors.join(" ") : "";
        const triggersStr = Array.isArray(s.triggers) ? s.triggers.join(" ") : "";
        const promptsArr = getSortedPromptsForSkill(s);
        const promptsStr = promptsArr.map(p => `${p.tag || ""} ${p.prompt || ""}`).join(" ");
        const desc = (_isZh() ? (s.description_zh || s.description) : (s.description_en || s.description)) || "";

        let score = 0;
        let matchSource = "";
        let snippet = desc;

        if (tokens.length === 0) {
          score = (s.name === "ohmyskills" ? 1000 : 0) + Number(s.total_count || 0) * 2 + (s.skill_type === "builtin" ? 1 : 0);
          matchSource = _bi("常用技能", "Popular Skill");
        } else {
          const nameScore = scoreFieldTokens(s.name, tokens, 180, 50, 16);
          const trigScore = scoreFieldTokens(triggersStr, tokens, 75, 28, 10);
          const descScore = scoreFieldTokens(`${s.description_zh || ""} ${s.description_en || ""} ${s.description || ""}`, tokens, 45, 18, 6);
          const promptScore = scoreFieldTokens(promptsStr, tokens, 30, 12, 0);
          const edScore = scoreFieldTokens(`${s.editor || ""} ${editorDisplay} ${installedStr}`, tokens, 25, 10, 0);
          score = nameScore + trigScore + descScore + promptScore + edScore;
          if (score <= 0) continue;
          const exactBoost = String(s.name || "").toLowerCase() === String(query || "").trim().toLowerCase() ? 160 : 0;
          score += exactBoost + Math.min(20, Number(s.total_count || 0) * 0.5);

          if (nameScore >= trigScore && nameScore >= descScore) {
            matchSource = _bi("技能名命中", "Name Match");
          } else if (trigScore >= descScore && trigScore >= promptScore) {
            matchSource = _bi("触发词命中", "Trigger Match");
            snippet = triggersStr;
          } else if (promptScore > descScore) {
            matchSource = _bi("提示词命中", "Prompt Match");
            const matchedPrompt = promptsArr.find(p => tokens.some(t => String(p.prompt || "").toLowerCase().includes(t)));
            if (matchedPrompt) snippet = matchedPrompt.prompt;
          } else {
            matchSource = _bi("描述命中", "Description Match");
          }
        }

        items.push({
          kind: "skill",
          score,
          id: s.name,
          title: s.name,
          subtitle: `${s.domain_name || s.domain || ""} · ${Number(s.total_count || 0)} ${_bi('次调用', 'calls')}`,
          snippet: String(snippet || "").replace(/\s+/g, " ").slice(0, 180),
          matchSource,
          editor: s.editor || (Array.isArray(s.installed_editors) && s.installed_editors[0]) || ""
        });
      }
    }

    if (tab === "all" || tab === "sessions") {
      const groups = (rawAnalytics && rawAnalytics.sessions_tree) || [];
      for (const g of groups) {
        const editorName = typeof getEditorDisplayName === 'function' ? getEditorDisplayName(g.editor) : (g.editor || "");
        const groupSkills = (g.skills_used || []).join(" ");
        const msgs = Array.isArray(g.messages) ? g.messages : [];

        let bestTurnIdx = -1;
        let bestTurnScore = 0;
        let bestTurnSnippet = "";

        for (let idx = 0; idx < msgs.length; idx++) {
          const m = msgs[idx];
          const promptTxt = String(m.user_prompt || "");
          const respTxt = String(m.assistant_response || "");
          const mSkills = String(m.matched_skill || "");
          if (tokens.length === 0) {
            if (idx === 0) {
              bestTurnIdx = 0;
              bestTurnSnippet = promptTxt || respTxt;
            }
            continue;
          }
          const tScore =
            scoreFieldTokens(mSkills, tokens, 70, 26, 6) +
            scoreFieldTokens(promptTxt, tokens, 60, 22, 0) +
            scoreFieldTokens(respTxt, tokens, 30, 12, 0);
          if (tScore > bestTurnScore) {
            bestTurnScore = tScore;
            bestTurnIdx = idx;
            bestTurnSnippet = promptTxt && tokens.some(t => promptTxt.toLowerCase().includes(t))
              ? promptTxt
              : (respTxt || promptTxt);
          }
        }

        let score = 0;
        let matchSource = "";
        if (tokens.length === 0) {
          score = Number(g.last_time || 0) / 1e7 + msgs.length * 0.5;
          matchSource = _bi("最近会话", "Recent Chat");
          bestTurnSnippet = (msgs[0] && (msgs[0].user_prompt || msgs[0].assistant_response)) || g.session_title || "";
        } else {
          const titleScore = scoreFieldTokens(g.session_title || "", tokens, 110, 40, 12);
          const skillsScore = scoreFieldTokens(groupSkills, tokens, 80, 28, 8);
          const edScore = scoreFieldTokens(`${g.editor || ""} ${editorName} ${g.session_id || ""}`, tokens, 45, 16, 0);
          score = titleScore + skillsScore + edScore + bestTurnScore;
          if (score <= 0) continue;

          if (titleScore >= bestTurnScore && titleScore >= skillsScore) {
            matchSource = _bi("标题命中", "Title Match");
          } else if (skillsScore > bestTurnScore) {
            matchSource = _bi("关联技能命中", "Skill Match");
          } else {
            matchSource = _bi(`第 #${bestTurnIdx + 1} 轮命中`, `Turn #${bestTurnIdx + 1}`);
          }
        }

        items.push({
          kind: "session",
          score,
          id: g.session_id,
          turnIndex: bestTurnIdx,
          title: g.session_title || g.session_id,
          subtitle: `${editorName} · ${g.formatted_last_time || "-"} · ${g.message_count || msgs.length} ${_bi('轮', 'turns')}`,
          snippet: String(bestTurnSnippet || "").replace(/\s+/g, " ").slice(0, 180),
          matchSource,
          editor: g.editor || ""
        });
      }
    }

    items.sort((a, b) => b.score - a.score);
    return items.slice(0, limit);
  }

  function getFusedSkill(name) {
    return fusedSkillsMap[name] || null;
  }

  return {
    init,
    getTabFromHash,
    switchTab,
    toggleTopBanner,
    renderTopBanner,
    renderGlobalHUD,
    renderDashboardView,
    renderSkillsFusedCards,
    renderSessionsView,
    setDomainFilter,
    setSkillTypeFilter,
    setSkillSearch,
    setSkillSort,
    setEditorFilter,
    resetSkillFilters,
    setSessionEditorFilter,
    setSessionSkillFilter,
    setSessionSearch,
    setSessionViewMode,
    setSessionSortBy,
    setSessionAssocFilter,
    toggleHasResponseFilter,
    toggleSessionExpand,
    openSessionPage,
    closeSessionPage,
    expandAllSessions,
    collapseAllSessions,
    toggleContentExpansion,
    renderMarkdown,
    highlightKeywords,
    searchSpotlight,
    getFusedSkill,
    getSessionGroup: (sessionId) => ((rawAnalytics && rawAnalytics.sessions_tree) || []).find(item => item.session_id === sessionId) || null,
    getSessionJumpMeta,
    getEditorDisplayName,
    compareAssistantsByUsageAndPriority,
    getSortedPromptsForSkill,
    isMeaninglessPrompt,
    formatExecutablePrompt,
    escapeHtml,
    escapeQuotes,
    pathBasename,
    registerAction,
    refreshViaScan,
    renderPaginationBar,
    setDashboardFocusEditor,
    jumpDashboardToSkills,
    jumpDashboardToSessions,
    getScanRulesConfig: () => scanRulesConfig,
    setScanRulesConfig: (cfg) => { scanRulesConfig = cfg; },
    getScanHistory: () => scanHistory,
    setScanHistory: (items) => { scanHistory = Array.isArray(items) ? items : []; },
    getAutoScanConfig: () => autoScanConfig,
    setAutoScanConfig: (cfg) => {
      if (cfg) autoScanConfig = cfg;
      restartAutoScanTimer();
    }
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  const _g = typeof globalThis !== 'undefined' ? globalThis : global;
  _g._isZh = _isZh;
  _g._bi = _bi;
  _g.Toast = Toast;
  _g.refreshIcons = refreshIcons;
  _g.AnalyticsEngine = AnalyticsEngine;
  const _guide = require('./views/guide.js');
  const _inspectors = require('./views/inspectors.js');
  const _updater = require('./views/updater.js');
  require('./views/scans.js');
  require('./views/spotlight.js');
  module.exports = {
    AnalyticsEngine,
    Toast,
    GUIDE_PROMPT_TEXT: _guide.GUIDE_PROMPT_TEXT,
    copyGuidePrompt: _guide.copyGuidePrompt,
    copyGuidePromptAndGo: _guide.copyGuidePromptAndGo,
    openResponseInspector: _inspectors.openResponseInspector,
    toggleAnswerPreview: _inspectors.toggleAnswerPreview,
    renderMarkdown: AnalyticsEngine.renderMarkdown,
    toggleContentExpansion: AnalyticsEngine.toggleContentExpansion,
    escapeQuotes: AnalyticsEngine.escapeQuotes,
    pathBasename: AnalyticsEngine.pathBasename,
    getCliUpgradeCommand: _updater.resolveCliUpgradeCommand,
    compareAssistantsByUsageAndPriority: AnalyticsEngine.compareAssistantsByUsageAndPriority,
    getSessionJumpMeta: AnalyticsEngine.getSessionJumpMeta,
    shouldAutoPromptUpdate: _updater.shouldAutoPromptUpdate
  };
}
