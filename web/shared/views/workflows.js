// Desktop Workflows View: TeamPack two-step install, redacted Context Handoff, and read-only Routines snapshot.
// Zero inline scripts / zero inline event attributes (strict CSP safe).
(function (global) {
  function t(zh, en) {
    try {
      if (global.I18n && typeof global.I18n.getLang === 'function') {
        return global.I18n.getLang() === 'en' ? en : zh;
      }
    } catch (e) {}
    return zh;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const state = {
    packReport: null,
    packError: '',
    packStatus: '',
    handoff: null,
    handoffError: '',
    handoffStatus: '',
    routines: null,
    routinesError: ''
  };

  function el(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function renderRoutinesCard() {
    const host = el('workflowRoutinesResult');
    if (!host) return;
    if (state.routinesError) {
      host.innerHTML = '<div class="text-xs text-rose-500">' + escapeHtml(state.routinesError) + '</div>';
      return;
    }
    const r = state.routines;
    if (!r) {
      host.innerHTML = '<div class="text-xs opacity-70">' +
        escapeHtml(t('点击“刷新只读巡检”读取规则漂移、死链、注入告警与私有源冲突快照（绝不自动修改项目文件）。', 'Click "Refresh Snapshot" to run a strictly read-only check for drift, dead refs, prompt injection risks, and source conflicts.')) +
        '</div>';
      return;
    }
    const checksHtml = (r.checks || []).length
      ? (r.checks || []).map((c) => {
          const badge = c.severity === 'error'
            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30'
            : c.severity === 'warning'
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
              : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
          return '<div class="p-2.5 rounded-lg border border-black/10 dark:border-white/10 flex flex-col gap-1">' +
            '<div class="flex items-center justify-between gap-2">' +
            '<span class="text-xs font-semibold">' + escapeHtml(c.summary) + '</span>' +
            '<span class="px-1.5 py-0.5 text-[10px] font-mono rounded border ' + badge + '">' + escapeHtml(c.severity) + '</span>' +
            '</div>' +
            '<div class="text-[11px] opacity-75">' + escapeHtml(c.detail) + '</div>' +
            '<div class="text-[10px] font-mono opacity-65">' + escapeHtml(t('建议命令: ', 'Hint: ')) + escapeHtml(c.dry_run_hint) + '</div>' +
            '</div>';
        }).join('')
      : '<div class="text-xs text-emerald-600 dark:text-emerald-300">' +
        escapeHtml(t('未发现阻塞或漂移问题。', 'No drift, dead refs, or injection risks found.')) +
        '</div>';

    host.innerHTML =
      '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mb-2">' +
        '<div class="p-2 rounded-lg bg-black/5 dark:bg-white/5"><div class="opacity-60">' + escapeHtml(t('健康评级', 'Health')) + '</div><div class="font-bold font-mono">' + escapeHtml(r.health_score) + '</div></div>' +
        '<div class="p-2 rounded-lg bg-black/5 dark:bg-white/5"><div class="opacity-60">' + escapeHtml(t('死链/注入', 'Dead/Inj')) + '</div><div class="font-bold font-mono">' + escapeHtml(r.dead_ref_count) + ' / ' + escapeHtml(r.injection_risk_count) + '</div></div>' +
        '<div class="p-2 rounded-lg bg-black/5 dark:bg-white/5"><div class="opacity-60">' + escapeHtml(t('源漂移/冲突', 'Drift/Conf')) + '</div><div class="font-bold font-mono">' + escapeHtml(r.lock_drift_count) + ' / ' + escapeHtml(r.source_conflicts_count) + '</div></div>' +
        '<div class="p-2 rounded-lg bg-black/5 dark:bg-white/5"><div class="opacity-60">' + escapeHtml(t('可省 Tokens', 'Est. Savings')) + '</div><div class="font-bold font-mono">' + escapeHtml(r.estimated_savings) + '</div></div>' +
      '</div>' +
      '<div class="space-y-2">' + checksHtml + '</div>';
  }

  function renderPackCard() {
    const host = el('workflowPackResult');
    const confirmBtn = el('workflowPackInstallBtn');
    if (confirmBtn) {
      const canInstall = Boolean(state.packReport && !state.packReport.blocked);
      confirmBtn.disabled = !canInstall;
    }
    if (!host) return;
    if (state.packError) {
      host.innerHTML = '<div class="text-xs text-rose-500">' + escapeHtml(state.packError) + '</div>';
      return;
    }
    if (!state.packReport) {
      host.innerHTML = '<div class="text-xs opacity-70">' +
        escapeHtml(t('输入本地 *.ompack.json 路径后先执行“安全预览”；存在 error 级风险时将默认阻断安装。', 'Enter a local *.ompack.json path and run "Inspect (Dry-Run)" first. Packs with error findings are blocked fail-closed.')) +
        '</div>';
      return;
    }
    const r = state.packReport;
    const statusLine = state.packStatus
      ? '<div class="text-xs font-medium text-emerald-600 dark:text-emerald-300 mt-1">' + escapeHtml(state.packStatus) + '</div>'
      : '';
    const findings = (r.security_findings || []).map((f) =>
      '<li class="text-[11px] font-mono">' + escapeHtml('[' + f.level + '] ' + f.code + ' - ' + f.path + ':' + f.line) + '</li>'
    ).join('');
    host.innerHTML =
      '<div class="space-y-1.5 text-xs">' +
        '<div class="font-semibold">' + escapeHtml(r.name) + ' <span class="opacity-65 font-mono">(' + escapeHtml(r.pack_id) + ')</span></div>' +
        '<div class="opacity-80">' + escapeHtml(r.role) + '</div>' +
        '<div class="font-mono text-[11px] opacity-75">sha256: ' + escapeHtml(r.pack_sha256) + '</div>' +
        '<div class="text-[11px]">' + escapeHtml(t('包含技能: ', 'Skills: ')) + escapeHtml((r.skill_names || []).join(', ')) + ' | ' + escapeHtml(t('拦截状态: ', 'Blocked: ')) + escapeHtml(String(Boolean(r.blocked))) + '</div>' +
        (findings ? '<ul class="list-disc pl-4 text-amber-700 dark:text-amber-300">' + findings + '</ul>' : '<div class="text-[11px] text-emerald-600 dark:text-emerald-300">' + escapeHtml(t('安全扫描通过（0 风险）。', 'Security scan passed (0 findings).')) + '</div>') +
        statusLine +
      '</div>';
  }

  function renderHandoffCard() {
    const host = el('workflowHandoffResult');
    if (!host) return;
    if (state.handoffError) {
      host.innerHTML = '<div class="text-xs text-rose-500">' + escapeHtml(state.handoffError) + '</div>';
      return;
    }
    if (!state.handoff) {
      host.innerHTML = '<div class="text-xs opacity-70">' +
        escapeHtml(t('输入历史会话 ID 生成脱敏交接卡（自动剥离密钥/Token 并受 Token 预算约束）。', 'Enter a session ID to generate a redacted, token-budgeted Context Handoff Card.')) +
        '</div>';
      return;
    }
    const card = state.handoff.card || {};
    const statusLine = state.handoffStatus
      ? '<div class="text-xs text-emerald-600 dark:text-emerald-300">' + escapeHtml(state.handoffStatus) + '</div>'
      : '';
    host.innerHTML =
      '<div class="space-y-2">' +
        '<div class="text-[11px] font-mono opacity-75">' +
          escapeHtml(t('预算消耗: ', 'Est. Tokens: ')) + escapeHtml(card.estimated_tokens) +
          ' | ' + escapeHtml(t('已脱敏: ', 'Redacted: ')) + escapeHtml(card.redacted_count) +
          ' | ' + escapeHtml(t('已截断: ', 'Truncated: ')) + escapeHtml(String(Boolean(card.truncated))) +
        '</div>' +
        '<pre class="p-2.5 rounded-lg bg-black/5 dark:bg-black/30 border border-black/10 dark:border-white/10 text-[11px] font-mono whitespace-pre-wrap max-h-60 overflow-auto">' +
          escapeHtml(state.handoff.markdown || '') +
        '</pre>' +
        statusLine +
      '</div>';
  }

  function renderWorkflowsView() {
    renderRoutinesCard();
    renderPackCard();
    renderHandoffCard();
  }

  async function refreshRoutines(forceRefresh) {
    state.routinesError = '';
    const input = el('workflowRoutinesDirInput');
    const dir = input ? input.value.trim() : '';
    try {
      if (!global.EngineBridge || typeof global.EngineBridge.getRoutinesSummary !== 'function') {
        throw new Error(t('桥接层未就绪。', 'EngineBridge is unavailable.'));
      }
      state.routines = await global.EngineBridge.getRoutinesSummary(dir || null, Boolean(forceRefresh));
    } catch (e) {
      state.routinesError = e && e.message ? e.message : String(e);
    }
    renderRoutinesCard();
  }

  async function inspectPack() {
    state.packError = '';
    state.packStatus = '';
    state.packReport = null;
    const pathInput = el('workflowPackPathInput');
    const pinInput = el('workflowPackPinInput');
    const packPath = pathInput ? pathInput.value.trim() : '';
    const pin = pinInput ? pinInput.value.trim() : '';
    if (!packPath) {
      state.packError = t('请填写 *.ompack.json 文件路径。', 'Please provide a *.ompack.json file path.');
      renderPackCard();
      return;
    }
    try {
      state.packReport = await global.EngineBridge.inspectTeamPack(packPath, pin || null);
    } catch (e) {
      state.packError = e && e.message ? e.message : String(e);
    }
    renderPackCard();
  }

  async function installPackConfirmed() {
    if (!state.packReport || state.packReport.blocked) return;
    state.packError = '';
    state.packStatus = '';
    const pathInput = el('workflowPackPathInput');
    const pinInput = el('workflowPackPinInput');
    const packPath = pathInput ? pathInput.value.trim() : '';
    const pin = pinInput ? pinInput.value.trim() : '';
    try {
      const res = await global.EngineBridge.installTeamPack(packPath, null, pin || null, false, false);
      state.packReport = res;
      state.packStatus = t('已完成安装（仅在安全校验通过且用户确认后写入）。', 'Installed after security check and explicit confirmation.');
    } catch (e) {
      state.packError = e && e.message ? e.message : String(e);
    }
    renderPackCard();
  }

  async function buildHandoff() {
    state.handoffError = '';
    state.handoffStatus = '';
    state.handoff = null;
    const sidInput = el('workflowHandoffSessionInput');
    const edInput = el('workflowHandoffEditorInput');
    const tokInput = el('workflowHandoffTokensInput');
    const sessionId = sidInput ? sidInput.value.trim() : '';
    const editor = edInput ? edInput.value.trim() : '';
    const maxTokens = tokInput && Number(tokInput.value) > 0 ? Number(tokInput.value) : 1200;
    if (!sessionId) {
      state.handoffError = t('请填写历史会话 ID。', 'Please enter a session ID.');
      renderHandoffCard();
      return;
    }
    try {
      state.handoff = await global.EngineBridge.buildSessionHandoff(sessionId, editor || null, maxTokens, 6);
    } catch (e) {
      state.handoffError = e && e.message ? e.message : String(e);
    }
    renderHandoffCard();
  }

  async function copyHandoff() {
    if (!state.handoff || !state.handoff.markdown) return;
    try {
      if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(state.handoff.markdown);
      }
      state.handoffStatus = t('已复制脱敏交接卡 Markdown。', 'Copied redacted handoff Markdown.');
    } catch (e) {
      state.handoffStatus = t('复制失败，请手动选中复制。', 'Copy failed; please select and copy manually.');
    }
    renderHandoffCard();
  }

  async function deliverHandoff(dryRun) {
    if (!state.handoff || !state.handoff.markdown) return;
    const targetInput = el('workflowHandoffTargetSelect');
    const target = targetInput ? targetInput.value : 'codex';
    try {
      const res = await global.EngineBridge.deliverHandoffToApp(target, state.handoff.markdown, Boolean(dryRun));
      state.handoffStatus = res && res.message ? res.message : '';
    } catch (e) {
      state.handoffError = e && e.message ? e.message : String(e);
    }
    renderHandoffCard();
  }

  global.renderWorkflowsView = renderWorkflowsView;
  global.workflowRefreshRoutines = function () { return refreshRoutines(true); };
  global.workflowInspectPack = function () { return inspectPack(); };
  global.workflowInstallPack = function () { return installPackConfirmed(); };
  global.workflowBuildHandoff = function () { return buildHandoff(); };
  global.workflowCopyHandoff = function () { return copyHandoff(); };
  global.workflowPreviewDeliverHandoff = function () { return deliverHandoff(true); };
})(typeof window !== 'undefined' ? window : this);
