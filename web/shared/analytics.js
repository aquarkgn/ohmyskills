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
            <button onclick="switchMainTab('guide')" class="px-2.5 py-1 text-xs rounded bg-dark-950 hover:bg-dark-800 text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 font-medium transition flex items-center space-x-1">
              <i data-lucide="compass" class="w-3 h-3"></i>
              <span>前往完整使用引导 →</span>
            </button>
            <button onclick="toggleTopBanner()" class="p-1 rounded hover:bg-dark-800 text-slate-400 hover:text-slate-200 transition" title="展开更多指引">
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
              <button onclick="switchMainTab('guide')" class="px-2.5 py-1 text-xs rounded bg-dark-950 hover:bg-dark-800 text-cyan-300 border border-cyan-500/30 transition flex items-center space-x-1">
                <i data-lucide="compass" class="w-3 h-3"></i>
                <span>查看极简两步使用引导</span>
              </button>
              <button onclick="toggleTopBanner()" class="p-1 rounded hover:bg-dark-800 text-slate-400 hover:text-slate-200 transition" title="收起为单行条">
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
          <button onclick="AnalyticsEngine.closeSessionPage()" class="px-2.5 py-1 rounded-lg bg-dark-900 hover:bg-dark-800 text-slate-200 border border-dark-700 text-xs font-mono transition flex items-center space-x-1">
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

const GUIDE_UNIVERSAL_PROMPT_TEXT = `请帮我检查电脑上已经装好的技能和 AI 助手同步情况，之后按下面顺序配合我干活：
1. 【先检查同步】确认我当前用的 AI 助手已经连上 OhMySkills 的本机技能库。如果还有本地技能没同步过来，先列出清单让我确认，再同步好（不会覆盖我原本自己写的文件）。
2. 【优先用现成的】听完我的需求后，先翻一下我电脑里已经有的技能，有能用的就直接照着做。
3. 【没有就去平台找】如果本机没有现成技能，帮我去 skills.sh、cursor.directory、Smithery 或 GitHub 找评价高、近期还在更新的开源技能，挑出 2 个对比优缺点并检查脚本安不安全，我确认后再下载到本机并同步给所有 AI 助手。
4. 【做完留下来】如果这次摸索出一套以后还会重复用的做法，问我一句要不要存成新技能，方便我下次换别的 AI 助手时直接接着用。

请先告诉我你现在能看到哪些本地技能，我准备好发任务了。`;

// 兼容旧引用：保留 GUIDE_PROMPT_MODES 映射到通用接入提示词
const GUIDE_PROMPT_MODES = {
  init: {
    id: 'init',
    label: '一键通用引导',
    hint: '— 一段话搞定本地检查、平台找技能与多助手同步',
    text: GUIDE_UNIVERSAL_PROMPT_TEXT
  }
};

const GUIDE_PROMPT_TEXT = GUIDE_UNIVERSAL_PROMPT_TEXT;

const GUIDE_COMMON_SCENES = [
  // 多助手同步 (4)
  {
    id: 'sync-new-assistant',
    category: 'sync',
    categoryLabel: '多助手同步',
    title: '新装了 AI 助手，把以前的技能带过去',
    tags: ['刚装软件', '同步'],
    prompt: '我刚装了一个新的 AI 助手，请帮我查看电脑里已经整理好的技能，先预览一遍同步清单，确认不会覆盖原来已有的配置后，把所有技能同步到这个新助手里。'
  },
  {
    id: 'sync-troubleshoot',
    category: 'sync',
    categoryLabel: '多助手同步',
    title: '技能在这个助手能用、另一个没反应',
    tags: ['排查', '修复'],
    prompt: '帮我查一下「{技能名称}」为什么在当前 AI 助手里没生效：看看它的存放路径对不对、触发说明清不清楚，检查完直接告诉我怎么修，或者帮我修复对齐。'
  },
  {
    id: 'sync-dedup-cleanup',
    category: 'sync',
    categoryLabel: '多助手同步',
    title: '本机多个文件夹有重复技能，合并整理',
    tags: ['去重', '清理'],
    prompt: '帮我扫一遍电脑里各个 AI 助手的技能目录，找出名字相同、版本不一样或者链接已经失效的技能，列出来让我看看哪个是最新版的，先备份旧文件再只留一份标准版。'
  },
  {
    id: 'sync-backup-restore',
    category: 'sync',
    categoryLabel: '多助手同步',
    title: '先备份再统一对齐全部助手的技能',
    tags: ['安全备份', '全端'],
    prompt: '准备把我本地所有的技能统一同步给本机所有 AI 助手。请先预览有哪些差异，帮我确认已有备份，再执行对齐，保证不会误删任何原有文件夹。'
  },

  // 找回对话 (4)
  {
    id: 'history-find-prompt',
    category: 'history',
    categoryLabel: '找回对话',
    title: '找回以前在别的助手里用过的好提示词',
    tags: ['找记录', '复用'],
    prompt: '我之前在别的 AI 助手里用「{关键词或任务名称}」跑通过一套不错的方法，但现在找不到了。请帮我结合 OhMySkills 对话记录里导出的内容或本地历史日志，把当时管用的提问方式提炼出来，改写成今天能直接用的模板。'
  },
  {
    id: 'history-save-as-skill',
    category: 'history',
    categoryLabel: '找回对话',
    title: '把刚才聊顺的步骤存成技能，全助手共用',
    tags: ['沉淀', '存技能'],
    prompt: '把我们刚才（或下面这段历史对话里）反复试出来的正确步骤、注意事项和检查清单，整理成一个标准的 SKILL.md 技能存进本机技能库，并同步给我的其他 AI 助手。'
  },
  {
    id: 'history-handoff-context',
    category: 'history',
    categoryLabel: '找回对话',
    title: '换另一个 AI 助手接着干，生成简短交接',
    tags: ['换助手', '交接'],
    prompt: '现在要换到另一个 AI 助手继续处理手头的任务。请把目前改过哪些文件、排除了哪些错误原因、还卡在哪一步以及接下来要验证什么，写成 300 字以内的交接说明，方便我直接复制过去接着做。'
  },
  {
    id: 'history-weekly-summary',
    category: 'history',
    categoryLabel: '找回对话',
    title: '汇总这周在不同助手里做完的事情',
    tags: ['周报', '复盘'],
    prompt: '结合我这周的本地代码提交记录，以及本机各个 AI 助手最近几天的对话主题，按项目帮我整理一份周报：这周做完了什么、解决了什么问题、下周准备做什么。'
  },

  // 技能平台 (4)
  {
    id: 'download-discover-install',
    category: 'download',
    categoryLabel: '技能平台',
    title: '本地没有这个能力，去技能平台找并装好',
    tags: ['热门', '找技能'],
    prompt: '我想实现「{具体需求，比如整理发票、写接口测试}」。先查查我电脑里有没有现成技能；没有的话，帮我去 skills.sh、cursor.directory、Smithery 和 GitHub 找用的人多、最近有更新的开源技能，对比 2 个候选后下载到本机并同步给所有 AI 助手。'
  },
  {
    id: 'download-security-check',
    category: 'download',
    categoryLabel: '技能平台',
    title: '网上下载的技能，启用前先查安不安全',
    tags: ['防偷传', '安全'],
    prompt: '在正式启用这个新下载的技能前，先帮我检查里面的说明和附带脚本：有没有删文件、改系统关键设置、读取本机密码密钥或者偷偷往外部网站发数据的代码，确认安全后再同步给其他助手。'
  },
  {
    id: 'download-github-import',
    category: 'download',
    categoryLabel: '技能平台',
    title: '把别人分享的 GitHub 技能链接装进本机',
    tags: ['GitHub', '导入'],
    prompt: '请帮我把这个开源技能地址导入电脑的技能库，检查里面的 SKILL.md 和附属脚本是否完整、安全，确认没问题后刷新本地列表并同步到我常用的 AI 助手：{贴入链接}'
  },
  {
    id: 'download-batch-update',
    category: 'download',
    categoryLabel: '技能平台',
    title: '看看以前下载的开源技能有没有新版',
    tags: ['检查更新', '维护'],
    prompt: '帮我查一下本机技能库里从开源平台下载来的技能，对比原仓库最近有没有修 Bug 或更新说明，先列出变动摘要给我看，我确认后再更新并重新同步。'
  },

  // 写代码查错 (4)
  {
    id: 'dev-project-setup',
    category: 'dev',
    categoryLabel: '写代码查错',
    title: '新建或接手项目，配好匹配的编码规范',
    tags: ['规范', '项目'],
    prompt: '帮我看看当前项目用了哪些技术栈，从我本机已有的技能里挑出最匹配的一套规范，避免把不相干的规则全塞进对话框里影响回答质量。'
  },
  {
    id: 'dev-debug-root-cause',
    category: 'dev',
    categoryLabel: '写代码查错',
    title: '遇到报错，按本地排障技能定位真实原因',
    tags: ['修 Bug', '排查'],
    prompt: '下面这个报错总是修不干净。先查查本机有没有调试或排障类技能，按步骤找出真正出问题的代码位置和触发条件，给出最小修改方案并帮我跑命令验证。'
  },
  {
    id: 'dev-code-review',
    category: 'dev',
    categoryLabel: '写代码查错',
    title: '提交代码前做一次风险检查和漏测提醒',
    tags: ['检查', '质量'],
    prompt: '用本机的代码审查技能帮我过一遍刚改完的内容：有没有重复逻辑、边界情况漏判、敏感信息泄露风险，以及还需要补哪几条最直接的测试。'
  },
  {
    id: 'dev-repo-tour',
    category: 'dev',
    categoryLabel: '写代码查错',
    title: '快速看懂一个陌生项目的结构',
    tags: ['读源码', '上手'],
    prompt: '我刚打开一个陌生代码库，帮我用简洁的大白话梳理出它的目录分工、核心启动入口、数据流向以及本地怎么跑起来。'
  },

  // 日常办公 (6)
  {
    id: 'office-meeting-minutes',
    category: 'office',
    categoryLabel: '日常办公',
    title: '会议录音文字整理出结论和待办',
    tags: ['会议', '待办'],
    prompt: '把下面这段零散的会议记录整理成三部分：已经拍板的结论、接下来谁在什么时候前要做什么待办、以及需要提前留意的风险。'
  },
  {
    id: 'office-pdf-summary',
    category: 'office',
    categoryLabel: '日常办公',
    title: '长文档、合同或行业报告快速抓重点',
    tags: ['文档', '提炼'],
    prompt: '快速读完下面这份长文档或合同，用 500 字以内告诉我核心讲了什么、有哪些关键数字对比，以及容易踩坑的条款。'
  },
  {
    id: 'office-excel-clean',
    category: 'office',
    categoryLabel: '日常办公',
    title: 'Excel / CSV 表格去重清洗并画统计图',
    tags: ['表格', '图表'],
    prompt: '帮我处理这份本地 Excel 或 CSV 数据：去掉重复行和明显异常值，按我需要的维度汇总统计，并输出一张清晰好懂的图表。'
  },
  {
    id: 'office-email-polish',
    category: 'office',
    categoryLabel: '日常办公',
    title: '把口语草稿改成得体的工作邮件',
    tags: ['邮件', '润色'],
    prompt: '把我下面写的这几句大白话草稿，改写为一封客气、干脆、不啰嗦的中文或英文工作邮件，让对方一眼看懂接下来要配合做什么。'
  },
  {
    id: 'office-video-script',
    category: 'office',
    categoryLabel: '日常办公',
    title: '写短视频口播稿和画面分镜提示',
    tags: ['短视频', '脚本'],
    prompt: '围绕这个主题帮我写一份短视频脚本：前 3 秒怎么留住人、逐字怎么念才像平时说话、以及每一段画面上放什么内容。'
  },
  {
    id: 'office-image-cover',
    category: 'office',
    categoryLabel: '日常办公',
    title: '抠图去背景或整理封面海报文案',
    tags: ['图片', '封面'],
    prompt: '找一个本地或开源图片处理技能，帮我把产品图背景去掉导出透明底，或者根据这组卖点生成高点击率的封面标题和排版建议。'
  }
];

let _activeGuideTab = 'quickstart';
let _activeGuideMode = 'init';
let _activeGuideSceneCat = 'all';
let _guideSceneSearch = '';
let _guideSceneIncludePrefix = true;

const GUIDE_OHMYSKILLS_PREFIX = '请先确认我电脑上已经整理好的本地技能，有现成的就直接用；如果没有，再去技能平台找评分高、安全的新技能下载到本地并同步给所有 AI 助手：';

const GUIDE_UNIVERSAL_PROMPT_TEXT_EN = `Please check the local skills and AI assistant sync status on my computer, then work with me in this order:
1. [Check Sync] Verify that my current AI assistant is connected to the local OhMySkills vault. If any local skills are not synced yet, list them for my confirmation before syncing (without overwriting my own custom files).
2. [Local First] When I give you a task, check my local skills first and apply any matching skill directly.
3. [Search Hubs] If no local skill matches, search skills.sh, cursor.directory, Smithery, or GitHub for well-rated, actively maintained open-source skills, compare the top 2 options, audit script safety, and install & sync across assistants once I confirm.
4. [Save Workflows] If we discover a reusable workflow, ask if I want to save it as a new skill so I can reuse it in other AI assistants later.

Tell me which local skills you can see right now—I'm ready to start.`;

const GUIDE_OHMYSKILLS_PREFIX_EN = 'First check my local skills; if a matching skill exists, use it directly. Otherwise, search public skill hubs for a high-rated, safe skill, install it locally, and sync across all AI assistants:';

