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

function formatUpdateBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return '0 B';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatUpdateEta(etaSec, isEn = false) {
  const s = Number(etaSec);
  if (!Number.isFinite(s) || s <= 0) return '';
  const rounded = Math.ceil(s);
  if (rounded < 60) return isEn ? `ETA ${rounded}s` : `剩余 ${rounded}s`;
  const m = Math.floor(rounded / 60);
  const rem = rounded % 60;
  return isEn ? `ETA ${m}m ${rem}s` : `剩余 ${m}m ${rem}s`;
}

function resolveProgressDisplay(ev, isEn = false) {
  const stage = (ev && ev.stage) || '';
  const hasPercent = ev && typeof ev.percent === 'number' && Number.isFinite(ev.percent);
  const pct = hasPercent ? Math.max(0, Math.min(100, ev.percent)) : null;
  const downloaded = ev && typeof ev.downloaded_bytes === 'number' && Number.isFinite(ev.downloaded_bytes) ? ev.downloaded_bytes : null;
  const total = ev && typeof ev.total_bytes === 'number' && Number.isFinite(ev.total_bytes) && ev.total_bytes > 0 ? ev.total_bytes : null;
  const speed = ev && typeof ev.speed_bps === 'number' && Number.isFinite(ev.speed_bps) && ev.speed_bps > 0 ? ev.speed_bps : null;
  const eta = ev && typeof ev.eta_sec === 'number' && Number.isFinite(ev.eta_sec) ? ev.eta_sec : null;

  const parts = [];
  if (downloaded !== null && total !== null) {
    parts.push(`${formatUpdateBytes(downloaded)} / ${formatUpdateBytes(total)}`);
  } else if (downloaded !== null) {
    parts.push(formatUpdateBytes(downloaded));
  }
  if (speed !== null && stage === 'downloading') {
    parts.push(`${formatUpdateBytes(speed)}/s`);
  }
  const etaLabel = stage === 'downloading' ? formatUpdateEta(eta, isEn) : '';
  if (etaLabel) parts.push(etaLabel);

  return {
    percent: pct,
    indeterminate: pct === null && (stage === 'downloading' || stage === 'verifying_sha256' || stage === 'verifying_signature' || stage === 'installing'),
    percentText: pct !== null ? `${pct.toFixed(1)}%` : '',
    metaText: parts.join(' · ')
  };
}

