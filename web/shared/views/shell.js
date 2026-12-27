// Extracted from web/app/app.html for CSP strictness (zero inline scripts).
// =========================================================================
// 光棱 · Prism 物理引擎（水滴表面张力 / 0.20s 原位缩放 / 跨区飞珠 / 翡翠星花）
// =========================================================================
const PRISM_SPRING = {
  droplet: { k: 340, c: 16 },
  snappy: { k: 420, c: 30 }
};

function createWaterDropletPill(pillEl) {
  let y = 0, v = 0, target = 0, raf = 0, lastTs = 0;
  const { k, c } = PRISM_SPRING.droplet;
  function step(now) {
    const dt = Math.min(0.032, (now - lastTs) / 1000);
    lastTs = now;
    const f = -k * (y - target) - c * v;
    v += f * dt;
    y += v * dt;
    const stretch = 1 + Math.min(0.24, Math.abs(v) * 0.00045);
    const squash = 1 / Math.sqrt(stretch);
    pillEl.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scaleY(${stretch.toFixed(3)}) scaleX(${squash.toFixed(3)})`;
    if (Math.abs(y - target) < 0.25 && Math.abs(v) < 1.2) {
      y = target; v = 0; raf = 0;
      pillEl.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(1)`;
      return;
    }
    raf = requestAnimationFrame(step);
  }
  return {
    el: pillEl,
    glideTo(nextY) {
      target = nextY;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        y = target;
        pillEl.style.transform = `translate3d(0, ${y}px, 0)`;
        return;
      }
      if (!raf) { lastTs = performance.now(); raf = requestAnimationFrame(step); }
    }
  };
}

const sidebarPillEl = document.getElementById('sidebarDropletPill');
const sidebarDropletCtrl = sidebarPillEl ? createWaterDropletPill(sidebarPillEl) : null;

function syncSidebarDroplet(btnEl) {
  if (!sidebarDropletCtrl || !sidebarDropletCtrl.el || !btnEl) return;
  const shell = document.getElementById('sidebarNavShell');
  if (!shell) return;
  if (!shell.contains(btnEl)) {
    sidebarDropletCtrl.el.style.opacity = '0';
    return;
  }
  sidebarDropletCtrl.el.style.opacity = '';
  const topOffset = btnEl.offsetTop;
  sidebarDropletCtrl.glideTo(topOffset);
}