const GUIDE_COMMON_SCENES_EN = {
  'sync-new-assistant': { categoryLabel: 'Sync', title: 'Sync existing skills to a newly installed AI assistant', tags: ['New App', 'Sync'], prompt: 'I just installed a new AI assistant. Please inspect my local skill vault, preview the sync list to ensure existing files are safe, and sync all skills to the new assistant.' },
  'sync-troubleshoot': { categoryLabel: 'Sync', title: 'Skill works in one assistant but not another', tags: ['Debug', 'Fix'], prompt: 'Check why "{skill_name}" is not triggering in my current AI assistant: verify its folder path and trigger description, then tell me how to fix or align it.' },
  'sync-dedup-cleanup': { categoryLabel: 'Sync', title: 'Deduplicate overlapping skills across folders', tags: ['Dedup', 'Clean'], prompt: 'Scan all AI assistant skill folders on my machine, find duplicate names, mismatched versions, or broken symlinks, back up old files, and keep one canonical version.' },
  'sync-backup-restore': { categoryLabel: 'Sync', title: 'Back up first, then align all assistants', tags: ['Backup', 'All'], prompt: 'Prepare to sync all my local skills across every installed AI assistant. Preview the diff first, confirm backups are in place, and align without deleting custom folders.' },
  'history-find-prompt': { categoryLabel: 'History', title: 'Recover a great prompt used in another assistant', tags: ['Search', 'Reuse'], prompt: 'I previously solved "{keyword_or_task}" well in another AI assistant. Search my OhMySkills chat logs and distill that working prompt into a reusable template for today.' },
  'history-save-as-skill': { categoryLabel: 'History', title: 'Turn a working chat into a reusable SKILL.md', tags: ['Save', 'Skill'], prompt: 'Extract the verified steps, caveats, and checklist from this conversation into a standard SKILL.md skill in my local vault and sync it to my other AI assistants.' },
  'history-handoff-context': { categoryLabel: 'History', title: 'Generate a short handoff note for another assistant', tags: ['Handoff', 'Brief'], prompt: 'I am switching to another AI assistant for this task. Summarize modified files, ruled-out causes, current blocker, and next verification step in under 300 words.' },
  'history-weekly-summary': { categoryLabel: 'History', title: 'Compile a weekly report across assistants', tags: ['Report', 'Review'], prompt: 'Combine this week\'s local git commits with recent chat topics across my AI assistants and draft a project-by-project weekly summary (done, fixed, next).' },
  'download-find-best': { categoryLabel: 'Skill Hubs', title: 'Find & compare top skills for a task', tags: ['Search', 'Compare'], prompt: 'Search skills.sh, cursor.directory, Smithery, and GitHub for "{task_or_domain}" skills. Compare the top 2 by stars and recent updates, audit safety, and install on my confirmation.' },
  'download-security-audit': { categoryLabel: 'Skill Hubs', title: 'Audit a third-party skill before installing', tags: ['Security', 'Audit'], prompt: 'Before installing this third-party skill, inspect its SKILL.md and scripts for hidden network calls, credential access, or destructive commands, and give a clear verdict.' },
  'download-update-hub': { categoryLabel: 'Skill Hubs', title: 'Check installed hub skills for updates', tags: ['Update', 'Sync'], prompt: 'Check which installed skills came from public hubs, see if newer versions exist, summarize any breaking changes, and update & re-sync after I confirm.' },
  'download-create-custom': { categoryLabel: 'Skill Hubs', title: 'Scaffold a new custom skill from scratch', tags: ['Create', 'Template'], prompt: 'Create a clean SKILL.md skill for "{workflow_name}" with clear trigger rules, step-by-step instructions, and verification checks, then sync it across all assistants.' },
  'dev-bug-root-cause': { categoryLabel: 'Coding', title: 'Trace root cause of an error or stack trace', tags: ['Debug', 'Root Cause'], prompt: 'Trace the root cause of this error instead of patching symptoms. Identify the exact failing boundary, list verified evidence, and propose the minimal fix.' },
  'dev-code-review': { categoryLabel: 'Coding', title: 'Review my current diff before committing', tags: ['Review', 'Quality'], prompt: 'Review my current git diff for correctness bugs, edge cases, security risks, and unnecessary complexity. Keep feedback concise and actionable.' },
  'dev-write-tests': { categoryLabel: 'Coding', title: 'Add targeted unit / integration tests', tags: ['Testing', 'Verify'], prompt: 'Write focused tests covering the happy path and key edge/error cases for the recent changes, then run them and report the exact results.' },
  'dev-refactor-safe': { categoryLabel: 'Coding', title: 'Safely refactor a complex module', tags: ['Refactor', 'Clean'], prompt: 'Refactor this module to eliminate duplication and flatten nesting while preserving all public interfaces and behavior. Verify with existing tests.' },
  'office-weekly-report': { categoryLabel: 'Office', title: 'Turn scattered notes into a weekly report', tags: ['Report', 'Writing'], prompt: 'Organize these raw notes and commit logs into a crisp weekly report with Key Outcomes, In Progress, Risks, and Next Week Plan.' },
  'office-meeting-minutes': { categoryLabel: 'Office', title: 'Extract action items from meeting notes', tags: ['Meeting', 'TODO'], prompt: 'Turn this meeting transcript into structured minutes: Decisions Made, Action Items (Owner + Deadline), and Open Questions.' },
  'office-doc-polish': { categoryLabel: 'Office', title: 'Rewrite technical notes into clear prose', tags: ['Writing', 'Polish'], prompt: 'Rewrite this technical draft into clear, concise, human-sounding documentation without jargon or filler.' },
  'office-mermaid-chart': { categoryLabel: 'Office', title: 'Generate a clean architecture or flow diagram', tags: ['Diagram', 'Mermaid'], prompt: 'Turn this workflow description into a clean Mermaid flowchart/sequence diagram with clear node labels and error branches.' },
  'office-video-script': { categoryLabel: 'Office', title: 'Write a short video script & storyboard', tags: ['Video', 'Script'], prompt: 'Write a short video script for this topic: a 3-second hook, natural spoken lines, and visual cues for each scene.' },
  'office-image-cover': { categoryLabel: 'Office', title: 'Remove image background or draft cover copy', tags: ['Image', 'Cover'], prompt: 'Use a local or open-source image skill to remove the product background cleanly, or draft high-CTR cover headlines and layout suggestions.' }
};

function switchGuideMainTab(tabName) {
  if (tabName === 'scenarios') {
    _activeGuideTab = 'scenarios';
    if (typeof switchMainTab === 'function') {
      switchMainTab('scenarios');
    }
    return;
  }
  _activeGuideTab = 'quickstart';
  if (typeof switchMainTab === 'function') {
    switchMainTab('guide');
  }
}

function getActiveGuidePromptText() {
  return _isZh() ? GUIDE_UNIVERSAL_PROMPT_TEXT : GUIDE_UNIVERSAL_PROMPT_TEXT_EN;
}

function selectGuidePromptMode(modeId) {
  _activeGuideMode = modeId || 'init';
  renderGuidePromptMode();
}

function renderGuidePromptMode() {
  const box = document.getElementById('guidePromptBox');
  if (box) box.textContent = getActiveGuidePromptText();
}

function setGuideSceneCategory(cat) {
  _activeGuideSceneCat = cat || 'all';
  renderGuideCommonScenes();
}

function filterGuideScenes(query) {
  _guideSceneSearch = String(query || '').trim().toLowerCase();
  renderGuideCommonScenes();
}

function toggleGuideScenePrefix(checked) {
  _guideSceneIncludePrefix = Boolean(checked);
  renderGuideCommonScenes();
}

function getGuideSceneCopyText(scene) {
  if (!scene) return '';
  const enScene = !_isZh() && GUIDE_COMMON_SCENES_EN[scene.id];
  const promptText = enScene ? enScene.prompt : scene.prompt;
  if (!_guideSceneIncludePrefix) return promptText;
  const prefix = _isZh() ? GUIDE_OHMYSKILLS_PREFIX : GUIDE_OHMYSKILLS_PREFIX_EN;
  return `${prefix}\n${promptText}`;
}

function copyGuideScenePrompt(sceneId, btnEl) {
  const scene = GUIDE_COMMON_SCENES.find(item => item.id === sceneId);
  if (!scene) return;
  const text = getGuideSceneCopyText(scene);
  Toast.copy(text, true);
  if (btnEl) {
    const labelEl = btnEl.querySelector('[data-copy-label]');
    if (labelEl) {
      const prev = labelEl.textContent;
      labelEl.textContent = _bi('已复制', 'Copied');
      setTimeout(() => {
        labelEl.textContent = prev;
      }, 1200);
    }
  }
}

function renderGuideCommonScenes() {
  const grid = document.getElementById('guideCommonScenesGrid');
  if (!grid) return;

  const catLabels = {
    all: { zh: '全部场景', en: 'All' },
    sync: { zh: '多助手同步', en: 'Sync' },
    history: { zh: '找回对话', en: 'History' },
    download: { zh: '技能平台', en: 'Skill Hubs' },
    dev: { zh: '写代码查错', en: 'Coding' },
    office: { zh: '日常办公', en: 'Office' }
  };

  document.querySelectorAll('.guide-scene-cat-btn').forEach(btn => {
    const cat = btn.getAttribute('data-scene-cat');
    const isActive = cat === _activeGuideSceneCat;
    const catCount = cat === 'all' ? GUIDE_COMMON_SCENES.length : GUIDE_COMMON_SCENES.filter(s => s.category === cat).length;
    if (catLabels[cat]) {
      btn.textContent = `${_isZh() ? catLabels[cat].zh : catLabels[cat].en} (${catCount})`;
    }
    if (isActive) {
      btn.className = 'guide-scene-cat-btn active px-3 py-1 rounded-full text-xs font-bold bg-brand-600 text-white shadow-sm transition';
      btn.removeAttribute('style');
    } else {
      btn.className = 'guide-scene-cat-btn px-3 py-1 rounded-full text-xs font-medium border transition hover:border-emerald-500/40';
      btn.setAttribute('style', 'background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);');
    }
  });

  const filtered = GUIDE_COMMON_SCENES.filter(scene => {
    const catMatch = _activeGuideSceneCat === 'all' || scene.category === _activeGuideSceneCat;
    if (!catMatch) return false;
    if (!_guideSceneSearch) return true;
    const enScene = GUIDE_COMMON_SCENES_EN[scene.id];
    const haystack = `${scene.title} ${scene.categoryLabel} ${scene.tags.join(' ')} ${scene.prompt} ${enScene ? `${enScene.title} ${enScene.categoryLabel} ${enScene.tags.join(' ')} ${enScene.prompt}` : ''}`.toLowerCase();
    return haystack.includes(_guideSceneSearch);
  });

  const countBadge = document.getElementById('guideScenesCountBadge');
  if (countBadge) {
    countBadge.textContent = _bi(`共 ${filtered.length} 条`, `${filtered.length} prompts`);
  }

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-full p-6 rounded-xl border text-center text-xs" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);">${_bi(`未找到匹配的常用场景，可清空搜索词或切换分类查看全部 ${GUIDE_COMMON_SCENES.length} 个高频提示词。`, `No matching scenarios found. Clear search or switch category to view all ${GUIDE_COMMON_SCENES.length} prompts.`)}</div>`;
    return;
  }

  const catColorMap = {
    sync: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
    history: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30',
    download: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
    dev: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
    office: 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30'
  };

  grid.innerHTML = filtered.map(scene => {
    const catBadgeCls = catColorMap[scene.category] || 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30';
    const enScene = !_isZh() && GUIDE_COMMON_SCENES_EN[scene.id];
    const displayCat = enScene ? enScene.categoryLabel : scene.categoryLabel;
    const displayTitle = enScene ? enScene.title : scene.title;
    const displayTags = enScene ? enScene.tags : scene.tags;
    const displayPrompt = enScene ? enScene.prompt : scene.prompt;
    return `
      <div class="p-3 rounded-xl border transition hover:border-emerald-500/50 flex flex-col justify-between gap-2.5 group" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border flex-shrink-0 ${catBadgeCls}">${displayCat}</span>
              <span class="text-xs font-bold truncate" style="color: var(--ink-primary);">${displayTitle}</span>
            </div>
            <div class="flex items-center gap-1 flex-shrink-0">
              ${displayTags.map(t => `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono border" style="background: var(--surface-input); border-color: var(--border-subtle); color: var(--ink-secondary);">${t}</span>`).join('')}
            </div>
          </div>
          <p class="text-[11px] leading-relaxed select-text" style="color: var(--ink-secondary);">${displayPrompt}</p>
        </div>
        <div class="flex items-center justify-end pt-1 border-t" style="border-color: var(--border-subtle);">
          <button type="button" onclick="copyGuideScenePrompt('${scene.id}', this)" class="pressable px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition flex items-center space-x-1 hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-300" style="background: var(--surface-input); border-color: var(--border-subtle); color: var(--ink-primary);">
            <i data-lucide="copy" class="w-3 h-3 text-emerald-500"></i>
            <span data-copy-label>${_bi('复制这段提示词', 'Copy Prompt')}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');

  refreshIcons(grid);
}

function renderGuideWorkspace() {
  renderGuidePromptMode();
  renderGuideCommonScenes();
}

function copyGuidePrompt() {
  Toast.copy(getActiveGuidePromptText(), true);
}

function copyGuidePromptAndGo() {
  Toast.copy(getActiveGuidePromptText(), true);
  setTimeout(() => {
    switchMainTab('skills');
  }, 350);
}

// Global Event Bridge
function switchMainTab(tab) {
  AnalyticsEngine.switchTab(tab);
}

function toggleTopBanner() {
  AnalyticsEngine.toggleTopBanner();
}

function setDomainFilter(dom) {
  AnalyticsEngine.setDomainFilter(dom);
}

function setSkillTypeFilter(type) {
  AnalyticsEngine.setSkillTypeFilter(type);
}

let _skillSearchTimer = null;
function handleSkillSearch(val) {
  clearTimeout(_skillSearchTimer);
  _skillSearchTimer = setTimeout(() => {
    AnalyticsEngine.setSkillSearch(val);
  }, 220);
}

function handleSkillSort(val) {
  AnalyticsEngine.setSkillSort(val);
}

function clearSkillSearch() {
  const input = document.getElementById("skillSearchInput");
  if (input) input.value = "";
  AnalyticsEngine.setSkillSearch("");
}

function resetSkillFilters() {
  AnalyticsEngine.resetSkillFilters();
}

function setSessionEditorFilter(ed) {
  AnalyticsEngine.setSessionEditorFilter(ed);
}

function setSessionSkillFilter(skill) {
  AnalyticsEngine.setSessionSkillFilter(skill);
}

function setSessionViewMode(mode) {
  AnalyticsEngine.setSessionViewMode(mode);
}

function setSessionAssocFilter(assoc) {
  AnalyticsEngine.setSessionAssocFilter(assoc);
}

function toggleHasResponseFilter() {
  AnalyticsEngine.toggleHasResponseFilter();
}

function closeSessionPage() {
  AnalyticsEngine.closeSessionPage();
}

