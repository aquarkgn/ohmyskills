// Extracted from web/app/app.html for CSP strictness (zero inline scripts).
// Global Startup Loader Controller (< 1s 棱镜聚光开屏)
window.updateStartupLoader = function(text, percent) {
  try {
    var statusEl = document.getElementById('startup-loader-status');
    var barEl = document.getElementById('startup-loader-bar');
    if (statusEl && text) statusEl.textContent = text;
    if (barEl && typeof percent === 'number') barEl.style.width = Math.min(100, Math.max(0, percent)) + '%';
  } catch (e) {}
};

window.hideStartupLoader = function() {
  try {
    var loader = document.getElementById('startup-loader');
    if (!loader || loader.getAttribute('data-hidden')) return;
    loader.setAttribute('data-hidden', 'true');
    window.updateStartupLoader('初始化就绪，进入工作台...', 100);
    setTimeout(function() {
      loader.classList.add('loader-hidden');
      setTimeout(function() {
        if (loader.parentNode) loader.parentNode.removeChild(loader);
      }, 280);
    }, 80);
  } catch (e) {}
};

// < 1s 开屏保底退出 (880ms)
setTimeout(function() {
  if (typeof window.hideStartupLoader === 'function') {
    window.hideStartupLoader();
  }
}, 880);
