(function () {
  'use strict';

  const DEFAULT_MAX_ENTRIES = 50;
  const BLOCKING_MODAL_IDS = [
    'imageLightboxModal',
    'spotlightSearchModal',
    'updatePromptModal',
    'scanRuleAddDirModal',
    'customScanDirsModal',
    'registriesModal',
    'scanDetailModal'
  ];

  function normalizeTab(tab) {
    if (!tab) return 'dashboard';
    return tab === 'editors' ? 'skills' : String(tab);
  }

  function normalizeSubTab(tab, subTab) {
    if (tab === 'scans') return subTab === 'rules' ? 'rules' : 'history';
    if (tab === 'about') return subTab === 'history' ? 'history' : 'info';
    return '';
  }

  function normalizeSessionOptions(opts) {
    if (!opts || typeof opts !== 'object') return null;
    const out = {};
    if (opts.highlightQuery) out.highlightQuery = String(opts.highlightQuery);
    if (Number.isInteger(opts.targetTurnIndex) && opts.targetTurnIndex >= 0) {
      out.targetTurnIndex = opts.targetTurnIndex;
    }
    return Object.keys(out).length ? out : null;
  }

  function buildSnapshotKey(snap) {
    const tab = normalizeTab(snap && snap.tab);
    const subTab = normalizeSubTab(tab, snap && snap.subTab);
    const sessionId = tab === 'sessions' && snap && snap.sessionId ? String(snap.sessionId) : '';
    if (sessionId) return `${tab}::detail::${sessionId}`;
    if (subTab) return `${tab}::${subTab}`;
    return tab;
  }

  function normalizeSnapshot(raw) {
    const tab = normalizeTab(raw && raw.tab);
    const subTab = normalizeSubTab(tab, raw && raw.subTab);
    const sessionId = tab === 'sessions' && raw && raw.sessionId ? String(raw.sessionId) : '';
    const sessionOptions = sessionId ? normalizeSessionOptions(raw && raw.sessionOptions) : null;
    const label = raw && raw.label ? String(raw.label).trim() : '';
    const scrollTop = Number.isFinite(raw && raw.scrollTop) ? Math.max(0, Number(raw.scrollTop)) : 0;
    const entry = { tab, subTab, sessionId, sessionOptions, label, scrollTop };
    entry.key = buildSnapshotKey(entry);
    return entry;
  }

  function createHistoryStack(options) {
    const maxEntries = Math.max(2, Number((options && options.maxEntries) || DEFAULT_MAX_ENTRIES));
    let entries = [];
    let index = -1;

    function current() {
      return index >= 0 && index < entries.length ? entries[index] : null;
    }

    function canBack() {
      return index > 0;
    }

    function canForward() {
      return index >= 0 && index < entries.length - 1;
    }

    function peekBack() {
      return canBack() ? entries[index - 1] : null;
    }

    function peekForward() {
      return canForward() ? entries[index + 1] : null;
    }

    function push(rawSnap, currentScrollTop) {
      const next = normalizeSnapshot(rawSnap);
      const cur = current();
      if (cur && cur.key === next.key) {
        if (next.sessionOptions) cur.sessionOptions = next.sessionOptions;
        if (next.label) cur.label = next.label;
        return false;
      }
      if (cur && Number.isFinite(currentScrollTop)) {
        cur.scrollTop = Math.max(0, Number(currentScrollTop));
      }
      if (index < entries.length - 1) {
        entries = entries.slice(0, index + 1);
      }
      entries.push(next);
      if (entries.length > maxEntries) {
        entries = entries.slice(entries.length - maxEntries);
      }
      index = entries.length - 1;
      return true;
    }

    function replace(rawSnap, currentScrollTop) {
      const next = normalizeSnapshot(rawSnap);
      if (index < 0) {
        entries = [next];
        index = 0;
        return true;
      }
      if (Number.isFinite(currentScrollTop)) {
        next.scrollTop = Math.max(0, Number(currentScrollTop));
      }
      entries[index] = next;
      return true;
    }

    function back(currentScrollTop) {
      if (!canBack()) return null;
      if (Number.isFinite(currentScrollTop) && entries[index]) {
        entries[index].scrollTop = Math.max(0, Number(currentScrollTop));
      }
      index -= 1;
      return entries[index];
    }

    function forward(currentScrollTop) {
      if (!canForward()) return null;
      if (Number.isFinite(currentScrollTop) && entries[index]) {
        entries[index].scrollTop = Math.max(0, Number(currentScrollTop));
      }
      index += 1;
      return entries[index];
    }

    function snapshot() {
      return {
        index,
        length: entries.length,
        canBack: canBack(),
        canForward: canForward(),
        current: current(),
        entries: entries.map((e) => ({ ...e }))
      };
    }

    return {
      current,
      canBack,
      canForward,
      peekBack,
      peekForward,
      push,
      replace,
      back,
      forward,
      snapshot
    };
  }

  function isEditableTarget(target) {
    if (!target) return false;
    const tag = String(target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable === true) return true;
    if (typeof target.getAttribute === 'function') {
      const ce = target.getAttribute('contenteditable');
      if (ce === '' || ce === 'true' || ce === 'plaintext-only') return true;
    }
    if (typeof target.closest === 'function') {
      if (target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]')) {
        return true;
      }
    }
    return false;
  }

  function hasBlockingModalOpen(doc) {
    if (!doc || typeof doc.getElementById !== 'function') return false;
    for (const id of BLOCKING_MODAL_IDS) {
      const el = doc.getElementById(id);
      if (el && el.classList && !el.classList.contains('hidden')) {
        return true;
      }
    }
    const drawer = doc.getElementById('skillPopover');
    if (drawer && drawer.classList && drawer.classList.contains('active')) {
      return true;
    }
    return false;
  }

  function classifyNavEvent(e, options) {
    if (!e) return null;
    const modalOpen = Boolean(options && options.modalOpen);
    if (modalOpen) return null;

    if (typeof e.button === 'number' && (e.type === 'mouseup' || e.type === 'auxclick')) {
      if (e.button === 3) return 'back';
      if (e.button === 4) return 'forward';
      return null;
    }

    if (e.type !== 'keydown') return null;
    if (e.shiftKey) return null;
    if (isEditableTarget(e.target)) return null;

    const key = String(e.key || '');
    const metaOnly = Boolean(e.metaKey && !e.ctrlKey && !e.altKey);
    const ctrlOnly = Boolean(e.ctrlKey && !e.metaKey && !e.altKey);
    const altOnly = Boolean(e.altKey && !e.metaKey && !e.ctrlKey);

    if (metaOnly && (key === '[' || key === 'ArrowLeft')) return 'back';
    if (metaOnly && (key === ']' || key === 'ArrowRight')) return 'forward';
    if (altOnly && key === 'ArrowLeft') return 'back';
    if (altOnly && key === 'ArrowRight') return 'forward';
    if (ctrlOnly && key === '[') return 'back';
    if (ctrlOnly && key === ']') return 'forward';

    return null;
  }

  function getLang() {
    if (typeof window !== 'undefined' && window.I18n && typeof window.I18n.getLang === 'function') {
      return window.I18n.getLang() === 'en' ? 'en' : 'zh';
    }
    return 'zh';
  }

  function t(zh, en) {
    return getLang() === 'en' ? en : zh;
  }

  function getTabLabel(tab) {
    const labels = {
      dashboard: ['概览仪表盘', 'Dashboard'],
      guide: ['快速上手', 'Quick Start'],
      scenarios: ['常用场景', 'Scenarios'],
      skills: ['技能库', 'Skills'],
      sessions: ['对话历史', 'Sessions'],
      scans: ['扫描记录', 'Scan History'],
      audit: ['规则体检', 'Rule Audit'],
      workflows: ['工作流', 'Workflows'],
      faq: ['常见问题', 'FAQ'],
      about: ['设置与更新', 'Settings & Updates']
    };
    const pair = labels[normalizeTab(tab)] || labels.dashboard;
    return t(pair[0], pair[1]);
  }

  function getSubTabLabel(tab, subTab) {
    if (tab === 'scans') {
      return subTab === 'rules' ? t('扫描设置', 'Scan Rules') : t('记录列表', 'Records');
    }
    if (tab === 'about') {
      return subTab === 'history' ? t('版本历史', 'Release Notes') : t('关于与更新', 'About & Updates');
    }
    return '';
  }

  function formatEntryLabel(entry) {
    if (!entry) return '';
    const base = getTabLabel(entry.tab);
    if (entry.tab === 'sessions' && entry.sessionId) {
      return `${base} / ${entry.label || entry.sessionId.slice(0, 12)}`;
    }
    const sub = getSubTabLabel(entry.tab, entry.subTab);
    if (sub) return `${base} / ${sub}`;
    return base;
  }

  function getScrollContainer() {
    if (typeof document === 'undefined') return null;
    return document.querySelector('.scroll-contain');
  }

  function getScrollTop() {
    const el = getScrollContainer();
    return el ? (Number(el.scrollTop) || 0) : 0;
  }

  function setScrollTop(value) {
    const el = getScrollContainer();
    if (!el) return;
    const top = Math.max(0, Number(value) || 0);
    const apply = () => {
      try {
        if (typeof el.scrollTo === 'function') {
          el.scrollTo({ top, behavior: 'auto' });
        } else {
          el.scrollTop = top;
        }
      } catch (e) {
        el.scrollTop = top;
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(apply);
    } else {
      apply();
    }
  }

  function shortcutHint(dir) {
    const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(String(navigator.platform || navigator.userAgent || ''));
    if (dir === 'back') return isMac ? '⌘[ / ⌥←' : 'Alt+← / Ctrl+[';
    return isMac ? '⌘] / ⌥→' : 'Alt+→ / Ctrl+]';
  }

  function createController() {
    const stack = createHistoryStack({ maxEntries: DEFAULT_MAX_ENTRIES });
    let isRestoring = false;
    let bound = false;

    function escapeText(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function updateUI() {
      if (typeof document === 'undefined') return;
      const backBtn = document.getElementById('appNavBackBtn');
      const fwdBtn = document.getElementById('appNavForwardBtn');
      const crumb = document.getElementById('appNavBreadcrumb');

      const backEntry = stack.peekBack();
      const fwdEntry = stack.peekForward();
      const curEntry = stack.current();

      if (backBtn) {
        const can = Boolean(backEntry);
        backBtn.disabled = !can;
        backBtn.setAttribute('aria-disabled', can ? 'false' : 'true');
        const hint = shortcutHint('back');
        backBtn.title = can
          ? `${t('后退', 'Back')}: ${formatEntryLabel(backEntry)} (${hint})`
          : `${t('后退', 'Back')} (${hint})`;
        backBtn.setAttribute('aria-label', t('后退', 'Back'));
      }
      if (fwdBtn) {
        const can = Boolean(fwdEntry);
        fwdBtn.disabled = !can;
        fwdBtn.setAttribute('aria-disabled', can ? 'false' : 'true');
        const hint = shortcutHint('forward');
        fwdBtn.title = can
          ? `${t('前进', 'Forward')}: ${formatEntryLabel(fwdEntry)} (${hint})`
          : `${t('前进', 'Forward')} (${hint})`;
        fwdBtn.setAttribute('aria-label', t('前进', 'Forward'));
      }
      if (crumb && curEntry) {
        const base = getTabLabel(curEntry.tab);
        const parts = [`<span class="font-semibold" style="color: var(--ink-primary);">${escapeText(base)}</span>`];
        if (curEntry.tab === 'sessions' && curEntry.sessionId) {
          parts.push(`<span class="opacity-45">/</span>`);
          parts.push(`<span class="truncate opacity-80" title="${escapeText(curEntry.label || curEntry.sessionId)}">${escapeText(curEntry.label || curEntry.sessionId)}</span>`);
        } else {
          const sub = getSubTabLabel(curEntry.tab, curEntry.subTab);
          if (sub) {
            parts.push(`<span class="opacity-45">/</span>`);
            parts.push(`<span class="truncate opacity-80">${escapeText(sub)}</span>`);
          }
        }
        crumb.innerHTML = parts.join(' ');
      }
      if (typeof window !== 'undefined' && window.lucide && typeof window.lucide.createIcons === 'function') {
        const bar = document.getElementById('appNavBar');
        if (bar && typeof bar.querySelector === 'function' && bar.querySelector('i[data-lucide]')) {
          window.lucide.createIcons({ root: bar });
        }
      }
    }

    function record(rawSnap, opts) {
      if (isRestoring) return false;
      const scrollTop = getScrollTop();
      const changed = (opts && opts.replace)
        ? stack.replace(rawSnap, scrollTop)
        : stack.push(rawSnap, scrollTop);
      updateUI();
      return changed;
    }

    function applyEntry(entry) {
      if (!entry || typeof window === 'undefined') return;
      isRestoring = true;
      try {
        const engine = window.AnalyticsEngine;
        if (engine && typeof engine.switchTab === 'function') {
          engine.switchTab(entry.tab, true, { skipNav: true, subTab: entry.subTab });
        }
        if (entry.tab === 'scans' && typeof window.switchScanSubTab === 'function') {
          window.switchScanSubTab(entry.subTab || 'history', true);
        } else if (entry.tab === 'about' && typeof window.switchAboutSubTab === 'function') {
          window.switchAboutSubTab(entry.subTab || 'info', true);
        }
        if (entry.tab === 'sessions') {
          if (entry.sessionId && engine && typeof engine.openSessionPage === 'function') {
            engine.openSessionPage(entry.sessionId, { ...(entry.sessionOptions || {}), skipNav: true });
          } else if (engine && typeof engine.closeSessionPage === 'function') {
            engine.closeSessionPage({ skipNav: true });
          }
        }
        updateUI();
        setScrollTop(entry.scrollTop || 0);
      } finally {
        isRestoring = false;
      }
    }

    function goBack() {
      const entry = stack.back(getScrollTop());
      if (!entry) return false;
      applyEntry(entry);
      return true;
    }

    function goForward() {
      const entry = stack.forward(getScrollTop());
      if (!entry) return false;
      applyEntry(entry);
      return true;
    }

    function canCloseSessionViaBack() {
      const cur = stack.current();
      const prev = stack.peekBack();
      return Boolean(cur && cur.tab === 'sessions' && cur.sessionId && prev && prev.tab === 'sessions' && !prev.sessionId);
    }

    function bindListeners() {
      if (bound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
      bound = true;

      window.addEventListener('keydown', (e) => {
        const action = classifyNavEvent(e, { modalOpen: hasBlockingModalOpen(document) });
        if (!action) return;
        const didMove = action === 'back' ? goBack() : goForward();
        if (didMove || (e.metaKey || e.altKey) && (e.key === '[' || e.key === ']')) {
          e.preventDefault();
        }
      });

      const handleMouseNav = (e) => {
        const action = classifyNavEvent(e, { modalOpen: hasBlockingModalOpen(document) });
        if (!action) return;
        e.preventDefault();
        if (e.type === 'mouseup') {
          if (action === 'back') goBack();
          else goForward();
        }
      };

      window.addEventListener('mouseup', handleMouseNav);
      window.addEventListener('auxclick', handleMouseNav);
      window.addEventListener('ohmyskills:langchange', () => updateUI());
    }

    bindListeners();

    return {
      record,
      goBack,
      goForward,
      canBack: () => stack.canBack(),
      canForward: () => stack.canForward(),
      current: () => stack.current(),
      peekBack: () => stack.peekBack(),
      peekForward: () => stack.peekForward(),
      canCloseSessionViaBack,
      isRestoring: () => isRestoring,
      updateUI,
      snapshot: () => stack.snapshot(),
      // Pure exports for unit tests
      createHistoryStack,
      buildSnapshotKey,
      classifyNavEvent,
      isEditableTarget,
      hasBlockingModalOpen
    };
  }

  const AppNav = createController();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      AppNav,
      createHistoryStack,
      buildSnapshotKey,
      normalizeSnapshot,
      classifyNavEvent,
      isEditableTarget,
      hasBlockingModalOpen
    };
  }
  if (typeof window !== 'undefined') {
    window.AppNav = AppNav;
  }
})();