if (typeof window !== 'undefined' && window.addEventListener) {
  const _updIsEn = () => (typeof I18n !== 'undefined' && typeof I18n.getLang === 'function' && I18n.getLang() === 'en');
  const _updBi = (zh, en) => (_updIsEn() ? en : zh);
  const escHtml = (typeof AnalyticsEngine !== 'undefined' && typeof AnalyticsEngine.escapeHtml === 'function')
    ? AnalyticsEngine.escapeHtml
    : (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

  const UPDATE_INTERACTION_COOLDOWN_SEC = 60;
  let _updateCheckInFlight = false;
  let _lastUpdateAttemptAt = 0;
  let _windowLostFocus = false;
  let updateRuntimeState = {
    currentVersion: (typeof window !== 'undefined' && window.OMS_RELEASE_FALLBACK && window.OMS_RELEASE_FALLBACK.version) || '0.5.8',
    repo: 'aquarkgn/ohmyskills',
    skippedVersion: null,
    lastCheckedAt: null,
    autoCheckEnabled: true,
    latestRelease: null,
    targetRelease: null,
    preparedUpdate: null,
    phase: 'available',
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

  function canAutoPromptRelease(release) {
    if (!release || !release.version || !updateRuntimeState.currentVersion) return false;
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.compareSemver !== 'function') return false;
    if (EngineBridge.compareSemver(release.version, updateRuntimeState.currentVersion) <= 0) return false;
    if (
      updateRuntimeState.skippedVersion &&
      EngineBridge.compareSemver(release.version, updateRuntimeState.skippedVersion) === 0
    ) {
      return false;
    }
    return true;
  }

  async function runUpdateCheck(manual = false, bypassCooldown = false, opts = {}) {
    const forceForeground = Boolean(opts && opts.forceForeground);
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.getUpdateState !== 'function') return null;
    if (!manual && _updateCheckInFlight) return null;
    _updateCheckInFlight = true;
    try {
      const state = await EngineBridge.getUpdateState();
      const bundledVer = (typeof window !== 'undefined' && window.OMS_RELEASE_FALLBACK && window.OMS_RELEASE_FALLBACK.version) || '0.5.8';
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
        const isOfflineFallback = release && release.source === 'bundled_changelog';
        if (!isOfflineFallback) {
          await EngineBridge.saveUpdateCheckState(nowSec, null);
          updateRuntimeState.lastCheckedAt = nowSec;
        }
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
            if (forceForeground) {
              triggerAutoUpdatePrompt(release, { forceForeground: true });
            } else {
              triggerAutoUpdatePrompt(release);
            }
          }
        } else if (manual) {
          if (statusEl) {
            statusEl.textContent = isOfflineFallback
              ? _updBi(
                  `暂无法连接远端更新源，当前基于内置版本说明 (v${updateRuntimeState.currentVersion})`,
                  `Unable to reach remote update source; showing bundled notes (v${updateRuntimeState.currentVersion})`
                )
              : _updBi(
                  `当前已是最新正式版 (v${updateRuntimeState.currentVersion} · 远端 ${release.tag_name})`,
                  `Already on the latest release (v${updateRuntimeState.currentVersion} · remote ${release.tag_name})`
                );
            statusEl.classList.remove('hidden');
          }
          if (typeof Toast !== 'undefined' && Toast.show) {
            Toast.show(
              isOfflineFallback
                ? _updBi('暂无法连接远端更新源，请稍后重试', 'Unable to reach remote update source')
                : _updBi(`当前已是最新版本 (v${updateRuntimeState.currentVersion})`, `Already up to date (v${updateRuntimeState.currentVersion})`),
              isOfflineFallback ? 'warn' : 'success'
            );
          }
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

  function triggerInteractionUpdateCheck(opts = {}) {
    if (_updateCheckInFlight || _isInstallingUpdate) return;
    if (!updateRuntimeState.autoCheckEnabled) return;
    const modal = document.getElementById('updatePromptModal');
    if (modal && !modal.classList.contains('hidden')) return;
    const nowSec = Math.floor(Date.now() / 1000);
    const lastTs = Math.max(updateRuntimeState.lastCheckedAt || 0, _lastUpdateAttemptAt || 0);
    if (lastTs && nowSec - lastTs < UPDATE_INTERACTION_COOLDOWN_SEC) {
      return;
    }
    runUpdateCheck(false, false, opts).catch(() => {});
  }

  function handleWindowBlur() {
    _windowLostFocus = true;
  }

  function handleWindowFocus() {
    if (_isInstallingUpdate) return;
    if (!updateRuntimeState.autoCheckEnabled) return;
    const modal = document.getElementById('updatePromptModal');
    if (modal && !modal.classList.contains('hidden')) return;

    const wasBlurred = _windowLostFocus;
    _windowLostFocus = false;
    if (wasBlurred) {
      updateRuntimeState.promptedVersion = null;
    }

    const cachedRelease = updateRuntimeState.latestRelease;
    if (canAutoPromptRelease(cachedRelease) && (wasBlurred || !updateRuntimeState.promptedVersion)) {
      triggerAutoUpdatePrompt(cachedRelease, { forceForeground: true });
      triggerInteractionUpdateCheck({ forceForeground: true });
      return;
    }

    triggerInteractionUpdateCheck({ forceForeground: true });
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
          handleWindowFocus();
        } else if (document.visibilityState === 'hidden') {
          handleWindowBlur();
        }
      });
      window.addEventListener('blur', handleWindowBlur);
      window.addEventListener('focus', handleWindowFocus);
    }
    try {
      await runUpdateCheck(false, true, { forceForeground: true });
    } catch (e) {
      // Silent background failure
    }
  }

  function handleSidebarUpdateClick() {
    openAboutUpdatesModal();
  }

  let _isInstallingUpdate = false;
  let _isCancellingDownload = false;
  let _cachedPlatformInfo = null;
  let _modalTargetVersion = null;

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

  function setUpdateModalProgress(visible, ev) {
    const box = document.getElementById('updatePromptProgressBox');
    const textEl = document.getElementById('updatePromptProgressText');
    const pctEl = document.getElementById('updatePromptProgressPercent');
    const metaEl = document.getElementById('updatePromptProgressMeta');
    const barEl = document.getElementById('updatePromptProgressBar');
    if (!box) return;
    if (!visible) {
      box.classList.add('hidden');
      if (pctEl) pctEl.textContent = '';
      if (metaEl) metaEl.textContent = '';
      if (barEl) {
        barEl.classList.remove('oms-progress-indeterminate');
        barEl.style.width = '0%';
      }
      return;
    }
    const payload = typeof ev === 'string' ? { stage: ev } : (ev || {});
    const stage = payload.stage || '';
    box.classList.remove('hidden');
    if (textEl && payload.message) textEl.textContent = payload.message;

    const display = resolveProgressDisplay(payload, _updIsEn());
    if (pctEl) pctEl.textContent = display.percentText;
    if (metaEl) metaEl.textContent = display.metaText;
    if (barEl) {
      barEl.classList.toggle('oms-progress-indeterminate', display.indeterminate);
      if (display.indeterminate) {
        barEl.style.width = '40%';
      } else if (display.percent !== null) {
        barEl.style.width = `${display.percent.toFixed(1)}%`;
      } else if (stage === 'error') {
        barEl.style.width = '100%';
      } else {
        barEl.style.width = '0%';
      }
      if (stage === 'error') {
        barEl.style.background = 'linear-gradient(90deg, #ef4444, #f97316)';
      } else if (stage === 'cancelled') {
        barEl.style.background = 'linear-gradient(90deg, #64748b, #94a3b8)';
      } else {
        barEl.style.background = 'linear-gradient(90deg, #2563eb, #10b981)';
      }
    }
  }

  function setUpdateVerifiedBox(record) {
    const box = document.getElementById('updatePromptVerifiedBox');
    const titleEl = document.getElementById('updatePromptVerifiedTitle');
    const detailEl = document.getElementById('updatePromptVerifiedDetail');
    const shaEl = document.getElementById('updatePromptVerifiedSha');
    const sigEl = document.getElementById('updatePromptVerifiedSig');
    const pathEl = document.getElementById('updatePromptVerifiedPath');
    if (!box) return;
    if (!record) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    if (titleEl) {
      titleEl.textContent = _updBi('安装包已下载并校验就绪', 'Update verified and ready to install');
    }
    if (detailEl) {
      detailEl.textContent = `${record.asset_name} · ${formatUpdateBytes(record.byte_size)}`;
    }
    if (shaEl) {
      shaEl.textContent = record.sha256_verified
        ? _updBi('SHA-256 已匹配', 'SHA-256 verified')
        : _updBi('SHA-256 已记录', 'SHA-256 recorded');
    }
    if (sigEl) {
      sigEl.textContent = record.signature_verified
        ? _updBi('Ed25519 签名已验证', 'Ed25519 verified')
        : _updBi('可选签名包', 'Signature optional');
    }
    if (pathEl) {
      const dest = record.target_path || record.file_path || '';
      pathEl.textContent = dest
        ? _updBi(`目标位置：${dest}`, `Target: ${dest}`)
        : '';
    }
  }

  function applyUpdateModalPhase(phase, opts = {}) {
    updateRuntimeState.phase = phase;
    const busy =
      phase === 'downloading' ||
      phase === 'verifying_sha256' ||
      phase === 'verifying_signature' ||
      phase === 'installing' ||
      phase === 'restarting';
    _isInstallingUpdate = busy;

    const dlBtn = document.getElementById('updatePromptDownloadBtn');
    const dlText = document.getElementById('updatePromptDownloadBtnText');
    const installBtn = document.getElementById('updatePromptInstallBtn');
    const abortBtn = document.getElementById('updatePromptAbortBtn');
    const revealBtn = document.getElementById('updatePromptRevealBtn');
    const skipBtn = document.getElementById('updatePromptSkipBtn');
    const cancelBtn = document.getElementById('updatePromptCancelBtn');
    const curLabel = document.getElementById('updatePromptCurrentVerLabel');
    const manualLink = document.getElementById('updatePromptManualLink');

    const show = (el, visible, displayCls = 'inline-flex') => {
      if (!el) return;
      el.classList.toggle('hidden', !visible);
      if (displayCls) el.classList.toggle(displayCls, visible);
    };

    if (curLabel && updateRuntimeState.currentVersion) {
      curLabel.innerHTML = _updBi(
        `当前版本 <span id="updatePromptCurrentVer" class="font-mono font-semibold">v${escHtml(updateRuntimeState.currentVersion)}</span>，新版本已可用。`,
        `Current version <span id="updatePromptCurrentVer" class="font-mono font-semibold">v${escHtml(updateRuntimeState.currentVersion)}</span>. A new version is ready.`
      );
    }
    if (manualLink) {
      manualLink.textContent = _updBi('手动下载', 'Manual Download');
    }

    if (phase === 'ready_to_install') {
      show(dlBtn, false);
      show(installBtn, true);
      show(abortBtn, false);
      show(revealBtn, Boolean(EngineBridge.isNative && EngineBridge.isNative()));
      show(skipBtn, false, '');
      show(cancelBtn, true, '');
      if (installBtn) installBtn.disabled = false;
      if (cancelBtn) {
        cancelBtn.disabled = false;
        cancelBtn.textContent = _updBi('稍后安装', 'Install Later');
      }
      setUpdateVerifiedBox(opts.prepared || updateRuntimeState.preparedUpdate);
    } else if (phase === 'downloading') {
      show(dlBtn, true);
      show(installBtn, false);
      show(abortBtn, true);
      show(revealBtn, false);
      show(skipBtn, false, '');
      show(cancelBtn, false, '');
      if (dlBtn) dlBtn.disabled = true;
      if (abortBtn) abortBtn.disabled = _isCancellingDownload;
      if (dlText) dlText.textContent = _updBi('正在下载...', 'Downloading...');
      setUpdateVerifiedBox(null);
    } else if (phase === 'verifying_sha256' || phase === 'verifying_signature' || phase === 'installing' || phase === 'restarting') {
      show(dlBtn, phase !== 'installing' && phase !== 'restarting');
      show(installBtn, phase === 'installing' || phase === 'restarting');
      show(abortBtn, false);
      show(revealBtn, false);
      show(skipBtn, false, '');
      show(cancelBtn, false, '');
      if (dlBtn) dlBtn.disabled = true;
      if (installBtn) installBtn.disabled = true;
      if (dlText) {
        dlText.textContent = phase === 'verifying_sha256'
          ? _updBi('校验 SHA-256...', 'Verifying SHA-256...')
          : _updBi('验证签名中...', 'Verifying signature...');
      }
      setUpdateVerifiedBox(phase === 'installing' || phase === 'restarting' ? (opts.prepared || updateRuntimeState.preparedUpdate) : null);
    } else {
      // available | cancelled | error
      show(dlBtn, true);
      show(installBtn, false);
      show(abortBtn, false);
      show(revealBtn, Boolean(opts.showReveal && EngineBridge.isNative && EngineBridge.isNative()));
      show(skipBtn, true, '');
      show(cancelBtn, true, '');
      if (dlBtn) dlBtn.disabled = false;
      if (dlText) {
        dlText.textContent = phase === 'error'
          ? _updBi('重试下载', 'Retry Download')
          : _updBi('下载更新', 'Download Update');
      }
      if (skipBtn) skipBtn.disabled = false;
      if (cancelBtn) {
        cancelBtn.disabled = false;
        cancelBtn.textContent = _updBi('取消', 'Cancel');
      }
      setUpdateVerifiedBox(null);
    }
  }

  function setUpdateModalBusy(busy) {
    applyUpdateModalPhase(busy ? 'downloading' : 'available');
  }

  function isHigherPriorityModalOpen() {
    const spotlight = document.getElementById('spotlightSearchModal');
    if (spotlight && !spotlight.classList.contains('hidden')) return true;
    const lightbox = document.getElementById('imageLightboxModal');
    if (lightbox && !lightbox.classList.contains('hidden')) return true;
    return false;
  }

  function triggerAutoUpdatePrompt(release, opts = {}) {
    const forceForeground = Boolean(opts && opts.forceForeground);
    if (!release || !release.version || _isInstallingUpdate) return;
    const modal = document.getElementById('updatePromptModal');
    if (modal && !modal.classList.contains('hidden')) {
      updateRuntimeState.promptedVersion = release.version;
      return;
    }
    if (!forceForeground && isHigherPriorityModalOpen()) {
      updateRuntimeState.pendingAutoPromptRelease = release;
      return;
    }
    updateRuntimeState.pendingAutoPromptRelease = null;
    updateRuntimeState.promptedVersion = release.version;
    if (typeof window.hideStartupLoader === 'function') {
      window.hideStartupLoader();
    }
    openUpdatePromptModal(release);
    if (forceForeground && typeof EngineBridge !== 'undefined' && typeof EngineBridge.focusUpdateWindow === 'function') {
      Promise.resolve(EngineBridge.focusUpdateWindow()).catch(() => {});
    }
  }

  function flushPendingUpdatePrompt() {
    const pending = updateRuntimeState.pendingAutoPromptRelease;
    if (!pending || isHigherPriorityModalOpen()) return;
    triggerAutoUpdatePrompt(pending);
  }

  async function openUpdatePromptModal(release) {
    const target = release || updateRuntimeState.targetRelease || updateRuntimeState.latestRelease;
    if (!target) return;
    const modal = document.getElementById('updatePromptModal');
    if (!modal) return;
    updateRuntimeState.targetRelease = target;
    _modalTargetVersion = target.version;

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
      notesEl.innerHTML = renderReleaseMarkdown(target.body || _updBi('本次更新包含性能优化与体验改进。', 'Performance improvements and bug fixes.'));
    }

    const matchingPrepared =
      updateRuntimeState.preparedUpdate &&
      EngineBridge.compareSemver(updateRuntimeState.preparedUpdate.version, target.version) === 0
        ? updateRuntimeState.preparedUpdate
        : null;

    if (!_isInstallingUpdate) {
      if (matchingPrepared) {
        applyUpdateModalPhase('ready_to_install', { prepared: matchingPrepared });
        setUpdateModalProgress(true, {
          stage: 'ready_to_install',
          message: _updBi('已完成下载与安全校验，点击「立即安装并重启」继续。', 'Downloaded and verified. Click Install & Restart to apply.'),
          downloaded_bytes: matchingPrepared.byte_size,
          total_bytes: matchingPrepared.byte_size,
          percent: 100
        });
      } else {
        applyUpdateModalPhase('available');
        setUpdateModalProgress(false);
      }
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    refreshIcons(modal);

    const openVer = target.version;
    if (typeof EngineBridge !== 'undefined' && typeof EngineBridge.getPlatformInfo === 'function') {
      Promise.resolve(EngineBridge.getPlatformInfo()).then((info) => {
        if (!info || _modalTargetVersion !== openVer) return;
        _cachedPlatformInfo = info;
        syncCliUpgradeCommandUI(info);
        if (archBadge) archBadge.textContent = formatPlatformArchLabel(info);
        if (manualLink) manualLink.href = pickDownloadUrlForCurrentPlatform(target, info);
      }).catch(() => {});
    }
    if (!matchingPrepared && !_isInstallingUpdate && typeof EngineBridge !== 'undefined' && EngineBridge.isNative && EngineBridge.isNative() && typeof EngineBridge.getPreparedUpdate === 'function') {
      Promise.resolve(EngineBridge.getPreparedUpdate()).then((rec) => {
        if (!rec || _isInstallingUpdate || _modalTargetVersion !== openVer) return;
        if (EngineBridge.compareSemver(rec.version, openVer) !== 0) return;
        updateRuntimeState.preparedUpdate = rec;
        applyUpdateModalPhase('ready_to_install', { prepared: rec });
        setUpdateModalProgress(true, {
          stage: 'ready_to_install',
          message: _updBi('已完成下载与安全校验，点击「立即安装并重启」继续。', 'Downloaded and verified. Click Install & Restart to apply.'),
          downloaded_bytes: rec.byte_size,
          total_bytes: rec.byte_size,
          percent: 100
        });
      }).catch(() => {});
    }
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
    const target = updateRuntimeState.targetRelease || updateRuntimeState.latestRelease;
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
      if (typeof Toast !== 'undefined' && Toast.show) {
        Toast.show(_updBi('未匹配到自动更新包，已改为打开对应架构下载链接', 'No matching auto-update package; opening manual download link'), 'warn', 3500);
      }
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

    _isCancellingDownload = false;
    updateRuntimeState.preparedUpdate = null;
    applyUpdateModalPhase('downloading');
    setUpdateModalProgress(true, {
      stage: 'downloading',
      message: _updBi(`正在连接并下载 ${asset.name}...`, `Downloading ${asset.name}...`),
      downloaded_bytes: 0,
      total_bytes: asset.size > 0 ? asset.size : null,
      percent: asset.size > 0 ? 0 : null
    });

    let unlisten = () => {};
    try {
      unlisten = await EngineBridge.onUpdateInstallProgress((ev) => {
        if (ev && ev.stage) {
          if (ev.stage === 'verifying_sha256' || ev.stage === 'verifying_signature') {
            applyUpdateModalPhase(ev.stage);
          }
          setUpdateModalProgress(true, ev);
        }
      });
      const record = await EngineBridge.downloadAndVerifyUpdate({
        version: target.version,
        downloadUrl: asset.download_url,
        assetName: asset.name,
        expectedSize: asset.size > 0 ? asset.size : null,
        sha256Url,
        signatureUrl
      });
      updateRuntimeState.preparedUpdate = record;
      applyUpdateModalPhase('ready_to_install', { prepared: record });
      setUpdateModalProgress(true, {
        stage: 'ready_to_install',
        message: _updBi('下载与安全校验已完成，请点击「立即安装并重启」确认升级。', 'Download and verification complete. Click Install & Restart to continue.'),
        downloaded_bytes: record.byte_size,
        total_bytes: record.byte_size,
        percent: 100
      });
      if (typeof Toast !== 'undefined' && Toast.show) {
        Toast.show(_updBi(`v${target.version} 已验证就绪，等待确认安装`, `v${target.version} verified and ready to install`), 'success', 4000);
      }
    } catch (err) {
      const msg = (err && err.message) ? err.message : String(err || '下载更新失败');
      if (msg === 'DOWNLOAD_CANCELLED') {
        applyUpdateModalPhase('cancelled');
        setUpdateModalProgress(true, {
          stage: 'cancelled',
          message: _updBi('已取消下载，未修改当前应用。', 'Download cancelled. Current app was not modified.'),
          percent: 0
        });
        if (typeof Toast !== 'undefined' && Toast.show) {
          Toast.show(_updBi('已取消更新下载', 'Update download cancelled'), 'info', 2500);
        }
      } else {
        applyUpdateModalPhase('error');
        setUpdateModalProgress(true, {
          stage: 'error',
          message: _updBi(`下载或校验失败：${msg}`, `Download or verification failed: ${msg}`)
        });
        if (typeof Toast !== 'undefined' && Toast.show) {
          Toast.show(_updBi(`更新下载失败：${msg}`, `Update download failed: ${msg}`), 'error', 4500);
        }
      }
    } finally {
      _isCancellingDownload = false;
      try { unlisten(); } catch (_) {}
    }
  }

  async function cancelInAppUpdate() {
    if (updateRuntimeState.phase !== 'downloading' || _isCancellingDownload) return;
    _isCancellingDownload = true;
    const abortBtn = document.getElementById('updatePromptAbortBtn');
    if (abortBtn) abortBtn.disabled = true;
    setUpdateModalProgress(true, {
      stage: 'downloading',
      message: _updBi('正在取消下载并清理临时文件...', 'Cancelling download and cleaning temp files...')
    });
    try {
      await EngineBridge.cancelUpdateDownload();
    } catch (err) {
      _isCancellingDownload = false;
      if (abortBtn) abortBtn.disabled = false;
      if (typeof Toast !== 'undefined' && Toast.show) {
        Toast.show(_updBi('取消下载失败', 'Failed to cancel download'), 'error');
      }
    }
  }

  async function confirmInstallPreparedUpdate() {
    const record = updateRuntimeState.preparedUpdate;
    if (!record || _isInstallingUpdate) return;

    applyUpdateModalPhase('installing', { prepared: record });
    setUpdateModalProgress(true, {
      stage: 'installing',
      message: _updBi('正在复核安装包并准备安装...', 'Re-verifying package and preparing install...'),
      percent: null
    });

    let unlisten = () => {};
    try {
      unlisten = await EngineBridge.onUpdateInstallProgress((ev) => {
        if (ev && ev.stage) {
          if (ev.stage === 'restarting') {
            applyUpdateModalPhase('restarting', { prepared: record });
          }
          setUpdateModalProgress(true, ev);
        }
      });
      const res = await EngineBridge.applyPreparedUpdate(record.version, record.asset_name);
      if (res && res.action === 'restarting') {
        applyUpdateModalPhase('restarting', { prepared: record });
        setUpdateModalProgress(true, {
          stage: 'restarting',
          message: res.message || _updBi('更新完成，即将自动重启...', 'Update complete. Restarting...'),
          percent: 100
        });
        if (typeof Toast !== 'undefined' && Toast.show) {
          Toast.show(res.message || _updBi('更新完成，正在重启...', 'Update complete. Restarting...'), 'success', 4000);
        }
      } else {
        updateRuntimeState.preparedUpdate = null;
        applyUpdateModalPhase('available', { showReveal: false });
        setUpdateModalProgress(true, {
          stage: 'restarting',
          message: (res && res.message) || _updBi('安装包已准备就绪', 'Installer launched'),
          percent: 100
        });
        if (typeof Toast !== 'undefined' && Toast.show) {
          Toast.show((res && res.message) || _updBi('更新已准备就绪', 'Update ready'), 'success', 4000);
        }
      }
    } catch (err) {
      const msg = (err && err.message) ? err.message : String(err || '安装失败');
      applyUpdateModalPhase('error', { showReveal: true });
      setUpdateModalProgress(true, {
        stage: 'error',
        message: _updBi(`安装失败：${msg}`, `Install failed: ${msg}`)
      });
      if (typeof Toast !== 'undefined' && Toast.show) {
        Toast.show(_updBi(`安装失败：${msg}`, `Install failed: ${msg}`), 'error', 5000);
      }
    } finally {
      try { unlisten(); } catch (_) {}
    }
  }

  async function openPreparedUpdateFolder() {
    if (typeof EngineBridge === 'undefined' || typeof EngineBridge.openPreparedUpdateFolder !== 'function') return;
    try {
      await EngineBridge.openPreparedUpdateFolder();
    } catch (err) {
      if (typeof Toast !== 'undefined' && Toast.show) {
        Toast.show(_updBi('无法定位更新文件目录', 'Could not reveal update package'), 'error');
      }
    }
  }

  async function skipDetectedVersion() {
    const target = updateRuntimeState.targetRelease || updateRuntimeState.latestRelease;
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

  function switchAboutSubTab(subTab, skipNav = false) {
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
    if (!skipNav && typeof window !== 'undefined' && window.AppNav && typeof window.AppNav.record === 'function') {
      window.AppNav.record({ tab: 'about', subTab: isHistory ? 'history' : 'info', sessionId: '' });
    }
  }

  function openAboutUpdatesModal() {
    AnalyticsEngine.switchTab('about', true, { subTab: 'info' });
    switchAboutSubTab('info', true);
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
    if (typeof setSidebarActive === 'function') {
      setSidebarActive('side-btn-scans');
    }
    if (typeof AnalyticsEngine !== 'undefined' && AnalyticsEngine.switchTab) {
      AnalyticsEngine.switchTab('scans', true, { subTab: 'rules' });
    } else if (typeof selectSidebarNav === 'function') {
      selectSidebarNav('scans');
    }
    if (typeof window.switchScanSubTab === 'function') {
      window.switchScanSubTab('rules', true);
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
  window.cancelInAppUpdate = cancelInAppUpdate;
  window.confirmInstallPreparedUpdate = confirmInstallPreparedUpdate;
  window.openPreparedUpdateFolder = openPreparedUpdateFolder;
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    resolveCliUpgradeCommand,
    shouldAutoPromptUpdate,
    formatUpdateBytes,
    formatUpdateEta,
    resolveProgressDisplay
  };
}