// 跨区域操作飞行液珠轨迹
function launchDroplet(fromEl, toEl) {
  if (!fromEl || !toEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r1 = fromEl.getBoundingClientRect();
  const r2 = toEl.getBoundingClientRect();
  const sx = r1.left + r1.width / 2;
  const sy = r1.top + r1.height / 2;
  const ex = r2.left + r2.width / 2;
  const ey = r2.top + r2.height / 2;
  const drop = document.createElement('div');
  drop.className = 'prism-flight-drop';
  drop.style.left = sx + 'px';
  drop.style.top = sy + 'px';
  document.body.appendChild(drop);

  const start = performance.now();
  const dur = 340;
  function frame(now) {
    const t = Math.min(1, (now - start) / dur);
    const ease = 1 - Math.pow(1 - t, 3);
    const arc = -42 * Math.sin(Math.PI * t);
    const dx = (ex - sx) * ease;
    const dy = (ey - sy) * ease + arc;
    const scale = 1 - 0.35 * t;
    drop.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(2)})`;
    drop.style.opacity = t > 0.85 ? String((1 - t) / 0.15) : '1';
    if (t < 1) {
      requestAnimationFrame(frame);
    } else {
      drop.remove();
      triggerEmeraldSparkle(toEl);
    }
  }
  requestAnimationFrame(frame);
}

// 翡翠星花微光完成礼（禁删除横线）
function triggerEmeraldSparkle(anchorEl) {
  if (!anchorEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = anchorEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  for (let i = 0; i < 6; i++) {
    const dot = document.createElement('span');
    dot.className = 'prism-sparkle-dot';
    const angle = (Math.PI * 2 * i) / 6 + (Math.random() * 0.3);
    const dist = 16 + Math.random() * 14;
    dot.style.left = cx + 'px';
    dot.style.top = cy + 'px';
    dot.style.setProperty('--tx', (Math.cos(angle) * dist).toFixed(1) + 'px');
    dot.style.setProperty('--ty', (Math.sin(angle) * dist).toFixed(1) + 'px');
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 380);
  }
}

function triggerPrismRefresh(btnEl) {
  const targetPill = document.getElementById('analyticsStatusPill') || document.getElementById('toast-container');
  launchDroplet(btnEl, targetPill);
  if (typeof reloadAllLocalData === 'function') reloadAllLocalData();
}

async function triggerSidebarScan(btnEl) {
  const iconEl = document.getElementById('sidebarScanIcon') || (btnEl && btnEl.querySelector('svg, [data-lucide]'));
  if (btnEl) btnEl.disabled = true;
  if (iconEl) iconEl.classList.add('animate-spin');
  try {
    if (typeof triggerPrismRefresh === 'function') {
      await reloadAllLocalData();
    }
  } finally {
    if (btnEl) btnEl.disabled = false;
    if (iconEl) iconEl.classList.remove('animate-spin');
  }
}

// Theme Management: 默认日光四极柔光场 (light)，支持暗夜 Obsidian Mica (dark)
function getStoredTheme() {
  try {
    return localStorage.getItem('ohmyskills_theme') || 'light';
  } catch (e) {
    return 'light';
  }
}

function applyTheme(theme) {
  const root = document.documentElement;
  const icon = document.getElementById('themeToggleIcon');
  const text = document.getElementById('themeToggleText');
  const tFn = (k, fb) => (typeof I18n !== 'undefined' && I18n.t) ? I18n.t(k) : fb;
  if (theme === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
    root.setAttribute('data-theme', 'light');
    if (text) text.textContent = tFn('app.nav.theme_light', '日光柔光');
    if (icon) {
      icon.setAttribute('data-lucide', 'sun');
      icon.className = 'w-4 h-4 flex-shrink-0 text-amber-500';
    }
  } else {
    root.classList.remove('light');
    root.classList.add('dark');
    root.setAttribute('data-theme', 'dark');
    if (text) text.textContent = tFn('app.nav.theme_dark', '暗夜 Mica');
    if (icon) {
      icon.setAttribute('data-lucide', 'moon');
      icon.className = 'w-4 h-4 flex-shrink-0 text-sky-400';
    }
  }
  if (window.lucide && icon && icon.parentElement) {
    window.lucide.createIcons({ root: icon.parentElement });
  }
}

function setSidebarActive(id) {
  document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(id);
  if (target) {
    target.classList.add('active');
    syncSidebarDroplet(target);
  }
}

function selectSidebarNav(tab) {
  const targetTab = tab === 'editors' ? 'skills' : tab;
  setSidebarActive('side-btn-' + targetTab);
  if (typeof switchMainTab === 'function') switchMainTab(targetTab);
}

function toggleSidebarCollapse() {
  const sidebar = document.getElementById('appSidebar');
  const icon = document.getElementById('sidebarCollapseIcon');
  if (!sidebar) return;
  const collapsed = sidebar.classList.toggle('collapsed');
  if (icon) {
    icon.setAttribute('data-lucide', collapsed ? 'panel-left-open' : 'panel-left-close');
    if (window.lucide && icon.parentElement) {
      window.lucide.createIcons({ root: icon.parentElement });
    }
  }
  try {
    localStorage.setItem('ohmyskills_sidebar_collapsed', collapsed ? '1' : '0');
  } catch (e) {}
}

(function restoreSidebarState() {
  try {
    if (localStorage.getItem('ohmyskills_sidebar_collapsed') === '1') {
      const sidebar = document.getElementById('appSidebar');
      const icon = document.getElementById('sidebarCollapseIcon');
      if (sidebar) sidebar.classList.add('collapsed');
      if (icon) icon.setAttribute('data-lucide', 'panel-left-open');
    }
  } catch (e) {}
})();

function toggleAppTheme() {
  const isLight = document.documentElement.classList.contains('light');
  const target = isLight ? 'dark' : 'light';
  try {
    localStorage.setItem('ohmyskills_theme', target);
  } catch (e) {}
  applyTheme(target);
}

function clearSessionSearch() {
  const input = document.getElementById("sessionPromptSearchInput");
  const btn = document.getElementById("sessionSearchClearBtn");
  if (input) {
    input.value = "";
    if (typeof handleSessionPromptSearch === "function") {
      handleSessionPromptSearch("");
    }
  }
  if (btn) btn.classList.add("hidden");
}

function toggleAppLanguage() {
  if (typeof I18n === 'undefined') return;
  const next = I18n.getLang() === 'zh' ? 'en' : 'zh';
  I18n.setLanguage(next);
}

window.addEventListener('ohmyskills:langchange', () => {
  applyTheme(getStoredTheme());
  if (typeof rerenderAppForLanguage === 'function') {
    rerenderAppForLanguage();
  }
});

const defaultAppLang = (typeof navigator !== 'undefined' && navigator.language && navigator.language.toLowerCase().startsWith('zh')) ? 'zh' : 'en';
if (typeof I18n !== 'undefined' && I18n.init) {
  I18n.init(defaultAppLang);
}
applyTheme(getStoredTheme());
requestAnimationFrame(() => {
  const activeNav = document.querySelector('.sidebar-item.active');
  if (activeNav) syncSidebarDroplet(activeNav);
});
