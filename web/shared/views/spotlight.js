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
    return `<button type="button" data-spot-tab="${t.id}" data-oms-on-click="setSpotlightTab('${t.id}')" class="px-2.5 py-1 rounded-lg transition ${active ? 'font-bold bg-emerald-500 text-white shadow-sm' : 'font-medium opacity-75 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'}">${t.label}</button>`;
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
      <button type="button" data-spot-idx="${idx}" data-oms-on-click="activateSpotlightResult(${idx})" data-oms-on-mouseenter="hoverSpotlightIndex(${idx})" class="w-full text-left p-2.5 rounded-xl border transition flex items-start gap-2.5 ${isSelected ? 'border-emerald-500/60 bg-emerald-500/15 shadow-sm' : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'}">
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

