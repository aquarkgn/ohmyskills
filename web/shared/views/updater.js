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
    const sigAsset = assets.find((a) => a && a.name === `${asset.name}.sig`);
    const signatureUrl = (sigAsset && sigAsset.download_url) || (
      target.tag_name
        ? `https://github.com/${updateRuntimeState.repo || 'aquarkgn/ohmyskills'}/releases/download/${target.tag_name}/${asset.name}.sig`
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
      const res = await EngineBridge.installReleaseUpdate(
        asset.download_url,
        asset.name,
        sha256Url,
        signatureUrl
      );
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
            <button type="button" data-oms-on-click="loadReleaseHistoryIntoAboutModal(true)" class="px-3 py-1 rounded-lg text-xs font-semibold border transition hover:border-emerald-500/40" style="background: var(--glass-neutral-bg); border-color: var(--border-subtle);">重试加载</button>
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
          <button type="button" data-oms-on-click="loadReleaseHistoryIntoAboutModal(true)" class="px-3 py-1 rounded-lg text-xs font-semibold border transition hover:border-emerald-500/40" style="background: var(--glass-neutral-bg); border-color: var(--border-subtle);">重试加载</button>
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
          <input type="checkbox" ${item.enabled !== false ? 'checked' : ''} data-oms-on-change="toggleCustomScanDir(${idx}, this.checked)" class="rounded border-slate-400 text-emerald-600 focus:ring-emerald-500 flex-shrink-0">
          <span class="text-xs font-mono truncate ${item.enabled === false ? 'opacity-50 line-through' : ''}" title="${escHtml(item.path)}">${escHtml(item.path)}</span>
        </label>
        <button type="button" data-oms-on-click="removeCustomScanDir(${idx})" title="移除此目录" class="p-1 rounded-lg text-rose-500/80 hover:text-rose-500 hover:bg-rose-500/10 transition flex-shrink-0">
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

if (typeof module !== 'undefined' && module.exports) { module.exports = { resolveCliUpgradeCommand, shouldAutoPromptUpdate }; }