let _sessionSearchTimer = null;
function handleSessionPromptSearch(val) {
  const clearBtn = document.getElementById("sessionSearchClearBtn");
  if (clearBtn) {
    if (val && val.trim().length > 0) {
      clearBtn.classList.remove("hidden");
    } else {
      clearBtn.classList.add("hidden");
    }
  }
  clearTimeout(_sessionSearchTimer);
  _sessionSearchTimer = setTimeout(() => {
    AnalyticsEngine.setSessionSearch(val);
  }, 220);
}

async function reloadAllLocalData() {
  try {
    const scanned = await AnalyticsEngine.refreshViaScan();
    Toast.show(scanned ? "已完成本机冷库与多端会话扫描" : "本地技能库与会话数据已重新加载");
  } catch (err) {
    Toast.show(err.message || String(err), "warn", 3500);
  }
}

async function runColdStartScan() {
  await reloadAllLocalData();
}

async function runColdStartSync() {
  try {
    if (typeof EngineBridge !== 'undefined' && EngineBridge.isNative()) {
      const report = await EngineBridge.syncSkills(false, null);
      const created = (report.editors || []).reduce((acc, e) => acc + (e.created || 0), 0);
      Toast.show(`同步完成：新建 ${created} 项技能软链`);
    } else {
      Toast.show("请在终端执行 ohmyskills sync", "warn");
    }
  } catch (err) {
    Toast.show(err.message || String(err), "warn", 3500);
  }
}

