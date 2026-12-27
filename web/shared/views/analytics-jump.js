// Extracted from web/shared/analytics.js: session deep-link/jump metadata & editor badge/name helpers.
(function (global) {
  'use strict';

  function createAnalyticsJumpHelpers(deps) {
    const { getJumpCapabilities, _bi } = deps;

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

  function getSessionJumpMeta(g, caps = getJumpCapabilities()) {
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

    return { _isValidSessionIdForJump, getSessionJumpMeta, canOpenSessionInApp, _getJumpTargetLabel, getEditorBadgeColor, getEditorDisplayName };
  }

  global.AnalyticsJumpView = { createAnalyticsJumpHelpers };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createAnalyticsJumpHelpers };
  }
})(typeof window !== 'undefined' ? window : globalThis);