// Side Drawer Inspector Functions
function openSkillInspector(skillName, fallbackSkill = null, options = {}) {
  let s = AnalyticsEngine.getFusedSkill ? AnalyticsEngine.getFusedSkill(skillName) : null;
  if (!s && fallbackSkill) {
    s = fallbackSkill;
  }
  if (!s) {
    s = {
      name: skillName || "未知技能",
      skill_type: "custom",
      description: "该技能当前仅在端内调用统计中出现，本地未检测到对应的 SKILL.md 元数据文件。",
      triggers: [],
      top_prompts: [],
      total_count: 0,
      by_editor: {}
    };
  }

  const escapeHtml = AnalyticsEngine.escapeHtml || (str => String(str || ''));
  const escapeQuotes = AnalyticsEngine.escapeQuotes || (str => String(str || '').replace(/\\/g, '\\x5c').replace(/'/g, '\\x27').replace(/"/g, '\\x22').replace(/</g, '\\x3c').replace(/>/g, '\\x3e').replace(/&/g, '\\x26').replace(/[\r\n]/g, ' '));
  const isMeaninglessPrompt = AnalyticsEngine.isMeaninglessPrompt || (p => false);
  const formatExecutablePrompt = AnalyticsEngine.formatExecutablePrompt || ((name, p) => p);
  const hlQuery = String((options && options.highlightQuery) || "").trim();
  const renderHighlighted = (txt) => (hlQuery && typeof AnalyticsEngine.highlightKeywords === 'function')
    ? AnalyticsEngine.highlightKeywords(txt, hlQuery)
    : escapeHtml(txt);

  const drawer = document.getElementById("skillPopover");
  if (drawer) drawer.classList.remove("drawer-wide");
  document.querySelectorAll(".session-turn-card.active-turn-inspect").forEach(el => el.classList.remove("active-turn-inspect"));
  const nameEl = document.getElementById("popover-skill-name");
  const descEl = document.getElementById("popover-skill-desc");
  const triggersEl = document.getElementById("popover-skill-triggers");
  const promptsEl = document.getElementById("popover-skill-prompts");
  const typeBadgeEl = document.getElementById("popover-skill-type-badge");
  const transBadgeEl = document.getElementById("popover-trans-badge");
  const origBlockEl = document.getElementById("popover-original-block");
  const origDescEl = document.getElementById("popover-original-desc");

  // Restore sections visibility
  const descContainer = document.getElementById("popover-desc-container");
  const triggersSection = document.getElementById("popover-triggers-section");
  const promptsSection = document.getElementById("popover-prompts-section");
  const fullPromptContainer = document.getElementById("popover-fullprompt-container");
  const responseContainer = document.getElementById("popover-response-container");

  if (descContainer) descContainer.classList.remove("hidden");
  if (triggersSection) triggersSection.classList.remove("hidden");
  if (promptsSection) promptsSection.classList.remove("hidden");
  if (fullPromptContainer) fullPromptContainer.classList.add("hidden");
  if (responseContainer) responseContainer.classList.add("hidden");

  if (nameEl) nameEl.innerHTML = renderHighlighted(s.name);

  // Type Badge (Builtin vs Custom)
  if (typeBadgeEl) {
    if (s.skill_type === 'builtin') {
      typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold";
      typeBadgeEl.textContent = _bi("官方内置技能", "Official Built-in");
    } else {
      typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold";
      typeBadgeEl.textContent = _bi("用户自定义技能", "Custom Skill");
    }
  }

  // Language Detection & Priority Translation in Inspector
  const currentLang = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'zh';
  const trans = (typeof SkillTranslator !== 'undefined' && SkillTranslator.translateSkill)
    ? SkillTranslator.translateSkill(s, currentLang)
    : { isDifferent: false, displayDesc: s.description, originalDesc: s.description, originalLang: 'en' };

  if (trans.isDifferent) {
    if (transBadgeEl) {
      transBadgeEl.textContent = _bi(`当前语言翻译 (${trans.originalLang.toUpperCase()} → ${currentLang.toUpperCase()})`, `Translated (${trans.originalLang.toUpperCase()} → ${currentLang.toUpperCase()})`);
      transBadgeEl.classList.remove("hidden");
    }
    if (descEl) descEl.innerHTML = renderHighlighted(trans.displayDesc);
    if (origBlockEl && origDescEl) {
      origDescEl.innerHTML = renderHighlighted(trans.originalDesc);
      origBlockEl.classList.remove("hidden");
    }
  } else {
    if (transBadgeEl) transBadgeEl.classList.add("hidden");
    if (descEl) descEl.innerHTML = renderHighlighted(s.description || _bi("暂无描述", "No description"));
    if (origBlockEl) origBlockEl.classList.add("hidden");
  }

  if (triggersEl) {
    triggersEl.innerHTML = (s.triggers || []).map(t =>
      `<span class="px-2 py-0.5 rounded bg-dark-800 text-slate-300 border border-dark-700 font-mono text-[11px]">${renderHighlighted(t)}</span>`
    ).join("");
  }

  if (promptsEl) {
    const sortedPrompts = [];
    if (s.top_prompts) {
      s.top_prompts.forEach(p => {
        if (!isMeaninglessPrompt(p.prompt)) {
          const execPrompt = formatExecutablePrompt(s.name, p.prompt);
          if (!sortedPrompts.some(sp => sp.text === execPrompt)) {
            sortedPrompts.push({ text: execPrompt, raw: p.prompt, tag: _bi(`已实测 ${p.count || 1} 次`, `Used ${p.count || 1}x`) });
          }
        }
      });
    }
    if (s.preset_prompts) {
      s.preset_prompts.forEach(p => {
        const execPrompt = formatExecutablePrompt(s.name, p.prompt);
        if (!sortedPrompts.some(sp => sp.text === execPrompt)) {
          sortedPrompts.push({ text: execPrompt, raw: p.prompt, tag: p.title || _bi('标准调度句式', 'Standard Prompt') });
        }
      });
    }
    if (sortedPrompts.length === 0) {
      const trigger = (s.triggers && s.triggers.length > 0) ? s.triggers[0] : s.name;
      sortedPrompts.push({
        text: _bi(`使用 ohmyskills 调度 ${s.name} 技能：触发意图 ${trigger}`, `Use ohmyskills to invoke ${s.name}: ${trigger}`),
        raw: trigger,
        tag: _bi('推荐意图', 'Suggested')
      });
    }

    promptsEl.innerHTML = sortedPrompts.map(p => {
      const isLong = p.text.length > 200;
      const preview = isLong ? p.text.slice(0, 200) + '...' : p.text;
      const copyAct = AnalyticsEngine.registerAction('copy', { text: p.text });
      const openAct = isLong ? AnalyticsEngine.registerAction('openPrompt', { title: _bi(`${s.name} 完整指令`, `${s.name} Full Prompt`), text: p.text, meta: _bi(`技能: ${s.name}`, `Skill: ${s.name}`) }) : '';
      return `
        <div data-oms-action="${copyAct}" class="p-3 rounded-lg bg-dark-950 hover:bg-dark-900 border border-dark-800 hover:border-emerald-500/50 cursor-pointer transition space-y-1.5 group" title="${isLong ? _bi('超过200字，点击复制或在抽屉展开', 'Over 200 chars, click to copy or expand') : _bi('点击直接复制标准指令', 'Click to copy prompt')}">
          <div class="flex items-center justify-between text-[10px]">
            <span class="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">${escapeHtml(p.tag)}</span>
            <span class="text-emerald-400 group-hover:underline flex items-center space-x-1 font-mono text-[11px]">
              <i data-lucide="copy" class="w-3 h-3"></i>
              <span>${_bi('复制标准指令', 'Copy Prompt')}</span>
            </span>
          </div>
          <p class="text-slate-200 text-xs leading-relaxed font-mono select-text break-words">${renderHighlighted(preview)}</p>
          ${isLong ? `<button data-oms-action="${openAct}" data-oms-stop="1" class="text-amber-400 hover:text-amber-300 text-[10px] underline font-sans font-semibold">[${_bi('超过200字，点击查看全文', 'View full prompt')}]</button>` : ''}
        </div>
      `;
    }).join("");
  }

  if (drawer) {
    drawer.classList.add("active");
    refreshIcons(drawer);
    if (hlQuery) {
      requestAnimationFrame(() => {
        const firstMark = drawer.querySelector("mark");
        if (firstMark && typeof firstMark.scrollIntoView === "function") {
          firstMark.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }
  }
}

function openPromptInspector(title, promptText, meta = '') {
  const drawer = document.getElementById("skillPopover");
  const nameEl = document.getElementById("popover-skill-name");
  const typeBadgeEl = document.getElementById("popover-skill-type-badge");
  const descContainer = document.getElementById("popover-desc-container");
  const triggersSection = document.getElementById("popover-triggers-section");
  const promptsSection = document.getElementById("popover-prompts-section");
  const fullPromptContainer = document.getElementById("popover-fullprompt-container");
  const fullPromptCount = document.getElementById("popover-fullprompt-count");
  const fullPromptBody = document.getElementById("popover-fullprompt-body");
  const fullPromptCopyBtn = document.getElementById("popover-fullprompt-copy-btn");

  if (!drawer) return;

  if (nameEl) nameEl.textContent = title || "提示词全文详情";
  if (typeBadgeEl) {
    typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold";
    typeBadgeEl.textContent = "提示词全文";
  }

  if (descContainer) descContainer.classList.add("hidden");
  if (triggersSection) triggersSection.classList.add("hidden");
  if (promptsSection) promptsSection.classList.add("hidden");

  const responseContainer = document.getElementById("popover-response-container");
  if (responseContainer) responseContainer.classList.add("hidden");

  if (fullPromptContainer) fullPromptContainer.classList.remove("hidden");
  if (fullPromptCount) fullPromptCount.textContent = `共 ${promptText.length} 字符 ${meta ? ' · ' + meta : ''}`;
  if (fullPromptBody) {
    fullPromptBody.className = "p-4 rounded-xl bg-dark-950 border border-dark-800/80 text-slate-200 text-xs leading-relaxed select-text max-h-[65vh] overflow-y-auto formatted-markdown";
    fullPromptBody.innerHTML = renderMarkdown(promptText);
  }
  if (fullPromptCopyBtn) {
    fullPromptCopyBtn.onclick = () => Toast.copy(promptText);
  }

  if (drawer) {
    drawer.classList.add("drawer-wide");
    drawer.classList.add("active");
    refreshIcons(drawer);
  }
}

function openSessionTurnInspector(sessionId, turnIndex) {
  const g = AnalyticsEngine.getSessionGroup ? AnalyticsEngine.getSessionGroup(sessionId) : null;
  if (!g || !Array.isArray(g.messages)) return;
  const idx = Number(turnIndex);
  const m = g.messages[idx];
  if (!m) return;

  document.querySelectorAll(".session-turn-card.active-turn-inspect").forEach(el => el.classList.remove("active-turn-inspect"));
  const turnKey = `${g.session_id}::${idx}`;
  document.querySelectorAll(".session-turn-card").forEach(el => {
    if (el.getAttribute("data-turn-key") === turnKey) {
      el.classList.add("active-turn-inspect");
    }
  });

  const editorLabel = AnalyticsEngine.getEditorDisplayName ? AnalyticsEngine.getEditorDisplayName(g.editor) : (g.editor || "AI 助手");
  const skills = (m.matched_skill || '').split(',').map(s => s.trim()).filter(Boolean);
  const shortSid = String(g.session_id || '').slice(0, 8);
  const title = `轮次 #${m.step_index} 问答详情`;
  const meta = `${m.formatted_time || ''} · 共 ${g.messages.length} 轮${shortSid ? ` · ${shortSid}` : ''}`;

  openResponseInspector(title, m.assistant_response || '', meta, {
    badge: editorLabel,
    prompt: m.user_prompt || '',
    images: Array.isArray(m.images) ? m.images : [],
    skills,
    onPrev: idx > 0 ? () => openSessionTurnInspector(sessionId, idx - 1) : null,
    onNext: idx < g.messages.length - 1 ? () => openSessionTurnInspector(sessionId, idx + 1) : null
  });
}

function openResponseInspector(title, responseText, meta = '', options = {}) {
  const drawer = document.getElementById("skillPopover");
  const nameEl = document.getElementById("popover-skill-name");
  const typeBadgeEl = document.getElementById("popover-skill-type-badge");
  const descContainer = document.getElementById("popover-desc-container");
  const triggersSection = document.getElementById("popover-triggers-section");
  const promptsSection = document.getElementById("popover-prompts-section");
  const fullPromptContainer = document.getElementById("popover-fullprompt-container");
  const responseContainer = document.getElementById("popover-response-container");
  const responseMeta = document.getElementById("popover-response-meta");
  const responseSkillsEl = document.getElementById("popover-response-skills");
  const prevBtn = document.getElementById("popover-response-prev-btn");
  const nextBtn = document.getElementById("popover-response-next-btn");
  const promptSection = document.getElementById("popover-response-prompt-section");
  const promptCountEl = document.getElementById("popover-response-prompt-count");
  const promptBodyEl = document.getElementById("popover-response-prompt-body");
  const copyPromptBtn = document.getElementById("popover-response-copy-prompt-btn");
  const answerCountEl = document.getElementById("popover-response-answer-count");
  const responseBody = document.getElementById("popover-response-body");
  const responseCopyBtn = document.getElementById("popover-response-copy-btn");

  if (!drawer) return;

  const rawResp = String(responseText || '');
  const rawPrompt = options && typeof options.prompt === 'string' ? options.prompt : '';
  const hasPrompt = rawPrompt.trim().length > 0;
  const hasResp = rawResp.trim().length > 0;
  const escapeHtml = AnalyticsEngine.escapeHtml || (str => String(str || ''));

  if (nameEl) nameEl.textContent = title || "问答详情";
  if (typeBadgeEl) {
    typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 font-bold whitespace-nowrap flex-shrink-0";
    typeBadgeEl.textContent = (options && options.badge) ? options.badge : "问答详情";
  }

  if (descContainer) descContainer.classList.add("hidden");
  if (triggersSection) triggersSection.classList.add("hidden");
  if (promptsSection) promptsSection.classList.add("hidden");
  if (fullPromptContainer) fullPromptContainer.classList.add("hidden");

  if (responseContainer) responseContainer.classList.remove("hidden");
  if (responseMeta) {
    const countLabel = hasPrompt
      ? `问 ${rawPrompt.length} 字 · 答 ${rawResp.length} 字`
      : `共 ${rawResp.length} 字符`;
    responseMeta.textContent = meta ? `${meta} · ${countLabel}` : countLabel;
  }

  if (responseSkillsEl) {
    const skills = Array.isArray(options && options.skills) ? options.skills.filter(Boolean) : [];
    responseSkillsEl.innerHTML = skills.map(s => `<span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-semibold">${escapeHtml(s)}</span>`).join('');
  }

  if (prevBtn) {
    if (options && typeof options.onPrev === 'function') {
      prevBtn.classList.remove("hidden");
      prevBtn.onclick = options.onPrev;
    } else {
      prevBtn.classList.add("hidden");
      prevBtn.onclick = null;
    }
  }
  if (nextBtn) {
    if (options && typeof options.onNext === 'function') {
      nextBtn.classList.remove("hidden");
      nextBtn.onclick = options.onNext;
    } else {
      nextBtn.classList.add("hidden");
      nextBtn.onclick = null;
    }
  }

  if (promptSection) {
    if (hasPrompt) {
      promptSection.classList.remove("hidden");
      if (promptCountEl) promptCountEl.textContent = `${rawPrompt.length} 字`;
      if (promptBodyEl) promptBodyEl.innerHTML = renderMarkdown(rawPrompt);
      if (copyPromptBtn) copyPromptBtn.onclick = () => Toast.copy(rawPrompt);
    } else {
      promptSection.classList.add("hidden");
    }
  }

  const imagesContainer = document.getElementById("popover-response-images");
  if (imagesContainer) {
    const imgs = Array.isArray(options && options.images) ? options.images.filter(Boolean) : [];
    if (imgs.length > 0 && hasPrompt) {
      imagesContainer.classList.remove("hidden");
      imagesContainer.innerHTML = imgs.map((imgPath, i) => {
        const fileName = AnalyticsEngine.pathBasename(imgPath, `image-${i + 1}`);
        return `
          <div data-oms-img-idx="${i}" class="rounded-lg border p-2 flex items-center space-x-2.5 max-w-[270px] transition" style="background: var(--surface-card); border-color: var(--border-subtle);" title="${escapeHtml(imgPath)}">
            <div class="w-12 h-12 rounded-md overflow-hidden flex items-center justify-center flex-shrink-0 bg-slate-500/10 text-[10px] font-mono opacity-70" data-img-slot>加载中</div>
            <div class="min-w-0 flex-1 space-y-0.5">
              <div class="text-[11px] font-mono font-medium truncate" style="color: var(--ink-primary);">${escapeHtml(fileName)}</div>
              <div class="text-[10px] font-mono opacity-70 truncate" data-img-status style="color: var(--ink-secondary);">关联图片 #${i + 1}</div>
            </div>
          </div>
        `;
      }).join('');
      imgs.forEach(async (imgPath, i) => {
        const card = imagesContainer.querySelector(`[data-oms-img-idx="${i}"]`);
        const slot = card ? card.querySelector('[data-img-slot]') : null;
        const statusEl = card ? card.querySelector('[data-img-status]') : null;
        if (!card || !slot) return;
        const res = (typeof EngineBridge !== 'undefined' && EngineBridge.readLocalImageDataUrl)
          ? await EngineBridge.readLocalImageDataUrl(imgPath)
          : { ok: false, reason: 'non_native' };
        if (res && res.ok && res.dataUrl) {
          slot.className = "w-14 h-14 rounded-md overflow-hidden flex-shrink-0 border";
          slot.style.borderColor = "var(--border-subtle)";
          slot.innerHTML = `<img src="${res.dataUrl}" alt="${escapeHtml(imgPath)}" class="w-full h-full object-cover" />`;
          if (statusEl) statusEl.textContent = "点击放大查看";
          card.classList.add("cursor-zoom-in", "hover:border-emerald-500/50");
          card.onclick = () => openImageLightbox(res.dataUrl, imgPath);
        } else {
          const isNonNative = res && res.reason === 'non_native';
          card.classList.add("border-dashed", "opacity-85");
          slot.className = "w-12 h-12 rounded-md flex items-center justify-center flex-shrink-0 bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/25";
          slot.innerHTML = `<i data-lucide="image-off" class="w-5 h-5"></i>`;
          if (statusEl) {
            statusEl.className = "text-[10px] font-mono text-amber-700 dark:text-amber-300 truncate";
            statusEl.textContent = isNonNative ? "仅桌面端可预览本地图" : "原图片已丢失或被清理";
          }
          const copyBtn = document.createElement("button");
          copyBtn.type = "button";
          copyBtn.className = "px-1.5 py-0.5 rounded border text-[10px] font-mono flex-shrink-0 opacity-80 hover:opacity-100 transition";
          copyBtn.style.cssText = "background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);";
          copyBtn.textContent = "复制路径";
          copyBtn.onclick = (ev) => {
            ev.stopPropagation();
            Toast.copy(imgPath);
          };
          card.appendChild(copyBtn);
          refreshIcons(card);
        }
      });
    } else {
      imagesContainer.classList.add("hidden");
      imagesContainer.innerHTML = "";
    }
  }

  if (answerCountEl) answerCountEl.textContent = hasResp ? `${rawResp.length} 字` : '0 字';
  if (responseBody) {
    responseBody.innerHTML = hasResp
      ? renderMarkdown(rawResp)
      : '<div class="py-6 text-center text-xs font-mono opacity-65" style="color: var(--ink-secondary);">该历史轮次未记录 AI 文本回答（或属于自动化工具调用）</div>';
  }
  if (responseCopyBtn) {
    if (hasResp) {
      responseCopyBtn.classList.remove("hidden");
      responseCopyBtn.onclick = () => Toast.copy(rawResp);
    } else {
      responseCopyBtn.classList.add("hidden");
      responseCopyBtn.onclick = null;
    }
  }

  drawer.classList.add("drawer-wide");
  drawer.classList.add("active");
  const scrollBody = drawer.querySelector(".overflow-y-auto");
  if (scrollBody) scrollBody.scrollTop = 0;
  refreshIcons(drawer);
}

function toggleAnswerPreview(containerId) {
  const el = document.getElementById(containerId);
  const icon = document.getElementById('icon-' + containerId);
  if (!el) return;
  const isHidden = el.classList.contains('hidden');
  if (isHidden) {
    el.classList.remove('hidden');
    if (icon) icon.classList.add('rotate-90');
  } else {
    el.classList.add('hidden');
    if (icon) icon.classList.remove('rotate-90');
  }
}

function closeSkillInspector() {
  const drawer = document.getElementById("skillPopover");
  if (drawer) {
    drawer.classList.remove("active");
    drawer.classList.remove("drawer-wide");
  }
  document.querySelectorAll(".session-turn-card.active-turn-inspect").forEach(el => el.classList.remove("active-turn-inspect"));
}

function openImageLightbox(dataUrl, imgPath = '') {
  const modal = document.getElementById("imageLightboxModal");
  const imgEl = document.getElementById("imageLightboxImg");
  const titleEl = document.getElementById("imageLightboxTitle");
  const pathEl = document.getElementById("imageLightboxPath");
  const copyBtn = document.getElementById("imageLightboxCopyPathBtn");
  if (!modal || !imgEl) return;

  const fileName = AnalyticsEngine.pathBasename(imgPath, '图片预览');
  imgEl.src = dataUrl;
  if (titleEl) titleEl.textContent = fileName;
  if (pathEl) pathEl.textContent = imgPath || '';
  if (copyBtn) {
    copyBtn.onclick = () => Toast.copy(imgPath || '');
  }
  modal.classList.remove("hidden");
  modal.classList.add("flex");
  refreshIcons(modal);
}

function closeImageLightbox() {
  const modal = document.getElementById("imageLightboxModal");
  const imgEl = document.getElementById("imageLightboxImg");
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
  if (imgEl) imgEl.src = "";
  if (typeof window !== 'undefined' && typeof window.flushPendingUpdatePrompt === 'function') {
    window.flushPendingUpdatePrompt();
  }
}
if (typeof window !== 'undefined') {
  window.openImageLightbox = openImageLightbox;
  window.closeImageLightbox = closeImageLightbox;
}

// Global Skills Platforms Catalog & Modal
const GLOBAL_PLATFORMS = [
  {
    name: "skills.sh",
    tag: "开放智能体生态",
    url: "https://skills.sh",
    desc: "全球开放智能体技能库与执行环境，提供结构化 SKILL.md 规范与极速即时装配能力。",
    badge: "主流推荐"
  },
  {
    name: "cursor.directory",
    tag: "Rules 规则社区",
    url: "https://cursor.directory",
    desc: "全球最大的 Cursor Rules 与 AI 提示词生态，沉淀海量行业前沿框架最佳工程规范。",
    badge: "高频使用"
  },
  {
    name: "awesome-cursorrules",
    tag: "GitHub 30k+ Stars",
    url: "https://github.com/PatrickJS/awesome-cursorrules",
    desc: "GitHub 标星最高的跨端 AI 编码规范开源项目，精选覆盖主流语言、框架与全栈架构。",
    badge: "权威精选"
  },
  {
    name: "Smithery.ai",
    tag: "MCP 服务索引",
    url: "https://smithery.ai",
    desc: "Model Context Protocol (MCP) 官方聚合中心，提供丰富的本地与云端外部工具扩展能力。",
    badge: "协议标准"
  },
  {
    name: "Agent Marketplace",
    tag: "官方插件生态",
    url: "https://github.com",
    desc: "官方精选高质量 Agent 插件与技能合集，深度集成 Google Antigravity 与 IDE 工具流。",
    badge: "深度集成"
  }
];

function openRegistriesModal() {
  const modal = document.getElementById("registriesModal");
  const container = document.getElementById("registriesListContainer");
  if (!modal) return;

  if (container) {
    container.innerHTML = GLOBAL_PLATFORMS.map(p => `
      <div class="prism-surface-card p-4 rounded-xl hover:border-emerald-500/50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 group">
        <div class="space-y-1">
          <div class="flex items-center space-x-2">
            <span class="font-mono font-bold text-sm" style="color: var(--ink-primary);">${p.name}</span>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">${p.tag}</span>
            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded opacity-75" style="background: var(--surface-subtle);">${p.badge}</span>
          </div>
          <p class="text-xs leading-relaxed font-sans" style="color: var(--ink-secondary);">${p.desc}</p>
        </div>
        <a href="${p.url}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-300 hover:text-white border border-emerald-500/30 text-xs font-mono font-semibold transition flex items-center space-x-1.5 flex-shrink-0 self-start sm:self-auto shadow-sm">
          <span>访问站点</span>
          <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
        </a>
      </div>
    `).join("");
  }

  modal.classList.remove("hidden");
  modal.classList.add("flex");
  refreshIcons(modal);
}

function closeRegistriesModal() {
  const modal = document.getElementById("registriesModal");
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
}

function detectClientOsName(platformInfo) {
  if (platformInfo && platformInfo.os) return String(platformInfo.os).toLowerCase();
  if (typeof navigator !== 'undefined') {
    const ua = `${navigator.platform || ''} ${navigator.userAgent || ''}`.toLowerCase();
    if (ua.includes('win')) return 'windows';
    if (ua.includes('linux')) return 'linux';
  }
  return 'macos';
}

function resolveCliUpgradeCommand(platformInfo, repo) {
  const safeRepo = repo || 'aquarkgn/ohmyskills';
  const osName = detectClientOsName(platformInfo);
  if (osName === 'windows') {
    return `irm https://raw.githubusercontent.com/${safeRepo}/main/install.ps1 | iex`;
  }
  return `curl -fsSL https://raw.githubusercontent.com/${safeRepo}/main/install.sh | bash`;
}

function shouldAutoPromptUpdate({
  releaseVersion,
  currentVersion,
  skippedVersion = null,
  promptedVersion = null,
  compareSemver
} = {}) {
  if (!releaseVersion || !currentVersion || typeof compareSemver !== 'function') return false;
  if (compareSemver(releaseVersion, currentVersion) <= 0) return false;
  if (skippedVersion && compareSemver(releaseVersion, skippedVersion) === 0) return false;
  if (promptedVersion && compareSemver(releaseVersion, promptedVersion) === 0) return false;
  return true;
}

if (typeof window !== 'undefined' && window.addEventListener) {
  const escHtml = (typeof AnalyticsEngine !== 'undefined' && typeof AnalyticsEngine.escapeHtml === 'function')
    ? AnalyticsEngine.escapeHtml
    : (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

  const UPDATE_INTERACTION_COOLDOWN_SEC = 60;
  let _updateCheckInFlight = false;
  let _lastUpdateAttemptAt = 0;
  let updateRuntimeState = {
    currentVersion: (typeof window !== 'undefined' && window.OMS_RELEASE_FALLBACK && window.OMS_RELEASE_FALLBACK.version) || '0.4.7',
    repo: 'aquarkgn/ohmyskills',
    skippedVersion: null,
    lastCheckedAt: null,
    autoCheckEnabled: true,
    latestRelease: null,
    hasAvailableUpdate: false,
    releaseHistoryLoaded: false,
    sessionChecked: false,
    promptedVersion: null,
    pendingAutoPromptRelease: null
  };

  function buildFallbackAssetForPlatform(release, platformInfo, mode = 'auto_update') {
    if (!release) return null;
    const repo = updateRuntimeState.repo || 'aquarkgn/ohmyskills';
    const ver = EngineBridge.normalizeVersion(release.version || '');
    const tag = release.tag_name || (ver ? `v${ver}` : '');
    if (!ver || !tag) return null;
    const base = `https://github.com/${repo}/releases/download/${tag}`;
    const os = (platformInfo && platformInfo.os) || 'macos';
    const arch = (platformInfo && platformInfo.arch) || 'aarch64';

    if (os === 'macos') {
      const macArch = arch === 'aarch64' ? 'aarch64' : 'x64';
      if (mode === 'auto_update') {
        const name = `OhMySkills_${macArch}.app.tar.gz`;
        return { name, download_url: `${base}/${name}` };
      }
      const name = `OhMySkills_${ver}_${macArch}.dmg`;
      return { name, download_url: `${base}/${name}` };
    }
    if (os === 'windows') {
      const winArch = arch === 'aarch64' ? 'arm64' : 'x64';
      const name = `OhMySkills_${ver}_${winArch}-setup.exe`;
      return { name, download_url: `${base}/${name}` };
    }
    const linuxArch = arch === 'aarch64' ? 'aarch64' : 'amd64';
    const name = `OhMySkills_${ver}_${linuxArch}.AppImage`;
    return { name, download_url: `${base}/${name}` };
  }

  function pickDownloadAssetForCurrentPlatform(release, platformInfo = null, mode = 'manual') {
    if (!release) return null;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const ua = (typeof navigator !== 'undefined' ? navigator.userAgent : '').toLowerCase();
    const os = (platformInfo && platformInfo.os) || (ua.includes('mac') ? 'macos' : ua.includes('win') ? 'windows' : 'linux');
    const arch = (platformInfo && platformInfo.arch) || (/arm64|aarch64/.test(ua) ? 'aarch64' : 'x86_64');
    const isArm = arch === 'aarch64' || arch === 'arm64';

    let preferred = null;
    if (os === 'macos') {
      const nonUniversal = assets.filter((a) => a && a.name && !/universal/i.test(a.name));
      const archRe = isArm ? /(aarch64|arm64)/i : /(x64|x86_64|amd64)/i;
      if (mode === 'auto_update') {
        preferred =
          nonUniversal.find((a) => /\.app\.tar\.gz$/i.test(a.name) && archRe.test(a.name)) ||
          nonUniversal.find((a) => /\.dmg$/i.test(a.name) && archRe.test(a.name));
      } else {
        preferred =
          nonUniversal.find((a) => /\.dmg$/i.test(a.name) && archRe.test(a.name)) ||
          nonUniversal.find((a) => /\.app\.tar\.gz$/i.test(a.name) && archRe.test(a.name));
      }
    } else if (os === 'windows') {
      const archRe = isArm ? /(arm64|aarch64)/i : /(x64|x86_64)/i;
      preferred =
        assets.find((a) => /\-setup\.exe$/i.test(a.name) && archRe.test(a.name)) ||
        assets.find((a) => /\.(msi|exe)$/i.test(a.name) && archRe.test(a.name)) ||
        assets.find((a) => /\.(msi|exe)$/i.test(a.name));
    } else {
      const archRe = isArm ? /(aarch64|arm64)/i : /(amd64|x86_64|x64)/i;
      const preferAppImage = !(mode === 'auto_update' && platformInfo && platformInfo.is_appimage === false);
      if (preferAppImage) {
        preferred =
          assets.find((a) => /\.AppImage$/i.test(a.name) && archRe.test(a.name)) ||
          assets.find((a) => /\.(deb|rpm)$/i.test(a.name) && archRe.test(a.name)) ||
          assets.find((a) => /\.(appimage|deb|tar\.gz)$/i.test(a.name));
      } else {
        preferred =
          assets.find((a) => /\.(deb|rpm)$/i.test(a.name) && archRe.test(a.name)) ||
          assets.find((a) => /\.AppImage$/i.test(a.name) && archRe.test(a.name)) ||
          assets.find((a) => /\.(deb|rpm|appimage|tar\.gz)$/i.test(a.name));
      }
    }

    if (preferred && preferred.download_url) {
      return preferred;
    }
    return buildFallbackAssetForPlatform(release, { os, arch }, mode);
  }

  function pickDownloadUrlForCurrentPlatform(release, platformInfo = null) {
    const asset = pickDownloadAssetForCurrentPlatform(release, platformInfo, 'manual');
    if (asset && asset.download_url) return asset.download_url;
    return (release && release.html_url) || 'https://github.com/aquarkgn/ohmyskills/releases/latest';
  }

  function formatReleaseDate(isoStr) {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return '';
      return d.toISOString().slice(0, 10);
    } catch (e) {
      return '';
    }
  }

  function formatRelativeCheckTime(sec) {
    if (!sec) return '尚未检测';
    const diff = Math.max(0, Math.floor(Date.now() / 1000) - sec);
    if (diff < 60) return '刚刚检测';
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前检测`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前检测`;
    return `${Math.floor(diff / 86400)} 天前检测`;
  }

  function renderReleaseMarkdown(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return '<p>本次更新包含性能优化与体验改进。</p>';
    const lines = text.split(/\r?\n/);
    const out = [];
    let inList = false;

    const inlineFormat = (line) => {
      let s = escHtml(line);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
      s = s.replace(/(^|[\s:：(（])(https:\/\/[^\s<)"']+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
      return s;
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        if (inList) { out.push('</ul>'); inList = false; }
        continue;
      }
      if (/^#{1,4}\s+/.test(line)) {
        if (inList) { out.push('</ul>'); inList = false; }
        const heading = line.replace(/^#{1,4}\s+/, '');
        out.push(`<h4>${inlineFormat(heading)}</h4>`);
      } else if (/^[-*+]\s+/.test(line)) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${inlineFormat(line.replace(/^[-*+]\s+/, ''))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${inlineFormat(line.replace(/^\d+\.\s+/, ''))}</li>`);
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push(`<p>${inlineFormat(line)}</p>`);
      }
    }
    if (inList) out.push('</ul>');
    return out.join('');
  }

  function syncSidebarUpdateUI() {
    const verLabel = document.getElementById('sidebarVersionLabel');
    const badge = document.getElementById('sidebarUpdateBadge');
    const badgeText = document.getElementById('sidebarUpdateBadgeText');
    const topbarVerLabel = document.getElementById('topbarVersionLabel');
    const topbarBadge = document.getElementById('topbarUpdateBadge');
    const topbarBadgeText = document.getElementById('topbarUpdateBadgeText');
    const aboutCurrentVer = document.getElementById('aboutCurrentVersion');
    const autoToggle = document.getElementById('aboutAutoCheckToggle');
    const skippedBanner = document.getElementById('aboutSkippedBanner');
    const skippedVerText = document.getElementById('aboutSkippedVerText');
    const lastCheckedMeta = document.getElementById('aboutLastCheckedMeta');

    const curVerText = `v${updateRuntimeState.currentVersion}`;
    if (verLabel) verLabel.textContent = curVerText;
    if (topbarVerLabel) topbarVerLabel.textContent = curVerText;
    if (aboutCurrentVer) aboutCurrentVer.textContent = curVerText;
    if (autoToggle) autoToggle.checked = !!updateRuntimeState.autoCheckEnabled;
    if (lastCheckedMeta) {
      const latestTagText = updateRuntimeState.latestRelease && updateRuntimeState.latestRelease.tag_name
        ? ` · 远端最新: ${updateRuntimeState.latestRelease.tag_name}`
        : '';
      lastCheckedMeta.textContent = `GitHub: ${updateRuntimeState.repo}${latestTagText} · ${formatRelativeCheckTime(updateRuntimeState.lastCheckedAt)}`;
    }

    if (skippedBanner && skippedVerText) {
      if (updateRuntimeState.skippedVersion) {
        skippedVerText.textContent = `v${updateRuntimeState.skippedVersion}`;
        skippedBanner.classList.remove('hidden');
        skippedBanner.classList.add('flex');
      } else {
        skippedBanner.classList.add('hidden');
        skippedBanner.classList.remove('flex');
      }
    }

    const release = updateRuntimeState.latestRelease;
    const isNewer =
      release &&
      typeof EngineBridge !== 'undefined' &&
      EngineBridge.compareSemver(release.version, updateRuntimeState.currentVersion) > 0;
    const isSkipped =
      release &&
      updateRuntimeState.skippedVersion &&
      EngineBridge.compareSemver(release.version, updateRuntimeState.skippedVersion) === 0;

    updateRuntimeState.hasAvailableUpdate = !!(isNewer && !isSkipped);

    const syncBadge = (el, textEl) => {
      if (!el || !textEl) return;
      if (updateRuntimeState.hasAvailableUpdate) {
        textEl.textContent = `v${release.version}`;
        el.classList.remove('hidden');
        el.classList.add('inline-flex');
      } else {
        el.classList.add('hidden');
        el.classList.remove('inline-flex');
      }
    };
    syncBadge(badge, badgeText);
    syncBadge(topbarBadge, topbarBadgeText);
    syncCliUpgradeCommandUI(_cachedPlatformInfo);
  }

  async function runUpdateCheck(manual = false, bypassCooldown = false) {
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.getUpdateState !== 'function') return null;
    if (!manual && _updateCheckInFlight) return null;
    _updateCheckInFlight = true;
    try {
      const state = await EngineBridge.getUpdateState();
      const bundledVer = (typeof window !== 'undefined' && window.OMS_RELEASE_FALLBACK && window.OMS_RELEASE_FALLBACK.version) || '0.4.7';
      updateRuntimeState.currentVersion = EngineBridge.normalizeVersion(state.current_version || bundledVer);
      updateRuntimeState.repo = state.repo || 'aquarkgn/ohmyskills';
      updateRuntimeState.skippedVersion = state.skipped_version ? EngineBridge.normalizeVersion(state.skipped_version) : null;
      updateRuntimeState.lastCheckedAt = state.last_checked_at || null;
      updateRuntimeState.autoCheckEnabled = state.auto_check_enabled !== false;
      syncSidebarUpdateUI();

      const nowSec = Math.floor(Date.now() / 1000);
      if (!manual && !updateRuntimeState.autoCheckEnabled) return null;
      if (!manual && !bypassCooldown) {
        const lastTs = Math.max(updateRuntimeState.lastCheckedAt || 0, _lastUpdateAttemptAt || 0);
        if (lastTs && nowSec - lastTs < UPDATE_INTERACTION_COOLDOWN_SEC) {
          return null;
        }
      }

      const statusEl = document.getElementById('aboutUpdateStatusText');
      if (manual && statusEl) {
        statusEl.textContent = '正在检查 GitHub 最新版本...';
        statusEl.classList.remove('hidden');
      }

      _lastUpdateAttemptAt = nowSec;
      try {
        const release = await EngineBridge.fetchLatestRelease(updateRuntimeState.repo);
        updateRuntimeState.latestRelease = release;
        updateRuntimeState.sessionChecked = true;
        await EngineBridge.saveUpdateCheckState(nowSec, null);
        updateRuntimeState.lastCheckedAt = nowSec;
        syncSidebarUpdateUI();

        const cmp = EngineBridge.compareSemver(release.version, updateRuntimeState.currentVersion);
        if (cmp > 0) {
          const isSkipped =
            updateRuntimeState.skippedVersion &&
            EngineBridge.compareSemver(release.version, updateRuntimeState.skippedVersion) === 0;
          if (manual) {
            if (statusEl) {
              statusEl.textContent = isSkipped
                ? `发现新版本 v${release.version}（此前已跳过，可手动更新）`
                : `发现新版本 v${release.version}！`;
              statusEl.classList.remove('hidden');
            }
            updateRuntimeState.promptedVersion = release.version;
            updateRuntimeState.pendingAutoPromptRelease = null;
            openUpdatePromptModal(release);
          } else if (shouldAutoPromptUpdate({
            releaseVersion: release.version,
            currentVersion: updateRuntimeState.currentVersion,
            skippedVersion: updateRuntimeState.skippedVersion,
            promptedVersion: updateRuntimeState.promptedVersion,
            compareSemver: EngineBridge.compareSemver
          })) {
            triggerAutoUpdatePrompt(release);
          }
        } else if (manual) {
          if (statusEl) {
            statusEl.textContent = `当前已是最新正式版 (v${updateRuntimeState.currentVersion} · 远端 ${release.tag_name})`;
            statusEl.classList.remove('hidden');
          }
          Toast.show(`当前已是最新版本 (v${updateRuntimeState.currentVersion})`, 'success');
        }
        return release;
      } catch (err) {
        if (manual) {
          if (statusEl) {
            statusEl.textContent = '检查更新失败，请检查网络或稍后重试';
            statusEl.classList.remove('hidden');
          }
          Toast.show('检查更新失败，请检查网络连接', 'error');
        }
        return null;
      }
    } finally {
      _updateCheckInFlight = false;
    }
  }

  function triggerInteractionUpdateCheck() {
    if (_updateCheckInFlight || _isInstallingUpdate) return;
    if (!updateRuntimeState.autoCheckEnabled) return;
    const modal = document.getElementById('updatePromptModal');
    if (modal && !modal.classList.contains('hidden')) return;
    const nowSec = Math.floor(Date.now() / 1000);
    const lastTs = Math.max(updateRuntimeState.lastCheckedAt || 0, _lastUpdateAttemptAt || 0);
    if (lastTs && nowSec - lastTs < UPDATE_INTERACTION_COOLDOWN_SEC) {
      return;
    }
    runUpdateCheck(false, false).catch(() => {});
  }

  async function initUpdateChecker() {
    if (!window.__omsUpdateInteractionBound) {
      window.__omsUpdateInteractionBound = true;
      if (document.documentElement && typeof document.documentElement.addEventListener === 'function') {
        document.documentElement.addEventListener('mouseenter', triggerInteractionUpdateCheck, { passive: true });
      }
      document.addEventListener('pointerdown', triggerInteractionUpdateCheck, { passive: true });
      document.addEventListener('keydown', triggerInteractionUpdateCheck, { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          triggerInteractionUpdateCheck();
        }
      });
      window.addEventListener('focus', triggerInteractionUpdateCheck);
    }
    try {
      await runUpdateCheck(false, true);
    } catch (e) {
      // Silent background failure
    }
  }

  function handleSidebarUpdateClick() {
    openAboutUpdatesModal();
  }

  let _isInstallingUpdate = false;
  let _cachedPlatformInfo = null;

  function syncCliUpgradeCommandUI(platformInfo) {
    const el = document.getElementById('updateCliCommandText');
    if (el) {
      el.textContent = resolveCliUpgradeCommand(platformInfo || _cachedPlatformInfo, updateRuntimeState.repo);
    }
  }

  function formatPlatformArchLabel(info) {
    if (!info) return '';
    const osLabel = info.os === 'macos' ? 'macOS' : info.os === 'windows' ? 'Windows' : 'Linux';
    const archLabel = info.arch === 'aarch64' ? 'Apple Silicon (aarch64)' : info.arch;
    return info.os === 'macos' && info.arch === 'aarch64'
      ? `${osLabel} · ${archLabel}`
      : `${osLabel} · ${info.arch}`;
  }

  function setUpdateModalProgress(visible, stage, message) {
    const box = document.getElementById('updatePromptProgressBox');
    const textEl = document.getElementById('updatePromptProgressText');
    const barEl = document.getElementById('updatePromptProgressBar');
    if (!box) return;
    if (!visible) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    if (textEl && message) textEl.textContent = message;
    const widthMap = {
      downloading: '38%',
      verifying: '68%',
      installing: '88%',
      restarting: '100%',
      error: '100%'
    };
    if (barEl) {
      barEl.style.width = widthMap[stage] || '25%';
      barEl.style.background = stage === 'error'
        ? 'linear-gradient(90deg, #ef4444, #f97316)'
        : 'linear-gradient(90deg, #2563eb, #10b981)';
    }
  }

  function setUpdateModalBusy(busy) {
    _isInstallingUpdate = !!busy;
    const dlBtn = document.getElementById('updatePromptDownloadBtn');
    const dlText = document.getElementById('updatePromptDownloadBtnText');
    const skipBtn = document.getElementById('updatePromptSkipBtn');
    const cancelBtn = document.getElementById('updatePromptCancelBtn');
    if (dlBtn) dlBtn.disabled = !!busy;
    if (skipBtn) skipBtn.disabled = !!busy;
    if (cancelBtn) cancelBtn.disabled = !!busy;
    if (dlText) dlText.textContent = busy ? '正在升级...' : '立即更新';
  }

  function isHigherPriorityModalOpen() {
    const spotlight = document.getElementById('spotlightSearchModal');
    if (spotlight && !spotlight.classList.contains('hidden')) return true;
    const lightbox = document.getElementById('imageLightboxModal');
    if (lightbox && !lightbox.classList.contains('hidden')) return true;
    return false;
  }

  function triggerAutoUpdatePrompt(release) {
    if (!release || !release.version || _isInstallingUpdate) return;
    const modal = document.getElementById('updatePromptModal');
    if (modal && !modal.classList.contains('hidden')) {
      updateRuntimeState.promptedVersion = release.version;
      return;
    }
    if (isHigherPriorityModalOpen()) {
      updateRuntimeState.pendingAutoPromptRelease = release;
      return;
    }
    updateRuntimeState.pendingAutoPromptRelease = null;
    updateRuntimeState.promptedVersion = release.version;
    openUpdatePromptModal(release);
  }

  function flushPendingUpdatePrompt() {
    const pending = updateRuntimeState.pendingAutoPromptRelease;
    if (!pending || isHigherPriorityModalOpen()) return;
    triggerAutoUpdatePrompt(pending);
  }

  async function openUpdatePromptModal(release) {
    const target = release || updateRuntimeState.latestRelease;
    if (!target) return;
    const modal = document.getElementById('updatePromptModal');
    if (!modal) return;

    const curEl = document.getElementById('updatePromptCurrentVer');
    const tgtEl = document.getElementById('updatePromptTargetVer');
    const dateEl = document.getElementById('updatePromptDate');
    const notesEl = document.getElementById('updatePromptNotes');
    const manualLink = document.getElementById('updatePromptManualLink');
    const archBadge = document.getElementById('updatePromptArchBadge');

    if (curEl) curEl.textContent = `v${updateRuntimeState.currentVersion}`;
    if (tgtEl) tgtEl.textContent = `v${target.version}`;
    if (dateEl) dateEl.textContent = formatReleaseDate(target.published_at);
    if (notesEl) {
      notesEl.innerHTML = renderReleaseMarkdown(target.body || '本次更新包含性能优化与体验改进。');
    }

    setUpdateModalBusy(false);
    setUpdateModalProgress(false);

    _cachedPlatformInfo = await EngineBridge.getPlatformInfo();
    syncCliUpgradeCommandUI(_cachedPlatformInfo);
    if (archBadge) {
      archBadge.textContent = formatPlatformArchLabel(_cachedPlatformInfo);
    }
    if (manualLink) {
      manualLink.href = pickDownloadUrlForCurrentPlatform(target, _cachedPlatformInfo);
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    refreshIcons(modal);
  }

  function closeUpdatePromptModal() {
    if (_isInstallingUpdate) return;
    const modal = document.getElementById('updatePromptModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  async function startInAppUpdate() {
    if (_isInstallingUpdate) return;
    const target = updateRuntimeState.latestRelease;
    if (!target) return;

    const platformInfo = _cachedPlatformInfo || (await EngineBridge.getPlatformInfo());
    _cachedPlatformInfo = platformInfo;

    if (!EngineBridge.isNative()) {
      const manualUrl = pickDownloadUrlForCurrentPlatform(target, platformInfo);
      window.open(manualUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    const asset = pickDownloadAssetForCurrentPlatform(target, platformInfo, 'auto_update');
    if (!asset || !asset.download_url || !asset.name) {
      const manualUrl = pickDownloadUrlForCurrentPlatform(target, platformInfo);
      Toast.show('未匹配到自动更新包，已改为打开对应架构下载链接', 'warn', 3500);
      await EngineBridge.openExternalUrl(manualUrl);
      return;
    }

    const assets = Array.isArray(target.assets) ? target.assets : [];
    const shaAsset = assets.find((a) => a && a.name === 'SHA256SUMS.txt');
    const sha256Url = (shaAsset && shaAsset.download_url) || (
      target.tag_name
        ? `https://github.com/${updateRuntimeState.repo || 'aquarkgn/ohmyskills'}/releases/download/${target.tag_name}/SHA256SUMS.txt`
        : null
    );

    setUpdateModalBusy(true);
    setUpdateModalProgress(true, 'downloading', `正在下载 ${asset.name}...`);

    let unlisten = () => {};
    try {
      unlisten = await EngineBridge.onUpdateInstallProgress((ev) => {
        if (ev && ev.stage) {
          setUpdateModalProgress(true, ev.stage, ev.message || '正在处理更新...');
        }
      });
      const res = await EngineBridge.installReleaseUpdate(asset.download_url, asset.name, sha256Url);
      if (res && res.action === 'restarting') {
        setUpdateModalProgress(true, 'restarting', res.message || '更新完成，即将自动重启...');
        Toast.show(res.message || '更新完成，正在重启...', 'success', 4000);
      } else {
        setUpdateModalProgress(true, 'restarting', (res && res.message) || '安装包已准备就绪');
        setUpdateModalBusy(false);
        Toast.show((res && res.message) || '更新已准备就绪', 'success', 4000);
      }
    } catch (err) {
      const msg = (err && err.message) ? err.message : String(err || '自动更新失败');
      setUpdateModalProgress(true, 'error', `自动更新失败：${msg}`);
      setUpdateModalBusy(false);
      Toast.show(`自动更新失败：${msg}`, 'error', 4500);
    } finally {
      try { unlisten(); } catch (_) {}
    }
  }

  async function skipDetectedVersion() {
    const target = updateRuntimeState.latestRelease;
    if (!target || !target.version || typeof EngineBridge === 'undefined') {
      closeUpdatePromptModal();
      return;
    }
    const nextState = await EngineBridge.setSkippedVersion(target.version);
    updateRuntimeState.skippedVersion = nextState.skipped_version || target.version;
    syncSidebarUpdateUI();
    closeUpdatePromptModal();
    Toast.show(`已跳过版本 v${target.version}`, 'info');
  }

  async function clearSkippedVersion() {
    if (typeof EngineBridge === 'undefined') return;
    const nextState = await EngineBridge.setSkippedVersion(null);
    updateRuntimeState.skippedVersion = nextState.skipped_version || null;
    syncSidebarUpdateUI();
    Toast.show('已取消跳过版本限制', 'success');
  }

  async function toggleAutoUpdateCheck(enabled) {
    if (typeof EngineBridge === 'undefined') return;
    const nextState = await EngineBridge.saveUpdateCheckState(null, !!enabled);
    updateRuntimeState.autoCheckEnabled = nextState.auto_check_enabled !== false;
    syncSidebarUpdateUI();
    if (updateRuntimeState.autoCheckEnabled) {
      runUpdateCheck(false, true).catch(() => {});
    }
  }

  async function loadReleaseHistoryIntoAboutModal(forceRefresh = false) {
    const listEl = document.getElementById('aboutReleaseHistoryList');
    if (!listEl || typeof EngineBridge === 'undefined') return;
    if (updateRuntimeState.releaseHistoryLoaded && !forceRefresh) return;

    listEl.innerHTML = `<div class="p-6 rounded-2xl opacity-75 text-center" style="background: var(--surface-subtle); border: 1px solid var(--border-subtle);">正在加载 GitHub Releases 更新记录...</div>`;
    try {
      const releases = await EngineBridge.fetchReleaseHistory(updateRuntimeState.repo, 8);
      if (!releases || releases.length === 0) {
        listEl.innerHTML = `
          <div class="p-6 rounded-2xl text-center space-y-2.5" style="background: var(--surface-subtle); border: 1px solid var(--border-subtle);">
            <div class="opacity-80">未能获取远端 Release 记录（当前运行版本 v${escHtml(updateRuntimeState.currentVersion)}）</div>
            <button type="button" onclick="loadReleaseHistoryIntoAboutModal(true)" class="px-3 py-1 rounded-lg text-xs font-semibold border transition hover:border-emerald-500/40" style="background: var(--glass-neutral-bg); border-color: var(--border-subtle);">重试加载</button>
          </div>
        `;
        return;
      }

      const sourceNote = (releases._source === 'raw_changelog')
        ? `<div class="px-4 py-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);">
             <span>当前已通过 GitHub 仓库原生 CHANGELOG 自动同步展示（GitHub Releases API 暂受限）。</span>
             <a href="https://github.com/aquarkgn/ohmyskills/releases" target="_blank" rel="noopener noreferrer" class="font-semibold text-sky-600 dark:text-sky-400 hover:underline flex-shrink-0">前往 GitHub Releases</a>
           </div>`
        : (releases._source === 'bundled_changelog')
          ? `<div class="px-4 py-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);">
               <span>当前展示内置版本更新说明（远端网络受限，点击右上角可手动刷新）。</span>
               <a href="https://github.com/aquarkgn/ohmyskills/releases" target="_blank" rel="noopener noreferrer" class="font-semibold text-sky-600 dark:text-sky-400 hover:underline flex-shrink-0">前往 GitHub Releases</a>
             </div>`
          : '';

      updateRuntimeState.releaseHistoryLoaded = true;
      listEl.innerHTML = sourceNote + releases.map((r) => {
        const dateLabel = formatReleaseDate(r.published_at);
        const renderedBody = renderReleaseMarkdown(r.body || '常规维护更新');
        return `
          <div class="oms-grouped-card p-5 space-y-2.5">
            <div class="flex items-center justify-between border-b pb-2.5" style="border-color: var(--border-subtle);">
              <div class="flex items-center space-x-2">
                <a href="${escHtml(r.html_url)}" target="_blank" rel="noopener noreferrer" class="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline">${escHtml(r.tag_name || r.name)}</a>
                ${r.version === updateRuntimeState.currentVersion ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-400">当前版本</span>' : ''}
              </div>
              <span class="text-[11px] font-mono opacity-65">${escHtml(dateLabel)}</span>
            </div>
            <div class="oms-markdown-body">${renderedBody}</div>
          </div>
        `;
      }).join('');
    } catch (err) {
      listEl.innerHTML = `
        <div class="p-6 rounded-2xl text-center space-y-2.5" style="background: var(--surface-subtle); border: 1px solid var(--border-subtle);">
          <div class="opacity-80">加载更新记录失败，请检查网络连接</div>
          <button type="button" onclick="loadReleaseHistoryIntoAboutModal(true)" class="px-3 py-1 rounded-lg text-xs font-semibold border transition hover:border-emerald-500/40" style="background: var(--glass-neutral-bg); border-color: var(--border-subtle);">重试加载</button>
        </div>
      `;
    }
  }

  function switchAboutSubTab(subTab) {
    const isHistory = subTab === 'history';
    const infoView = document.getElementById('aboutSubViewInfo');
    const historyView = document.getElementById('aboutSubViewHistory');
    const infoBtn = document.getElementById('aboutSegBtnInfo');
    const historyBtn = document.getElementById('aboutSegBtnHistory');

    if (infoView) infoView.classList.toggle('hidden', isHistory);
    if (historyView) historyView.classList.toggle('hidden', !isHistory);
    if (infoBtn) infoBtn.classList.toggle('active', !isHistory);
    if (historyBtn) historyBtn.classList.toggle('active', isHistory);

    if (isHistory) {
      loadReleaseHistoryIntoAboutModal();
      refreshIcons(historyView);
    } else {
      refreshIcons(infoView);
    }
  }

  function openAboutUpdatesModal() {
    AnalyticsEngine.switchTab('about');
    switchAboutSubTab('info');
    syncSidebarUpdateUI();
    if (!updateRuntimeState.sessionChecked) {
      runUpdateCheck(false, true).catch(() => {});
    }
  }

  function closeAboutUpdatesModal() {
    AnalyticsEngine.switchTab('dashboard');
  }

  async function triggerManualUpdateCheck() {
    const btn = document.getElementById('aboutCheckUpdateBtn');
    const icon = document.getElementById('aboutCheckUpdateIcon');
    if (btn) btn.disabled = true;
    if (icon) icon.classList.add('animate-spin');
    try {
      await runUpdateCheck(true);
    } finally {
      if (btn) btn.disabled = false;
      if (icon) icon.classList.remove('animate-spin');
    }
  }

  function copyCliUpgradeCommand() {
    const el = document.getElementById('updateCliCommandText');
    const cmd = (el && el.textContent && el.textContent.trim()) || resolveCliUpgradeCommand(_cachedPlatformInfo, updateRuntimeState.repo);
    Toast.copyText(
      cmd,
      () => Toast.show('已复制 CLI 升级命令', 'success'),
      () => Toast.show('复制失败，请手动选择命令', 'error')
    );
  }

  window.addEventListener("hashchange", () => {
    const nextTab = AnalyticsEngine.getTabFromHash ? AnalyticsEngine.getTabFromHash() : null;
    if (nextTab) {
      AnalyticsEngine.switchTab(nextTab, false);
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    try {
      syncSidebarUpdateUI();
    } catch (e) {
      console.warn("syncSidebarUpdateUI init warning:", e);
    }
    AnalyticsEngine.init();
  });

  // =========================================================================
  // CUSTOM SCAN DIRECTORIES MODAL
  // =========================================================================
  let customScanDirsDraft = [];

  async function refreshCustomScanDirsBadge() {
    const badge = document.getElementById("customScanDirsBadge");
    if (!badge || typeof EngineBridge === 'undefined') return;
    try {
      let enabledCount = 0;
      if (typeof EngineBridge.getScanRulesConfig === 'function') {
        const cfg = await EngineBridge.getScanRulesConfig();
        const dirs = cfg && Array.isArray(cfg.directories) ? cfg.directories : [];
        enabledCount = dirs.filter(d => d && d.enabled !== false).length;
      } else if (typeof EngineBridge.getCustomScanDirs === 'function') {
        const dirs = await EngineBridge.getCustomScanDirs();
        enabledCount = Array.isArray(dirs) ? dirs.filter(d => d && d.enabled !== false).length : 0;
      }
      if (enabledCount > 0) {
        badge.textContent = String(enabledCount);
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    } catch {}
  }

  function openScanRulesSettingsFromSkills() {
    if (typeof selectSidebarNav === 'function') {
      selectSidebarNav('scans');
    } else if (typeof AnalyticsEngine !== 'undefined' && AnalyticsEngine.switchTab) {
      AnalyticsEngine.switchTab('scans');
    }
    if (typeof window.switchScanSubTab === 'function') {
      window.switchScanSubTab('rules');
    }
  }

  function renderCustomScanDirsList() {
    const list = document.getElementById("customScanDirsList");
    if (!list) return;
    if (!customScanDirsDraft.length) {
      list.innerHTML = `<div class="p-5 text-center text-xs opacity-60 rounded-xl border border-dashed" style="border-color: var(--border-subtle);">暂未添加自定义扫描目录，请在上方输入或点击「浏览」选择目录</div>`;
      return;
    }
    list.innerHTML = customScanDirsDraft.map((item, idx) => `
      <div class="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
        <label class="flex items-center space-x-2.5 min-w-0 flex-1 cursor-pointer">
          <input type="checkbox" ${item.enabled !== false ? 'checked' : ''} onchange="toggleCustomScanDir(${idx}, this.checked)" class="rounded border-slate-400 text-emerald-600 focus:ring-emerald-500 flex-shrink-0">
          <span class="text-xs font-mono truncate ${item.enabled === false ? 'opacity-50 line-through' : ''}" title="${escHtml(item.path)}">${escHtml(item.path)}</span>
        </label>
        <button type="button" onclick="removeCustomScanDir(${idx})" title="移除此目录" class="p-1 rounded-lg text-rose-500/80 hover:text-rose-500 hover:bg-rose-500/10 transition flex-shrink-0">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `).join("");
    refreshIcons(list);
  }

  async function openCustomScanDirsModal() {
    const modal = document.getElementById("customScanDirsModal");
    if (!modal) return;
    if (typeof EngineBridge !== 'undefined' && typeof EngineBridge.getCustomScanDirs === 'function') {
      try {
        const dirs = await EngineBridge.getCustomScanDirs();
        customScanDirsDraft = Array.isArray(dirs) ? dirs.map(d => ({ ...d })) : [];
      } catch {
        customScanDirsDraft = [];
      }
    }
    renderCustomScanDirsList();
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    refreshIcons(modal);
  }

  function closeCustomScanDirsModal() {
    const modal = document.getElementById("customScanDirsModal");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  function addCustomScanDirFromInput() {
    const inp = document.getElementById("customScanDirInput");
    if (!inp) return;
    const val = (inp.value || "").trim();
    if (!val) return;
    if (!customScanDirsDraft.some(d => d.path === val)) {
      customScanDirsDraft.push({ path: val, enabled: true, label: null });
      renderCustomScanDirsList();
    }
    inp.value = "";
  }

  async function browseCustomScanDir() {
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.pickScanDirectory !== 'function') return;
    try {
      const picked = await EngineBridge.pickScanDirectory();
      if (picked) {
        const inp = document.getElementById("customScanDirInput");
        if (inp) inp.value = picked;
        addCustomScanDirFromInput();
      }
    } catch (err) {
      const msg = (err && err.message) ? err.message : String(err || '无法打开目录选择器，请手动输入路径');
      if (typeof Toast !== 'undefined' && Toast.show) Toast.show(msg, 'warn', 4500);
    }
  }

  function toggleCustomScanDir(idx, checked) {
    if (customScanDirsDraft[idx]) {
      customScanDirsDraft[idx].enabled = Boolean(checked);
      renderCustomScanDirsList();
    }
  }

  function removeCustomScanDir(idx) {
    customScanDirsDraft.splice(idx, 1);
    renderCustomScanDirsList();
  }

  async function saveAndScanCustomDirs() {
    const btn = document.getElementById("saveCustomScanDirsBtn");
    if (btn) btn.disabled = true;
    try {
      if (typeof EngineBridge !== 'undefined' && typeof EngineBridge.setCustomScanDirs === 'function') {
        await EngineBridge.setCustomScanDirs(customScanDirsDraft);
      }
      await refreshCustomScanDirsBadge();
      closeCustomScanDirsModal();
      if (typeof Toast !== 'undefined' && Toast.show) {
        Toast.show('已保存自定义扫描目录，正在重新扫描...');
      }
      if (typeof EngineBridge !== 'undefined' && typeof EngineBridge.runFullScan === 'function' && EngineBridge.isNative && EngineBridge.isNative()) {
        await EngineBridge.runFullScan('manual');
        await AnalyticsEngine.init();
      } else if (typeof triggerSidebarScan === 'function') {
        triggerSidebarScan(null);
      }
    } catch (err) {
      console.error('[CustomScanDirs] save failed:', err);
      if (typeof Toast !== 'undefined' && Toast.show) {
        Toast.show('保存扫描目录失败: ' + (err.message || err));
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      refreshCustomScanDirsBadge();
    });
  }

  window.openCustomScanDirsModal = openCustomScanDirsModal;
  window.openScanRulesSettingsFromSkills = openScanRulesSettingsFromSkills;
  window.closeCustomScanDirsModal = closeCustomScanDirsModal;
  window.addCustomScanDirFromInput = addCustomScanDirFromInput;
  window.browseCustomScanDir = browseCustomScanDir;
  window.toggleCustomScanDir = toggleCustomScanDir;
  window.removeCustomScanDir = removeCustomScanDir;
  window.saveAndScanCustomDirs = saveAndScanCustomDirs;
  window.refreshCustomScanDirsBadge = refreshCustomScanDirsBadge;
  window.GUIDE_PROMPT_TEXT = GUIDE_PROMPT_TEXT;
  window.GUIDE_PROMPT_MODES = GUIDE_PROMPT_MODES;
  window.GUIDE_COMMON_SCENES = GUIDE_COMMON_SCENES;
  window.switchGuideMainTab = switchGuideMainTab;
  window.selectGuidePromptMode = selectGuidePromptMode;
  window.setGuideSceneCategory = setGuideSceneCategory;
  window.filterGuideScenes = filterGuideScenes;
  window.toggleGuideScenePrefix = toggleGuideScenePrefix;
  window.copyGuideScenePrompt = copyGuideScenePrompt;
  window.renderGuideWorkspace = renderGuideWorkspace;
  window.copyGuidePrompt = copyGuidePrompt;
  window.copyGuidePromptAndGo = copyGuidePromptAndGo;
  window.openRegistriesModal = openRegistriesModal;
  window.closeRegistriesModal = closeRegistriesModal;
  window.handleSidebarUpdateClick = handleSidebarUpdateClick;
  window.initUpdateChecker = initUpdateChecker;
  window.openUpdatePromptModal = openUpdatePromptModal;
  window.closeUpdatePromptModal = closeUpdatePromptModal;
  window.flushPendingUpdatePrompt = flushPendingUpdatePrompt;
  window.startInAppUpdate = startInAppUpdate;
  window.skipDetectedVersion = skipDetectedVersion;
  window.openAboutUpdatesModal = openAboutUpdatesModal;
  window.closeAboutUpdatesModal = closeAboutUpdatesModal;
  window.switchAboutSubTab = switchAboutSubTab;
  window.loadReleaseHistoryIntoAboutModal = loadReleaseHistoryIntoAboutModal;
  window.triggerManualUpdateCheck = triggerManualUpdateCheck;
  window.toggleAutoUpdateCheck = toggleAutoUpdateCheck;
  window.clearSkippedVersion = clearSkippedVersion;
  window.copyCliUpgradeCommand = copyCliUpgradeCommand;
  window.getCliUpgradeCommand = (p, r) => resolveCliUpgradeCommand(p || _cachedPlatformInfo, r || updateRuntimeState.repo);
  window.openSkillInspector = openSkillInspector;
  window.closeSkillInspector = closeSkillInspector;
  window.openPromptInspector = openPromptInspector;
  window.openResponseInspector = openResponseInspector;
  window.toggleAnswerPreview = toggleAnswerPreview;
  window.handleSessionPromptSearch = handleSessionPromptSearch;
  window.setSessionEditorFilter = setSessionEditorFilter;
  window.setSessionSkillFilter = setSessionSkillFilter;
  window.setSessionViewMode = setSessionViewMode;
  window.setSessionAssocFilter = setSessionAssocFilter;
  window.toggleHasResponseFilter = toggleHasResponseFilter;
  window.closeSessionPage = closeSessionPage;
  window.renderMarkdown = AnalyticsEngine.renderMarkdown;
  window.toggleContentExpansion = AnalyticsEngine.toggleContentExpansion;
}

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

function switchScanSubTab(tab) {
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
            <select onchange="updateScanRuleDirDepthOption(${idx}, this.value)" class="text-[11px] font-mono bg-transparent focus:outline-none cursor-pointer" style="color: var(--ink-primary);">
              <option value="default" ${currentDepthVal === 'default' ? 'selected' : ''}>${_bi(`跟随全局 (${def.max_depth ?? 2}层)`, `Global (${def.max_depth ?? 2})`)}</option>
              ${[0, 1, 2, 3, 4].map(d => `<option value="${d}" ${currentDepthVal === String(d) ? 'selected' : ''}>${d === 0 ? _bi('0 (仅当前)', '0 (Root only)') : _bi(`${d} 层`, `${d} levels`)}</option>`).join('')}
            </select>
          </label>
          <label class="inline-flex items-center space-x-1.5 cursor-pointer select-none px-2 py-1 rounded-lg border" style="border-color: var(--border-subtle);">
            <input type="checkbox" ${item.enabled !== false ? 'checked' : ''} onchange="toggleScanRuleDirEnabled(${idx}, this.checked)" class="w-3.5 h-3.5 accent-emerald-500 cursor-pointer" />
            <span class="text-[11px] font-medium">${_bi('启用扫描', 'Enabled')}</span>
          </label>
          <label class="inline-flex items-center space-x-1.5 cursor-pointer select-none px-2 py-1 rounded-lg border ${item.enabled === false ? 'opacity-50' : ''}" style="border-color: var(--border-subtle);" title="${_bi('开启后在启动自动扫描与定时自动扫描期间包含此目录', 'Include this folder during startup and scheduled auto-scans')}">
            <input type="checkbox" ${item.include_in_auto_scan !== false ? 'checked' : ''} ${item.enabled === false ? 'disabled' : ''} onchange="toggleScanRuleDirAuto(${idx}, this.checked)" class="w-3.5 h-3.5 accent-sky-500 cursor-pointer" />
            <span class="text-[11px] font-medium">${_bi('自动扫描', 'Auto-Scan')}</span>
          </label>
          <button type="button" onclick="toggleScanRuleOverrideEditor(${idx})" class="px-2.5 py-1 rounded-lg border text-[11px] font-medium transition hover:border-sky-500/45 ${isEditing ? 'border-sky-500 text-sky-600 dark:text-sky-300 bg-sky-500/10' : ''}" style="border-color: var(--border-subtle);">
            ${isEditing ? _bi('收起规则', 'Hide Rules') : _bi('高级规则', 'Advanced')}
          </button>
          ${item.kind === 'custom' ? `
            <button type="button" onclick="removeScanRuleDir(${idx})" title="${_bi('移除自定义目录', 'Remove custom folder')}" class="p-1.5 rounded-lg text-rose-500/80 hover:text-rose-500 hover:bg-rose-500/10 transition">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          ` : ''}
        </div>
      </div>

      ${isEditing ? `
        <div class="pt-2.5 border-t grid grid-cols-1 md:grid-cols-3 gap-2.5 items-end" style="border-color: var(--border-subtle);">
          <label class="space-y-1">
            <span class="text-[10px] font-semibold block opacity-75">${_bi('单目录递归深度', 'Folder Recursion Depth')}</span>
            <select onchange="updateScanRuleDirOverride(${idx}, 'max_depth', this.value)" class="w-full text-xs font-mono rounded-lg px-2 py-1.5 border bg-transparent" style="border-color: var(--border-subtle); color: var(--ink-primary);">
              ${[0, 1, 2, 3, 4].map(d => `<option value="${d}" ${(eff.max_depth ?? 2) === d ? 'selected' : ''}>${d === 0 ? _bi('0（仅当前目录）', '0 (Current folder only)') : _bi(`${d} 层子目录`, `${d} levels`)}</option>`).join('')}
            </select>
          </label>
          <label class="space-y-1">
            <span class="text-[10px] font-semibold block opacity-75">${_bi('匹配模式（逗号分隔）', 'File Patterns (comma-separated)')}</span>
            <input type="text" value="${esc((eff.file_patterns || []).join(', '))}" onchange="updateScanRuleDirOverride(${idx}, 'file_patterns', this.value)" class="w-full text-xs font-mono rounded-lg px-2 py-1.5 border bg-transparent" style="border-color: var(--border-subtle); color: var(--ink-primary);" />
          </label>
          <div class="flex items-end gap-2">
            <label class="space-y-1 flex-1 min-w-0">
              <span class="text-[10px] font-semibold block opacity-75">${_bi('排除目录（逗号分隔）', 'Exclude Folders (comma-separated)')}</span>
              <input type="text" value="${esc((eff.exclude_dirs || []).join(', '))}" onchange="updateScanRuleDirOverride(${idx}, 'exclude_dirs', this.value)" class="w-full text-xs font-mono rounded-lg px-2 py-1.5 border bg-transparent" style="border-color: var(--border-subtle); color: var(--ink-primary);" />
            </label>
            ${item.rule_override ? `
              <button type="button" onclick="resetScanRuleDirOverride(${idx})" class="px-2.5 py-1.5 rounded-lg border text-[11px] font-medium text-amber-600 dark:text-amber-300 border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 flex-shrink-0">${_bi('恢复默认', 'Reset')}</button>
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
    return `<button type="button" onclick="setScanRulesFilterType('${it.key}')" class="px-2.5 py-1 rounded-lg border transition flex items-center space-x-1 ${cls}" style="${style}"><span>${it.label}</span><span class="font-mono text-[10px] opacity-80">${it.count}</span></button>`;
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
    listEl.innerHTML = `<div class="p-4 text-center text-xs opacity-70 rounded-xl border border-dashed space-y-2" style="border-color: var(--border-subtle);"><div>暂无扫描目录</div><button type="button" onclick="openScanRuleAddModal()" class="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition"><i data-lucide="folder-plus" class="w-3.5 h-3.5"></i><span>添加自定义目录</span></button></div>`;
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
        <button type="button" onclick="resetScanRulesSearchAndFilter()" class="px-3 py-1.5 rounded-lg border text-[11px] font-medium hover:border-sky-500/45 transition" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);">清除搜索与筛选</button>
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
        : `<div class="p-3.5 text-center text-xs opacity-75 rounded-xl border border-dashed flex flex-col sm:flex-row items-center justify-center gap-2" style="border-color: var(--border-subtle);"><span>${_bi('尚未添加自定义目录', 'No custom folders added yet')}</span><button type="button" onclick="openScanRuleAddModal()" class="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-600/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/25 text-[11px] font-semibold transition"><i data-lucide="plus" class="w-3 h-3"></i><span>${_bi('添加自定义目录', 'Add Custom Folder')}</span></button></div>`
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
      <div onclick="openScanDetailModal('${AnalyticsEngine.escapeQuotes(rec.id)}')" class="prism-surface-card rounded-2xl p-4 cursor-pointer transition hover:border-sky-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

// =========================================================================
// GLOBAL SPOTLIGHT FUZZY SEARCH MODAL (CMD/CTRL + K)
// =========================================================================
let _spotlightOpen = false;
let _spotlightTab = 'all';
let _spotlightQuery = '';
let _spotlightResults = [];
let _spotlightActiveIdx = 0;

function renderSpotlightTabs() {
  const tabsEl = document.getElementById('spotlightTabs');
  if (!tabsEl) return;
  const tabDefs = [
    { id: 'all', label: _bi('全部', 'All') },
    { id: 'sessions', label: _bi('对话历史', 'Chats') },
    { id: 'skills', label: _bi('技能', 'Skills') }
  ];
  tabsEl.innerHTML = tabDefs.map(t => {
    const active = _spotlightTab === t.id;
    return `<button type="button" data-spot-tab="${t.id}" onclick="setSpotlightTab('${t.id}')" class="px-2.5 py-1 rounded-lg transition ${active ? 'font-bold bg-emerald-500 text-white shadow-sm' : 'font-medium opacity-75 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'}">${t.label}</button>`;
  }).join('');
}

function renderSpotlightResults() {
  const listEl = document.getElementById('spotlightResultsList');
  const statsEl = document.getElementById('spotlightMatchStats');
  const clearBtn = document.getElementById('spotlightClearBtn');
  if (!listEl) return;

  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !_spotlightQuery.trim());
  }

  _spotlightResults = (typeof AnalyticsEngine !== 'undefined' && typeof AnalyticsEngine.searchSpotlight === 'function')
    ? AnalyticsEngine.searchSpotlight(_spotlightQuery, _spotlightTab, 40)
    : [];

  if (_spotlightActiveIdx >= _spotlightResults.length) {
    _spotlightActiveIdx = Math.max(0, _spotlightResults.length - 1);
  }

  if (statsEl) {
    statsEl.textContent = _spotlightQuery.trim()
      ? _bi(`匹配 ${_spotlightResults.length} 项（按相关性排序）`, `${_spotlightResults.length} matches (by relevance)`)
      : _bi(`推荐 ${_spotlightResults.length} 项`, `${_spotlightResults.length} suggested`);
  }

  if (_spotlightResults.length === 0) {
    listEl.innerHTML = `
      <div class="py-10 text-center space-y-1.5 opacity-65">
        <div class="text-xs font-semibold">${_bi('未找到匹配的对话历史或技能', 'No matching chats or skills found')}</div>
        <div class="text-[11px]">${_bi('请尝试更换关键词或空格拆分多关键词搜索', 'Try shorter or space-separated keywords')}</div>
      </div>
    `;
    return;
  }

  const esc = AnalyticsEngine.escapeHtml || (s => String(s || ''));
  const hl = (txt) => (_spotlightQuery.trim() && typeof AnalyticsEngine.highlightKeywords === 'function')
    ? AnalyticsEngine.highlightKeywords(txt, _spotlightQuery)
    : esc(txt);

  listEl.innerHTML = _spotlightResults.map((item, idx) => {
    const isSelected = idx === _spotlightActiveIdx;
    const isSession = item.kind === 'session';
    const editorLogo = (item.editor && typeof getEditorLogoSvg === 'function')
      ? getEditorLogoSvg(item.editor, 'w-5 h-5')
      : (isSession ? '<i data-lucide="history" class="w-4 h-4 text-purple-400"></i>' : '<i data-lucide="layers" class="w-4 h-4 text-emerald-400"></i>');
    const kindBadge = isSession
      ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/25 flex-shrink-0">${_bi('对话', 'Chat')}</span>`
      : `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 flex-shrink-0">${_bi('技能', 'Skill')}</span>`;

    return `
      <button type="button" data-spot-idx="${idx}" onclick="activateSpotlightResult(${idx})" onmouseenter="hoverSpotlightIndex(${idx})" class="w-full text-left p-2.5 rounded-xl border transition flex items-start gap-2.5 ${isSelected ? 'border-emerald-500/60 bg-emerald-500/15 shadow-sm' : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'}">
        <span class="w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5" style="background: var(--surface-card); border-color: var(--border-subtle);">${editorLogo}</span>
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0">
              ${kindBadge}
              <span class="text-xs font-bold truncate" style="color: var(--ink-primary);">${hl(item.title)}</span>
            </div>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/20 flex-shrink-0">${esc(item.matchSource)}</span>
          </div>
          <div class="text-[11px] font-mono opacity-70 truncate" style="color: var(--ink-secondary);">${esc(item.subtitle)}</div>
          ${item.snippet ? `<div class="text-[11px] line-clamp-2 leading-relaxed opacity-85" style="color: var(--ink-secondary);">${hl(item.snippet)}</div>` : ''}
        </div>
      </button>
    `;
  }).join('');

  refreshIcons(listEl);
  const activeEl = listEl.querySelector(`[data-spot-idx="${_spotlightActiveIdx}"]`);
  if (activeEl && typeof activeEl.scrollIntoView === 'function') {
    activeEl.scrollIntoView({ block: 'nearest' });
  }
}

function hoverSpotlightIndex(idx) {
  if (_spotlightActiveIdx === idx) return;
  _spotlightActiveIdx = idx;
  const listEl = document.getElementById('spotlightResultsList');
  if (!listEl) return;
  listEl.querySelectorAll('[data-spot-idx]').forEach(el => {
    const i = Number(el.getAttribute('data-spot-idx'));
    if (i === idx) {
      el.classList.add('border-emerald-500/60', 'bg-emerald-500/15', 'shadow-sm');
      el.classList.remove('border-transparent');
    } else {
      el.classList.remove('border-emerald-500/60', 'bg-emerald-500/15', 'shadow-sm');
      el.classList.add('border-transparent');
    }
  });
}

function openSpotlightSearch(initialTab = 'all', initialQuery = '') {
  const modal = document.getElementById('spotlightSearchModal');
  const input = document.getElementById('spotlightSearchInput');
  if (!modal || !input) return;
  _spotlightOpen = true;
  _spotlightTab = ['all', 'sessions', 'skills'].includes(initialTab) ? initialTab : 'all';
  if (typeof initialQuery === 'string' && initialQuery.trim()) {
    _spotlightQuery = initialQuery;
  }
  _spotlightActiveIdx = 0;

  input.value = _spotlightQuery;
  input.placeholder = _bi(
    '输入关键词分词模糊检索对话历史与技能（支持中英文、空格分词、匹配度置顶）...',
    'Fuzzy search chats & skills (multi-token, relevance ranked)...'
  );
  const footerHint = document.getElementById('spotlightFooterHint');
  if (footerHint) {
    footerHint.textContent = _bi(
      '↑↓ 选择 · Enter 直达详情并精准定位 · ESC 关闭',
      '↑↓ Navigate · Enter Jump to detail · ESC Close'
    );
  }
  const footerSortHint = document.getElementById('spotlightFooterSortHint');
  if (footerSortHint) {
    footerSortHint.textContent = _bi('匹配度优先级排序', 'Ranked by relevance');
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
  renderSpotlightTabs();
  renderSpotlightResults();
  refreshIcons(modal);
  setTimeout(() => {
    input.focus();
    input.select();
  }, 20);
}

function closeSpotlightSearch() {
  const modal = document.getElementById('spotlightSearchModal');
  _spotlightOpen = false;
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  if (typeof window !== 'undefined' && typeof window.flushPendingUpdatePrompt === 'function') {
    window.flushPendingUpdatePrompt();
  }
}

function setSpotlightTab(tab) {
  _spotlightTab = ['all', 'sessions', 'skills'].includes(tab) ? tab : 'all';
  _spotlightActiveIdx = 0;
  renderSpotlightTabs();
  renderSpotlightResults();
}

function clearSpotlightQuery() {
  const input = document.getElementById('spotlightSearchInput');
  _spotlightQuery = '';
  _spotlightActiveIdx = 0;
  if (input) {
    input.value = '';
    input.focus();
  }
  renderSpotlightResults();
}

function activateSpotlightResult(idx) {
  const item = _spotlightResults[idx];
  if (!item) return;
  const querySnap = _spotlightQuery.trim();
  closeSpotlightSearch();

  if (item.kind === 'session') {
    if (typeof selectSidebarNav === 'function') {
      selectSidebarNav('sessions');
    } else if (typeof AnalyticsEngine.switchTab === 'function') {
      AnalyticsEngine.switchTab('sessions');
    }
    requestAnimationFrame(() => {
      AnalyticsEngine.openSessionPage(item.id, {
        highlightQuery: querySnap,
        targetTurnIndex: Number.isInteger(item.turnIndex) ? item.turnIndex : -1
      });
    });
  } else if (item.kind === 'skill') {
    if (typeof selectSidebarNav === 'function') {
      selectSidebarNav('skills');
    } else if (typeof AnalyticsEngine.switchTab === 'function') {
      AnalyticsEngine.switchTab('skills');
    }
    requestAnimationFrame(() => {
      if (typeof openSkillInspector === 'function') {
        openSkillInspector(item.id, null, { highlightQuery: querySnap });
      }
    });
  }
}

if (typeof window !== 'undefined' && !window.__omsSpotlightBound) {
  window.__omsSpotlightBound = true;
  document.addEventListener('DOMContentLoaded', () => {
    const spotInput = document.getElementById('spotlightSearchInput');
    if (spotInput) {
      spotInput.addEventListener('input', (e) => {
        _spotlightQuery = e.target.value || '';
        _spotlightActiveIdx = 0;
        renderSpotlightResults();
      });
      spotInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (_spotlightResults.length > 0) {
            _spotlightActiveIdx = (_spotlightActiveIdx + 1) % _spotlightResults.length;
            renderSpotlightResults();
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (_spotlightResults.length > 0) {
            _spotlightActiveIdx = (_spotlightActiveIdx - 1 + _spotlightResults.length) % _spotlightResults.length;
            renderSpotlightResults();
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          activateSpotlightResult(_spotlightActiveIdx);
        }
      });
    }
  });

  window.openSpotlightSearch = openSpotlightSearch;
  window.closeSpotlightSearch = closeSpotlightSearch;
  window.setSpotlightTab = setSpotlightTab;
  window.clearSpotlightQuery = clearSpotlightQuery;
  window.activateSpotlightResult = activateSpotlightResult;
  window.hoverSpotlightIndex = hoverSpotlightIndex;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AnalyticsEngine,
    Toast,
    GUIDE_PROMPT_TEXT,
    copyGuidePrompt,
    copyGuidePromptAndGo,
    openResponseInspector,
    toggleAnswerPreview,
    renderMarkdown: AnalyticsEngine.renderMarkdown,
    toggleContentExpansion: AnalyticsEngine.toggleContentExpansion,
    escapeQuotes: AnalyticsEngine.escapeQuotes,
    pathBasename: AnalyticsEngine.pathBasename,
    getCliUpgradeCommand: resolveCliUpgradeCommand,
    compareAssistantsByUsageAndPriority: AnalyticsEngine.compareAssistantsByUsageAndPriority,
    getSessionJumpMeta: AnalyticsEngine.getSessionJumpMeta,
    shouldAutoPromptUpdate
  };
}
