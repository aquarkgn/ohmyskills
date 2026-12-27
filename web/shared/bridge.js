/**
 * OhMySkills - Unified Native Engine Bridge
 * Bridges frontend UI with the private Rust native kernel (Tauri IPC / CLI)
 * while maintaining pure-browser fallback capabilities for open-source development.
 */

(function (global) {
  'use strict';

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const NUMERIC_RE = /^\d{1,32}$/;
  const OPENCODE_ID_RE = /^[A-Za-z0-9._-]{1,128}$/;
  const QWENWORK_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

  const SESSION_JUMP_SPECS = {
    doubao: {
      tier: 'A',
      isValidId: (sid) => NUMERIC_RE.test(sid),
      buildDeepLink: (sid, target, sourceApp) => {
        const mode = String(target || '').trim().toLowerCase();
        const src = String(sourceApp || '').trim().toLowerCase();
        const effective = mode || (src === 'doubaowork' ? 'doubaowork' : 'doubao');
        if (effective === 'doubaowork' || effective === 'work') {
          return `doubaowork://doubaowork-chat/chat/${sid}`;
        }
        if (effective === 'web') {
          return `https://www.doubao.com/chat/${sid}`;
        }
        if (effective === 'doubao' || effective === 'app') {
          return `doubao://doubao-chat/chat/${sid}`;
        }
        return null;
      },
      webFallbackUrl: (sid) => `https://www.doubao.com/chat/${sid}`,
      cliCommand: null,
      detailOnly: false,
      requireCliForCard: false
    },
    codex: {
      tier: 'A',
      isValidId: (sid) => UUID_RE.test(sid),
      buildDeepLink: (sid, target) => {
        const mode = String(target || '').trim().toLowerCase();
        if (!mode || mode === 'codex' || mode === 'app' || mode === 'codex_app') {
          return `codex://threads/${sid}`;
        }
        return null;
      },
      webFallbackUrl: null,
      cliCommand: (sid) => `codex resume ${sid}`,
      detailOnly: false,
      requireCliForCard: false
    },
    claude: {
      tier: 'B',
      isValidId: (sid) => UUID_RE.test(sid),
      buildDeepLink: null,
      webFallbackUrl: null,
      cliCommand: (sid) => `claude --resume ${sid}`,
      detailOnly: false,
      requireCliForCard: false
    },
    antigravity: {
      tier: 'B',
      isValidId: (sid) => UUID_RE.test(sid),
      buildDeepLink: null,
      webFallbackUrl: null,
      cliCommand: (sid) => `agy --resume ${sid}`,
      detailOnly: false,
      requireCliForCard: false
    },
    opencode: {
      tier: 'B',
      isValidId: (sid) => OPENCODE_ID_RE.test(sid) && !sid.startsWith('-'),
      buildDeepLink: null,
      webFallbackUrl: null,
      cliCommand: (sid) => `opencode --session ${sid}`,
      detailOnly: false,
      requireCliForCard: true
    },
    workbuddy: {
      tier: 'A',
      isValidId: (sid) => UUID_RE.test(sid),
      buildDeepLink: (sid, target) => {
        const mode = String(target || '').trim().toLowerCase();
        if (!mode || mode === 'workbuddy' || mode === 'app' || mode === 'app_home') {
          return `workbuddy://chat/${sid}`;
        }
        return null;
      },
      webFallbackUrl: null,
      cliCommand: null,
      detailOnly: false,
      requireCliForCard: false
    },
    qwenworkcn: {
      tier: 'A',
      isValidId: (sid) => QWENWORK_ID_RE.test(sid) && !sid.startsWith('-'),
      buildDeepLink: (sid, target) => {
        const mode = String(target || '').trim().toLowerCase();
        if (!mode || mode === 'qwenworkcn' || mode === 'app' || mode === 'app_home') {
          return `qwenwork-cn://notification-click?chatId=${sid}`;
        }
        return null;
      },
      webFallbackUrl: null,
      cliCommand: null,
      detailOnly: false,
      requireCliForCard: false
    }
  };

  const EngineBridge = {
    /**
     * Check if running inside native Tauri 2.0 runtime
     */
    isNative() {
      return typeof window !== 'undefined' && (
        (window.__TAURI__ && typeof window.__TAURI__.core?.invoke === 'function') ||
        (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function')
      );
    },

    /**
     * Invoke native Tauri command safely
     */
    async _invoke(command, args = {}) {
      if (!this.isNative()) {
        throw new Error(`Native kernel not available for command: ${command}`);
      }
      const invokeFn = window.__TAURI__?.core?.invoke || window.__TAURI_INTERNALS__?.invoke;
      return await invokeFn(command, args);
    },

    /**
     * Parse single rule file content (AST + Frontmatter)
     * Calls native Rust kernel if available, otherwise falls back to Parser.js
     */
    async parseFile(filename, content, path = '') {
      if (this.isNative()) {
        try {
          return await this._invoke('parse_file', { filename, content, path });
        } catch (err) {
          console.warn('[EngineBridge] Native parse_file failed, falling back:', err);
        }
      }
      if (typeof Parser !== 'undefined' && typeof Parser.parseFile === 'function') {
        return Parser.parseFile(filename, content, path);
      }
      return {
        name: filename.replace(/\.[^/.]+$/, ''),
        description: '',
        tokenCount: Math.ceil((content || '').length / 4),
        domain: 'General',
        globs: '*',
        alwaysApply: false,
        triggers: []
      };
    },

    /**
     * Estimate token consumption accurately
     */
    async estimateTokens(text) {
      if (this.isNative()) {
        try {
          return await this._invoke('estimate_tokens', { text: text || '' });
        } catch (err) {
          console.warn('[EngineBridge] Native estimate_tokens failed, falling back:', err);
        }
      }
      if (typeof Parser !== 'undefined' && typeof Parser.estimateTokens === 'function') {
        return Parser.estimateTokens(text);
      }
      return Math.ceil((text || '').length / 3.8);
    },

    /**
     * Compile multiple skills into a unified on-demand Meta-Router
     */
    async compileRouter(skills, platform = 'cursor') {
      if (this.isNative()) {
        try {
          return await this._invoke('compile_router', { skills, platform });
        } catch (err) {
          console.warn('[EngineBridge] Native compile_router failed, falling back:', err);
        }
      }
      if (typeof Router !== 'undefined' && typeof Router.compileRouterPrompt === 'function') {
        return Router.compileRouterPrompt(skills, platform);
      }
      return `# Meta-Router for ${platform}\n// Compiled without native engine`;
    },

    /**
     * Load unified workbench payload (registry, analytics, history, detected editors)
     */
    async getWorkbenchData() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_workbench_data');
        } catch (err) {
          console.warn('[EngineBridge] Native get_workbench_data failed:', err);
        }
      }
      return null;
    },

    /**
     * Trigger full local catalog + multi-editor session scan via native Tauri kernel
     */
    async runFullScan(trigger = 'manual') {
      if (this.isNative()) {
        return await this._invoke('run_full_scan', { trigger });
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Requires desktop app or CLI `ohmyskills scan`'
        : '需要桌面端或 CLI `ohmyskills scan` 支持');
    },

    /**
     * Sync catalog skills to editor global directories
     */
    async syncSkills(dryRun = false, only = null) {
      if (this.isNative()) {
        return await this._invoke('sync_skills', { dryRun, only });
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Requires desktop app or CLI `ohmyskills sync`'
        : '需要桌面端或 CLI `ohmyskills sync` 支持');
    },

    /**
     * Route plain-language query to matching skills
     */
    async routeSkills(query, limit = 8) {
      if (this.isNative()) {
        return await this._invoke('route_skills', { query, limit });
      }
      const resp = await fetch(`http://127.0.0.1:39091/route?q=${encodeURIComponent(query)}&limit=${limit}`).catch(() => null);
      if (resp && resp.ok) return await resp.json();
      return [];
    },

    /**
     * Audit a project directory (.cursor/rules, CLAUDE.md, AGENTS.md) and compile Meta-Router prompts
     */
    async auditDirectory(dir, options = null) {
      if (this.isNative()) {
        const args = { dir };
        if (options && typeof options === 'object') {
          args.options = options;
        }
        return await this._invoke('audit_directory', args);
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Directory audit requires desktop app or `ohmyskills audit <dir>`'
        : '项目目录审计需在桌面端运行或执行 `ohmyskills audit <dir>`');
    },

    /**
     * Preview or apply safe deterministic rule fixes inside a project directory
     */
    async fixDirectoryRules(dir, dryRun = true, options = null, selectedKeys = null) {
      if (this.isNative()) {
        const args = {
          dir: String(dir || ''),
          dryRun: Boolean(dryRun)
        };
        if (options && typeof options === 'object') {
          args.options = options;
        }
        if (Array.isArray(selectedKeys)) {
          args.selectedKeys = selectedKeys;
        }
        return await this._invoke('fix_directory_rules', args);
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Rule auto-fix requires desktop app or `ohmyskills audit <dir> --fix [--dry-run]`'
        : '规则自动修复需在桌面端运行或执行 `ohmyskills audit <dir> --fix [--dry-run]`');
    },

    async batchAuditDirectories(dirs, options = null) {
      if (this.isNative()) {
        const args = { dirs: Array.isArray(dirs) ? dirs : [] };
        if (options && typeof options === 'object') {
          args.options = options;
        }
        return await this._invoke('batch_audit_directories', args);
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Batch directory audit requires desktop app'
        : '批量规则体检需在桌面端运行');
    },

    async getAuditRuleCatalog() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_audit_rule_catalog');
        } catch (err) {
          console.warn('[EngineBridge] Native get_audit_rule_catalog failed:', err);
        }
      }
      return null;
    },

    async getAuditQuickDirs() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_audit_quick_dirs');
        } catch (err) {
          console.warn('[EngineBridge] Native get_audit_quick_dirs failed:', err);
        }
      }
      return [];
    },

    async checkDirectoryExists(dir) {
      if (this.isNative()) {
        try {
          return Boolean(await this._invoke('check_directory_exists', { dir: String(dir || '') }));
        } catch (_) {
          return true;
        }
      }
      return true;
    },

    async openPathInOS(targetPath, reveal = false) {
      if (this.isNative()) {
        return await this._invoke('open_path_in_os', {
          path: String(targetPath || ''),
          reveal: Boolean(reveal)
        });
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Opening local paths requires desktop app'
        : '打开本地文件或目录需在桌面端运行');
    },

    async exportAuditReport(dir, format = 'json', options = null, saveWithDialog = false) {
      if (this.isNative()) {
        const args = {
          dir: String(dir || ''),
          format: String(format || 'json'),
          saveWithDialog: Boolean(saveWithDialog)
        };
        if (options && typeof options === 'object') {
          args.options = options;
        }
        return await this._invoke('export_audit_report', args);
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Exporting audit reports requires desktop app'
        : '导出体检报告需在桌面端运行');
    },

    async saveTextWithDialog(defaultName, content, title = null) {
      if (this.isNative()) {
        const args = {
          defaultName: String(defaultName || 'meta-router.md'),
          content: String(content || '')
        };
        if (title) args.title = String(title);
        return await this._invoke('save_text_with_dialog', args);
      }
      return null;
    },

    async writeRouterToProject(projectDir, target, content, dryRun = true) {
      if (this.isNative()) {
        return await this._invoke('write_router_to_project', {
          projectDir: String(projectDir || ''),
          target: String(target || ''),
          content: String(content || ''),
          dryRun: Boolean(dryRun)
        });
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Writing router files requires desktop app'
        : '写入路由文件需在桌面端运行');
    },

    /**
     * List project-level export targets (project_export and rule_file modes)
     */
    async listExportTargets() {
      if (this.isNative()) {
        try {
          return await this._invoke('list_export_targets');
        } catch (err) {
          console.warn('[EngineBridge] Native list_export_targets failed:', err);
          return [];
        }
      }
      return [];
    },

    /**
     * Export catalog rules into a target project directory (dry-run supported; never writes $HOME)
     */
    async exportProjectRules(targetId, projectDir, dryRun = true) {
      if (this.isNative()) {
        return await this._invoke('export_project_rules_cmd', {
          targetId: String(targetId || ''),
          projectDir: String(projectDir || ''),
          dryRun: Boolean(dryRun)
        });
      }
      throw new Error((typeof I18n !== 'undefined' && I18n.getLang && I18n.getLang() === 'en')
        ? 'Project export requires desktop app or `ohmyskills export --target <id> --project <dir>`'
        : '项目规则导出需在桌面端运行或执行 `ohmyskills export --target <id> --project <dir>`');
    },

    /**
     * List configured zero-backend private skill sources and lockfile drift
     */
    async listSkillSources() {
      if (this.isNative()) {
        return await this._invoke('list_skill_sources');
      }
      return { sources: [], drift: [], conflicts: [] };
    },

    /**
     * Compute read-only diff between locked skill entries and inspectable local/cached sources
     */
    async diffSkillSources(name = null) {
      if (this.isNative()) {
        return await this._invoke('diff_skill_sources', {
          name: name ? String(name) : null
        });
      }
      throw new Error('Private skill source diff requires the desktop app or `ohmyskills source diff`');
    },

    /**
     * Detect duplicate skill names shared across enabled private sources
     */
    async detectSkillSourceConflicts() {
      if (this.isNative()) {
        return await this._invoke('detect_skill_source_conflicts');
      }
      return [];
    },

    /**
     * Add or update a private skill source (auth_env var name only)
     */
    async addSkillSource(source) {
      if (this.isNative()) {
        return await this._invoke('add_skill_source', { source });
      }
      throw new Error('Private skill sources require the desktop app or `ohmyskills source add`');
    },

    /**
     * Remove a configured private skill source
     */
    async removeSkillSource(name) {
      if (this.isNative()) {
        return await this._invoke('remove_skill_source', { name: String(name || '') });
      }
      throw new Error('Private skill sources require the desktop app or `ohmyskills source remove`');
    },

    /**
     * Sync a private skill source into catalog with fail-closed security check
     */
    async syncSkillSource(name, dryRun = true, allowUnsafe = false, force = false) {
      if (this.isNative()) {
        return await this._invoke('sync_skill_source_cmd', {
          name: String(name || ''),
          dryRun: Boolean(dryRun),
          allowUnsafe: Boolean(allowUnsafe),
          force: Boolean(force)
        });
      }
      throw new Error('Private skill sources require the desktop app or `ohmyskills source sync`');
    },

    /**
     * Read-only inspection and fail-closed security check for a *.ompack.json TeamPack
     */
    async inspectTeamPack(packPath, expectedSha256 = null) {
      if (this.isNative()) {
        return await this._invoke('inspect_team_pack_cmd', {
          packPath: String(packPath || ''),
          expectedSha256: expectedSha256 ? String(expectedSha256) : null
        });
      }
      throw new Error('TeamPack inspection requires the desktop app or `ohmyskills pack inspect <file>`');
    },

    /**
     * Two-step TeamPack install (defaults to dryRun=true)
     */
    async installTeamPack(packPath, targetDir = null, expectedSha256 = null, dryRun = true, force = false) {
      if (this.isNative()) {
        return await this._invoke('install_team_pack_cmd', {
          packPath: String(packPath || ''),
          targetDir: targetDir ? String(targetDir) : null,
          expectedSha256: expectedSha256 ? String(expectedSha256) : null,
          dryRun: Boolean(dryRun),
          force: Boolean(force)
        });
      }
      throw new Error('TeamPack install requires the desktop app or `ohmyskills pack install <file> --apply`');
    },

    /**
     * Build a redacted, token-budgeted Context Handoff Card from local analytics.json
     */
    async buildSessionHandoff(sessionId, editor = null, maxTokens = 1200, maxMessages = 6) {
      if (this.isNative()) {
        return await this._invoke('build_session_handoff_cmd', {
          sessionId: String(sessionId || ''),
          editor: editor ? String(editor) : null,
          maxTokens: Number(maxTokens) || 1200,
          maxMessages: Number(maxMessages) || 6
        });
      }
      throw new Error('Handoff generation requires the desktop app or `ohmyskills handoff --session <id>`');
    },

    /**
     * Preview or launch a target CLI with a redacted handoff card (argument array only)
     */
    async deliverHandoffToApp(target, handoffMarkdown, dryRun = true) {
      if (this.isNative()) {
        return await this._invoke('deliver_handoff_to_app_cmd', {
          target: String(target || 'codex'),
          handoffMarkdown: String(handoffMarkdown || ''),
          dryRun: Boolean(dryRun)
        });
      }
      throw new Error('CLI handoff delivery requires the desktop app');
    },

    /**
     * Read-only governance routines snapshot
     */
    async getRoutinesSummary(projectDir = null, refresh = false) {
      if (this.isNative()) {
        return await this._invoke('get_routines_summary_cmd', {
          projectDir: projectDir ? String(projectDir) : null,
          refresh: Boolean(refresh)
        });
      }
      throw new Error('Routines snapshot requires the desktop app or `ohmyskills routines --json`');
    },

    /**
     * Run full diagnostics and health scoring on skills collection
     */
    async diagnose(skills) {
      if (this.isNative()) {
        try {
          return await this._invoke('diagnose_skills', { skills });
        } catch (err) {
          console.warn('[EngineBridge] Native diagnose_skills failed, falling back:', err);
        }
      }
      if (typeof Doctor !== 'undefined' && typeof Doctor.diagnose === 'function') {
        return Doctor.diagnose(skills);
      }
      return { issues: [], healthScore: 'A', alwaysApplyTokens: 0, totalTokens: 0 };
    },

    /**
     * Fetch verified sponsor and ecosystem promotion data
     */
    async getSponsorInfo() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_sponsor_info');
        } catch (err) {
          console.warn('[EngineBridge] Native get_sponsor_info failed, falling back:', err);
        }
      }
      // Fallback: fetch from static sponsor.json
      try {
        const resp = await fetch('sponsor.json');
        if (resp.ok) {
          return await resp.json();
        }
      } catch (e) {
        // Fallback default sponsor
      }
      return {
        sponsor: {
          enabled: true,
          badge: '官方生态推荐',
          title: 'OhMySkills 官方开源生态推荐',
          desc: '100% 本地隐私审计、去重防冲突，将数十条臃肿规则极致压缩为按需动态元路由。',
          url: 'https://github.com/aquarkgn/ohmyskills',
          cta: '访问 GitHub 仓库'
        },
        featured_rules: []
      };
    },

    /**
     * Render the top sponsor banner if enabled
     */
    async renderSponsorBanner() {
      if (typeof document === 'undefined') return;
      const banner = document.getElementById('sponsor-top-banner');
      if (!banner) return;
      try {
        const data = await this.getSponsorInfo();
        if (!data || !data.sponsor || !data.sponsor.enabled) return;

        banner.classList.remove('hidden');
        banner.classList.add('flex');

        const badgeText = document.getElementById('sponsor-badge-text');
        const title = document.getElementById('sponsor-title');
        const desc = document.getElementById('sponsor-desc');
        const link = document.getElementById('sponsor-link');
        const cta = document.getElementById('sponsor-cta');

        if (badgeText && data.sponsor.badge) badgeText.textContent = data.sponsor.badge;
        if (title && data.sponsor.title) title.textContent = data.sponsor.title;
        if (desc && data.sponsor.desc) desc.textContent = data.sponsor.desc;
        if (link && data.sponsor.url) link.href = data.sponsor.url;
        if (cta && data.sponsor.cta) cta.textContent = data.sponsor.cta;

        if (typeof window !== 'undefined' && window.lucide) {
          window.lucide.createIcons();
        }
      } catch (err) {
        console.warn('[EngineBridge] renderSponsorBanner error:', err);
      }
    },

    normalizeVersion(ver) {
      return String(ver || '').trim().replace(/^[vV]/, '');
    },

    compareSemver(a, b) {
      const parse = (v) => {
        const clean = this.normalizeVersion(v);
        const [corePart, ...preParts] = clean.split('-');
        const nums = corePart.split('.').map((n) => {
          const parsed = parseInt(n, 10);
          return Number.isFinite(parsed) ? parsed : 0;
        });
        while (nums.length < 3) nums.push(0);
        return { nums: nums.slice(0, 3), pre: preParts.join('-') };
      };
      const pa = parse(a);
      const pb = parse(b);
      for (let i = 0; i < 3; i++) {
        if (pa.nums[i] > pb.nums[i]) return 1;
        if (pa.nums[i] < pb.nums[i]) return -1;
      }
      if (!pa.pre && pb.pre) return 1;
      if (pa.pre && !pb.pre) return -1;
      if (pa.pre === pb.pre) return 0;
      return pa.pre > pb.pre ? 1 : -1;
    },

    isSafeReleaseUrl(url) {
      if (typeof url !== 'string' || !url) return false;
      return (
        url === 'https://github.com/aquarkgn/ohmyskills' ||
        url.startsWith('https://github.com/aquarkgn/ohmyskills/') ||
        url.startsWith('https://objects.githubusercontent.com/') ||
        url.startsWith('https://release-assets.githubusercontent.com/')
      );
    },

    _readLocalUpdateState() {
      const bundledVer = (typeof window !== 'undefined' && window.OMS_RELEASE_FALLBACK && window.OMS_RELEASE_FALLBACK.version) || '0.5.8';
      const defaults = {
        current_version: bundledVer,
        repo: 'aquarkgn/ohmyskills',
        skipped_version: null,
        last_checked_at: null,
        auto_check_enabled: true
      };
      if (typeof localStorage === 'undefined') return defaults;
      try {
        const raw = localStorage.getItem('ohmyskills_update_state');
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          ...defaults,
          skipped_version: parsed.skipped_version || null,
          last_checked_at: typeof parsed.last_checked_at === 'number' ? parsed.last_checked_at : null,
          auto_check_enabled: parsed.auto_check_enabled !== false
        };
      } catch (e) {
        return defaults;
      }
    },

    _writeLocalUpdateState(patch) {
      const next = { ...this._readLocalUpdateState(), ...patch };
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('ohmyskills_update_state', JSON.stringify({
            skipped_version: next.skipped_version,
            last_checked_at: next.last_checked_at,
            auto_check_enabled: next.auto_check_enabled
          }));
        } catch (e) {}
      }
      return next;
    },

    async getUpdateState() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_update_state');
        } catch (err) {
          console.warn('[EngineBridge] Native get_update_state failed:', err);
        }
      }
      return this._readLocalUpdateState();
    },

    async setSkippedVersion(version) {
      const clean = version ? this.normalizeVersion(version) : null;
      if (this.isNative()) {
        try {
          return await this._invoke('set_skipped_version', { version: clean });
        } catch (err) {
          console.warn('[EngineBridge] Native set_skipped_version failed:', err);
        }
      }
      return this._writeLocalUpdateState({ skipped_version: clean });
    },

    async saveUpdateCheckState(lastCheckedAt = null, autoCheckEnabled = null) {
      if (this.isNative()) {
        try {
          return await this._invoke('save_update_check_state', {
            lastCheckedAt,
            autoCheckEnabled
          });
        } catch (err) {
          console.warn('[EngineBridge] Native save_update_check_state failed:', err);
        }
      }
      const patch = {};
      if (typeof lastCheckedAt === 'number') patch.last_checked_at = lastCheckedAt;
      if (typeof autoCheckEnabled === 'boolean') patch.auto_check_enabled = autoCheckEnabled;
      return this._writeLocalUpdateState(patch);
    },

    async focusUpdateWindow() {
      if (!this.isNative()) return false;
      try {
        await this._invoke('focus_update_window');
        return true;
      } catch (err) {
        console.warn('[EngineBridge] Native focus_update_window failed:', err);
        return false;
      }
    },

    async getPlatformInfo() {
      if (this._platformInfoCache) return this._platformInfoCache;
      if (this.isNative()) {
        try {
          const info = await this._invoke('get_platform_info');
          if (info && info.os && info.arch) {
            this._platformInfoCache = info;
            return info;
          }
        } catch (err) {
          console.warn('[EngineBridge] Native get_platform_info failed:', err);
        }
      }
      const ua = (typeof navigator !== 'undefined' ? navigator.userAgent : '').toLowerCase();
      let os = 'linux';
      if (ua.includes('mac')) os = 'macos';
      else if (ua.includes('win')) os = 'windows';
      const arch = /arm64|aarch64/.test(ua) ? 'aarch64' : 'x86_64';
      return { os, arch };
    },

    async fetchLatestReleaseManifest(repo = 'aquarkgn/ohmyskills') {
      if (!this.isNative()) {
        throw new Error('Native manifest fetch requires desktop app');
      }
      const raw = await this._invoke('fetch_latest_release_manifest', { repo });
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    },

    async getPreparedUpdate() {
      if (!this.isNative()) return null;
      try {
        return await this._invoke('get_prepared_update');
      } catch (err) {
        console.warn('[EngineBridge] Native get_prepared_update failed:', err);
        return null;
      }
    },

    async downloadAndVerifyUpdate({ version, downloadUrl, assetName, expectedSize = null, sha256Url = null, signatureUrl = null }) {
      if (!this.isNative()) {
        throw new Error('仅桌面端支持应用内下载与安全验签升级');
      }
      return await this._invoke('download_and_verify_update', {
        version,
        downloadUrl,
        assetName,
        expectedSize: typeof expectedSize === 'number' && expectedSize > 0 ? expectedSize : null,
        sha256Url,
        signatureUrl
      });
    },

    async cancelUpdateDownload() {
      if (!this.isNative()) return;
      await this._invoke('cancel_update_download');
    },

    async applyPreparedUpdate(version, assetName) {
      if (!this.isNative()) {
        throw new Error('仅桌面端支持应用内确认安装升级');
      }
      return await this._invoke('apply_prepared_update', {
        version,
        assetName
      });
    },

    async openPreparedUpdateFolder() {
      if (!this.isNative()) return false;
      await this._invoke('open_prepared_update_folder');
      return true;
    },

    async onUpdateInstallProgress(handler) {
      const eventApi = window.__TAURI__ && window.__TAURI__.event;
      if (!eventApi || typeof eventApi.listen !== 'function' || typeof handler !== 'function') {
        return () => {};
      }
      return await eventApi.listen('update-install-progress', (ev) => {
        handler(ev && ev.payload ? ev.payload : {});
      });
    },

    async getCustomScanDirs() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_custom_scan_dirs');
        } catch (err) {
          console.warn('[EngineBridge] Native get_custom_scan_dirs failed:', err);
        }
      }
      try {
        const raw = localStorage.getItem('oms_custom_scan_dirs');
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    },

    async setCustomScanDirs(dirs) {
      const clean = Array.isArray(dirs) ? dirs : [];
      if (this.isNative()) {
        return await this._invoke('set_custom_scan_dirs', { dirs: clean });
      }
      try {
        localStorage.setItem('oms_custom_scan_dirs', JSON.stringify(clean));
      } catch {}
      return clean;
    },

    async pickScanDirectory(title = null) {
      if (this.isNative()) {
        const args = title ? { title: String(title) } : {};
        return await this._invoke('pick_scan_directory', args);
      }
      return null;
    },

    async getScanHistory() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_scan_history');
        } catch (err) {
          console.warn('[EngineBridge] Native get_scan_history failed:', err);
        }
      }
      try {
        const raw = localStorage.getItem('oms_scan_history');
        return raw ? JSON.parse(raw) : [];
      } catch (_) {
        return [];
      }
    },

    async clearScanHistory() {
      if (this.isNative()) {
        return await this._invoke('clear_scan_history');
      }
      localStorage.removeItem('oms_scan_history');
      return [];
    },

    async getAutoScanConfig() {
      const defaults = {
        enabled: true,
        scan_on_startup: true,
        interval_minutes: 60,
        last_auto_scan_at: null
      };
      if (this.isNative()) {
        try {
          return await this._invoke('get_auto_scan_config');
        } catch (err) {
          console.warn('[EngineBridge] Native get_auto_scan_config failed:', err);
        }
      }
      try {
        const raw = localStorage.getItem('oms_auto_scan_config');
        return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
      } catch (_) {
        return defaults;
      }
    },

    async setAutoScanConfig(config) {
      if (this.isNative()) {
        return await this._invoke('set_auto_scan_config', { config });
      }
      localStorage.setItem('oms_auto_scan_config', JSON.stringify(config));
      return config;
    },

    async getDefaultScanTargets() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_default_scan_targets');
        } catch (err) {
          console.warn('[EngineBridge] Native get_default_scan_targets failed:', err);
        }
      }
      return [];
    },

    async getScanRulesConfig() {
      const defaults = {
        default_rule: {
          max_depth: 2,
          file_patterns: ['SKILL.md', '*.md'],
          exclude_dirs: ['.git', 'node_modules', 'target', 'dist', '.planning']
        },
        directories: []
      };
      if (this.isNative()) {
        try {
          const res = await this._invoke('get_scan_rules_config');
          if (res && typeof res === 'object') return res;
        } catch (err) {
          console.warn('[EngineBridge] Native get_scan_rules_config failed:', err);
        }
      }
      try {
        const raw = localStorage.getItem('oms_scan_rules_config');
        if (raw) return { ...defaults, ...JSON.parse(raw) };
        const legacyRaw = localStorage.getItem('oms_custom_scan_dirs');
        const legacyDirs = legacyRaw ? JSON.parse(legacyRaw) : [];
        defaults.directories = (Array.isArray(legacyDirs) ? legacyDirs : []).map((d, idx) => ({
          id: `custom_${idx + 1}`,
          path: d.path,
          label: d.label || d.path,
          kind: 'custom',
          enabled: d.enabled !== false,
          include_in_auto_scan: true,
          rule_override: null,
          editor_id: null
        }));
      } catch (_) {}
      return defaults;
    },

    async setScanRulesConfig(config) {
      if (this.isNative()) {
        return await this._invoke('set_scan_rules_config', { config });
      }
      localStorage.setItem('oms_scan_rules_config', JSON.stringify(config));
      try {
        const customOnly = (config.directories || [])
          .filter(d => d && d.kind === 'custom')
          .map(d => ({ path: d.path, enabled: d.enabled !== false, label: d.label || null }));
        localStorage.setItem('oms_custom_scan_dirs', JSON.stringify(customOnly));
      } catch (_) {}
      return config;
    },

    async readLocalImageDataUrl(path) {
      if (!path) return { ok: false, reason: 'missing', message: 'Empty path' };
      if (!this.isNative()) {
        return { ok: false, reason: 'non_native', message: 'Browser mode cannot read local disk paths' };
      }
      try {
        const dataUrl = await this._invoke('read_local_image_data_url', { path: String(path) });
        if (dataUrl) return { ok: true, dataUrl };
        return { ok: false, reason: 'missing', message: 'Empty response' };
      } catch (err) {
        const msg = String(err || '');
        const reason = /not accessible|No such file|not found/i.test(msg) ? 'missing' : 'error';
        console.warn('[EngineBridge] Native read_local_image_data_url failed:', err);
        return { ok: false, reason, message: msg };
      }
    },

    parseChangelogMarkdown(mdText, repo = 'aquarkgn/ohmyskills') {
      const lines = String(mdText || '').split(/\r?\n/);
      const releases = [];
      let current = null;
      for (const raw of lines) {
        const headingMatch = raw.match(/^##\s+\[?v?(\d+\.\d+\.\d+(?:[-+][^\s\]]+)?)\]?(?:\s*-\s*(\d{4}-\d{2}-\d{2}))?(.*)$/i);
        if (headingMatch) {
          if (current) {
            current.body = current._lines.join('\n').trim();
            delete current._lines;
            releases.push(current);
          }
          const version = this.normalizeVersion(headingMatch[1]);
          const dateStr = headingMatch[2] || '';
          const extra = (headingMatch[3] || '').trim().replace(/^[-–—·]\s*/, '');
          const tag = `v${version}`;
          current = {
            version,
            tag_name: tag,
            name: extra ? `${tag} — ${extra}` : tag,
            body: '',
            published_at: dateStr,
            html_url: `https://github.com/${repo}/releases/tag/${tag}`,
            source: 'raw_changelog',
            _lines: []
          };
          continue;
        }
        if (current) current._lines.push(raw);
      }
      if (current) {
        current.body = current._lines.join('\n').trim();
        delete current._lines;
        releases.push(current);
      }
      return releases;
    },

    getBundledReleaseFallback() {
      const fb = (typeof global !== 'undefined' && global.OMS_RELEASE_FALLBACK) ||
        (typeof window !== 'undefined' && window.OMS_RELEASE_FALLBACK) ||
        null;
      return fb && Array.isArray(fb.releases) ? fb : null;
    },

    isMinimalReleaseBody(body) {
      const lines = String(body || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return true;
      return lines.length === 1 && /^(?:\*\*)?Full Changelog(?:\*\*)?\s*:/i.test(lines[0]);
    },

    async enrichReleasesWithChangelog(releases, repo = 'aquarkgn/ohmyskills', signal = undefined) {
      if (!Array.isArray(releases) || releases.length === 0) return releases;
      const needsEnrich = releases.some((r) => this.isMinimalReleaseBody(r && r.body));
      if (!needsEnrich) return releases;

      const bodyByKey = new Map();
      const registerEntries = (entries) => {
        if (!Array.isArray(entries)) return;
        for (const entry of entries) {
          if (!entry || this.isMinimalReleaseBody(entry.body)) continue;
          const ver = this.normalizeVersion(entry.version || entry.tag_name || entry.name || '');
          const tag = String(entry.tag_name || '').trim();
          if (ver) bodyByKey.set(`v:${ver}`, entry.body);
          if (tag) bodyByKey.set(`t:${tag}`, entry.body);
        }
      };

      const fb = this.getBundledReleaseFallback();
      if (fb) registerEntries(fb.releases);

      try {
        const rawMdResp = await fetch(`https://raw.githubusercontent.com/${repo}/main/CHANGELOG.md`, {
          cache: 'no-store',
          signal
        });
        if (rawMdResp.ok) {
          const mdText = await rawMdResp.text();
          registerEntries(this.parseChangelogMarkdown(mdText, repo));
        }
      } catch (_) {
        // Keep bundled fallback entries when raw CHANGELOG fetch fails
      }

      return releases.map((rel) => {
        if (!rel || !this.isMinimalReleaseBody(rel.body)) return rel;
        const ver = this.normalizeVersion(rel.version || rel.tag_name || rel.name || '');
        const tag = String(rel.tag_name || '').trim();
        const richBody = (ver && bodyByKey.get(`v:${ver}`)) || (tag && bodyByKey.get(`t:${tag}`)) || '';
        if (!richBody) return rel;
        return {
          ...rel,
          body: richBody
        };
      });
    },

    async fetchLatestRelease(repo = 'aquarkgn/ohmyskills', timeoutMs = 8000) {
      const withPerRequestSignal = async (ms, fn) => {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), ms) : null;
        try {
          return await fn(controller ? controller.signal : undefined);
        } finally {
          if (timer) clearTimeout(timer);
        }
      };
      const enrichTimeoutMs = Math.min(timeoutMs, 5000);
      try {
        let lastStatus = 0;
        try {
          const resp = await withPerRequestSignal(timeoutMs, (signal) =>
            fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
              headers: { Accept: 'application/vnd.github+json' },
              cache: 'no-store',
              signal
            })
          );
          lastStatus = resp.status;
          if (resp.ok) {
            const data = await resp.json();
            const version = this.normalizeVersion(data.tag_name || data.name || '');
            if (version) {
              const assets = Array.isArray(data.assets) ? data.assets : [];
              const safeReleaseUrl = this.isSafeReleaseUrl(data.html_url)
                ? data.html_url
                : `https://github.com/${repo}/releases/latest`;
              const rel = {
                version,
                tag_name: data.tag_name || `v${version}`,
                name: data.name || `v${version}`,
                body: data.body || '',
                published_at: data.published_at || '',
                html_url: safeReleaseUrl,
                assets: assets
                  .filter((a) => a && this.isSafeReleaseUrl(a.browser_download_url))
                  .map((a) => ({
                    name: String(a.name || ''),
                    size: Number(a.size || 0),
                    download_url: a.browser_download_url
                  })),
                source: 'github_release'
              };
              if (this.isMinimalReleaseBody(rel.body)) {
                const [enriched] = await withPerRequestSignal(enrichTimeoutMs, (signal) =>
                  this.enrichReleasesWithChangelog([rel], repo, signal)
                );
                return enriched || rel;
              }
              return rel;
            }
          }
        } catch (_) {
          // Fall through to raw GitHub / bundled fallback
        }

        if (this.isNative()) {
          try {
            const manifest = await this.fetchLatestReleaseManifest(repo);
            const version = this.normalizeVersion(manifest && manifest.version ? manifest.version : '');
            if (version && manifest && manifest.platforms && typeof manifest.platforms === 'object') {
              const tag = `v${version}`;
              const seenAssets = new Set();
              const mappedAssets = [];
              for (const entry of Object.values(manifest.platforms)) {
                const dlUrl = entry && entry.url ? String(entry.url) : '';
                if (!this.isSafeReleaseUrl(dlUrl)) continue;
                let assetName = '';
                try {
                  assetName = decodeURIComponent(new URL(dlUrl).pathname.split('/').pop() || '');
                } catch (_) {
                  assetName = dlUrl.split('/').pop() || '';
                }
                if (!assetName || seenAssets.has(assetName)) continue;
                seenAssets.add(assetName);
                mappedAssets.push({
                  name: assetName,
                  size: 0,
                  download_url: dlUrl
                });
              }
              const rel = {
                version,
                tag_name: tag,
                name: tag,
                body: String(manifest.notes || ''),
                published_at: String(manifest.pub_date || ''),
                html_url: `https://github.com/${repo}/releases/tag/${tag}`,
                assets: mappedAssets,
                source: 'latest_manifest'
              };
              if (this.isMinimalReleaseBody(rel.body) || rel.body.trim() === `OhMySkills ${tag}`) {
                rel.body = '';
                const [enriched] = await withPerRequestSignal(enrichTimeoutMs, (signal) =>
                  this.enrichReleasesWithChangelog([rel], repo, signal)
                );
                return enriched || rel;
              }
              return rel;
            }
          } catch (_) {
            // Fall through to raw VERSION / bundled fallback
          }
        }

        try {
          const rawResp = await withPerRequestSignal(timeoutMs, (signal) =>
            fetch(`https://raw.githubusercontent.com/${repo}/main/VERSION`, {
              cache: 'no-store',
              signal
            })
          );
          if (rawResp.ok) {
            const ver = this.normalizeVersion(await rawResp.text());
            if (ver) {
              const rel = {
                version: ver,
                tag_name: `v${ver}`,
                name: `v${ver}`,
                body: '',
                published_at: '',
                html_url: `https://github.com/${repo}/releases`,
                assets: [],
                source: 'raw_version'
              };
              try {
                const [enriched] = await withPerRequestSignal(enrichTimeoutMs, (signal) =>
                  this.enrichReleasesWithChangelog([rel], repo, signal)
                );
                if (enriched && enriched.body) {
                  return enriched;
                }
              } catch (_) {}
              return {
                ...rel,
                body: '当前通过版本清单校验远端版本；如需下载安装包请前往 GitHub Releases 页面。'
              };
            }
          }
        } catch (_) {
          // Fall through to bundled fallback
        }

        const fb = this.getBundledReleaseFallback();
        if (fb && fb.releases.length > 0) {
          const latest = fb.releases[0];
          return {
            version: latest.version,
            tag_name: latest.tag_name,
            name: latest.name,
            body: latest.body || '',
            published_at: latest.published_at || '',
            html_url: latest.html_url || `https://github.com/${repo}/releases`,
            assets: [],
            source: 'bundled_changelog'
          };
        }
        throw new Error(lastStatus ? `HTTP ${lastStatus}` : 'Network error');
      } finally {
      }
    },

    async fetchReleaseHistory(repo = 'aquarkgn/ohmyskills', limit = 8, timeoutMs = 8000) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      const signal = controller ? controller.signal : undefined;
      let rateLimited = false;
      try {
        try {
          const resp = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=${limit}`, {
            headers: { Accept: 'application/vnd.github+json' },
            signal
          });
          if (resp.status === 403) rateLimited = true;
          if (resp.ok) {
            const list = await resp.json();
            if (Array.isArray(list) && list.length > 0) {
              const mapped = list.map((item) => ({
                version: this.normalizeVersion(item.tag_name || item.name || ''),
                tag_name: String(item.tag_name || ''),
                name: String(item.name || item.tag_name || ''),
                body: String(item.body || ''),
                published_at: String(item.published_at || ''),
                html_url: this.isSafeReleaseUrl(item.html_url)
                  ? item.html_url
                  : `https://github.com/${repo}/releases`,
                source: 'github_release'
              }));
              const enriched = await this.enrichReleasesWithChangelog(mapped, repo, signal);
              enriched._source = 'github_release';
              enriched._rateLimited = false;
              return enriched;
            }
          }
        } catch (_) {
          // Fallback to raw CHANGELOG.md
        }

        try {
          const rawMdResp = await fetch(`https://raw.githubusercontent.com/${repo}/main/CHANGELOG.md`, { signal });
          if (rawMdResp.ok) {
            const mdText = await rawMdResp.text();
            const parsed = this.parseChangelogMarkdown(mdText, repo).slice(0, limit);
            if (parsed.length > 0) {
              parsed._source = 'raw_changelog';
              parsed._rateLimited = rateLimited;
              return parsed;
            }
          }
        } catch (_) {
          // Fallback to bundled CHANGELOG
        }

        const fb = this.getBundledReleaseFallback();
        if (fb && fb.releases.length > 0) {
          const slice = fb.releases.slice(0, limit).map((item) => ({
            ...item,
            source: 'bundled_changelog'
          }));
          slice._source = 'bundled_changelog';
          slice._rateLimited = rateLimited;
          return slice;
        }
        return [];
      } catch (e) {
        const fb = this.getBundledReleaseFallback();
        if (fb && fb.releases.length > 0) {
          const slice = fb.releases.slice(0, limit).map((item) => ({ ...item, source: 'bundled_changelog' }));
          slice._source = 'bundled_changelog';
          slice._rateLimited = rateLimited;
          return slice;
        }
        return [];
      } finally {
        if (timer) clearTimeout(timer);
      }
    },

    async openExternalUrl(url) {
      const target = String(url || '').trim();
      if (!/^https?:\/\//i.test(target)) return false;
      if (this.isNative()) {
        try {
          await this._invoke('open_external_url', { url: target });
          return true;
        } catch (err) {
          console.warn('[EngineBridge] Native open_external_url failed:', err);
        }
      }
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(target, '_blank', 'noopener,noreferrer');
        return true;
      }
      return false;
    },

    SESSION_JUMP_SPECS,

    buildSessionDeepLink(editor, sessionId, target = '', sourceApp = '') {
      const ed = String(editor || '').trim().toLowerCase();
      const sid = String(sessionId || '').trim();
      const spec = SESSION_JUMP_SPECS[ed];
      if (!spec || !spec.buildDeepLink || !spec.isValidId(sid)) return null;
      return spec.buildDeepLink(sid, target, sourceApp);
    },

    getSessionJumpCommand(editor, sessionId) {
      const ed = String(editor || '').trim().toLowerCase();
      const sid = String(sessionId || '').trim();
      const spec = SESSION_JUMP_SPECS[ed];
      if (!spec || !spec.cliCommand || !spec.isValidId(sid)) return null;
      return spec.cliCommand(sid);
    },

    async getJumpCapabilities() {
      if (this.isNative()) {
        try {
          return await this._invoke('get_jump_capabilities');
        } catch (err) {
          console.warn('[EngineBridge] Native get_jump_capabilities failed:', err);
        }
      }
      return {
        os: 'web',
        is_web: true,
        doubao: false,
        doubaowork: false,
        codex_app: false,
        codex_cli: false,
        claude_cli: false,
        agy_cli: false,
        opencode_cli: false,
        workbuddy: false,
        qwenworkcn: false
      };
    },

    _triggerProtocolWithCheck(url, timeoutMs = 1200) {
      return new Promise((resolve) => {
        if (typeof document === 'undefined') {
          resolve(false);
          return;
        }
        let settled = false;
        let leftPage = false;
        const finish = (opened) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
            window.removeEventListener('blur', onBlur);
          }
          document.removeEventListener('visibilitychange', onVis);
          resolve(opened);
        };
        const onBlur = () => {
          leftPage = true;
          finish(true);
        };
        const onVis = () => {
          if (document.hidden) {
            leftPage = true;
            finish(true);
          }
        };
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          window.addEventListener('blur', onBlur);
        }
        document.addEventListener('visibilitychange', onVis);
        const a = document.createElement('a');
        a.href = url;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 0);
        const timer = setTimeout(() => {
          const unfocused = typeof document.hasFocus === 'function' ? !document.hasFocus() : false;
          finish(Boolean(leftPage || document.hidden || unfocused));
        }, timeoutMs);
      });
    },

    async openSessionInApp(editor, sessionId, target = '', sourceApp = '') {
      const ed = String(editor || '').trim().toLowerCase();
      const sid = String(sessionId || '').trim();
      const mode = String(target || '').trim().toLowerCase();
      const src = String(sourceApp || '').trim().toLowerCase();
      const spec = SESSION_JUMP_SPECS[ed];
      if (!spec || !spec.isValidId(sid)) {
        return { ok: false, error: 'Unsupported session or invalid session_id' };
      }

      if (this.isNative()) {
        try {
          const res = await this._invoke('open_session_in_app', {
            editor: ed,
            sessionId: sid,
            target: mode || null,
            sourceApp: src || null
          });
          if (res && typeof res === 'object') {
            return { mode: 'native', ...res };
          }
          return { ok: true, mode: 'native', action: 'deep_link', target_used: mode || src || ed, url_or_command: res || '' };
        } catch (err) {
          console.warn('[EngineBridge] Native open_session_in_app failed:', err);
          return { ok: false, error: String(err && err.message ? err.message : err) };
        }
      }

      // Web 模式分支：浏览器无法确定性探测本地客户端安装状态，提供非阻塞回退提示
      if (ed === 'doubao') {
        const webUrl = spec.webFallbackUrl(sid);
        if (mode === 'web') {
          if (typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(webUrl, '_blank', 'noopener,noreferrer');
            return { ok: true, mode: 'web', action: 'browser', target_used: 'web', url_or_command: webUrl };
          }
          return { ok: false, error: 'window.open unavailable' };
        }
        const effectiveTarget = (mode === 'doubaowork' || mode === 'work')
          ? 'doubaowork'
          : (mode === 'doubao' || mode === 'app' ? 'doubao' : (src === 'doubaowork' ? 'doubaowork' : 'doubao'));
        const url = spec.buildDeepLink(sid, effectiveTarget, src);
        if (!url) return { ok: false, error: 'Unsupported jump target' };
        const opened = await this._triggerProtocolWithCheck(url, 1200);
        return {
          ok: true,
          mode: 'protocol',
          action: opened ? 'deep_link' : 'protocol_unconfirmed',
          target_used: effectiveTarget,
          url_or_command: url,
          fallback_browser_url: webUrl,
          fallback_reason: opened ? undefined : 'client_not_detected'
        };
      }

      if (ed === 'codex') {
        const cmd = spec.cliCommand(sid);
        if (mode === 'cli' || mode === 'terminal' || mode === 'copy') {
          return { ok: true, mode: 'web', action: 'copy_command', target_used: 'codex_cli', url_or_command: cmd, fallback_reason: 'web_mode' };
        }
        const url = spec.buildDeepLink(sid, 'codex_app', src);
        const opened = await this._triggerProtocolWithCheck(url, 1200);
        return {
          ok: true,
          mode: 'protocol',
          action: opened ? 'deep_link' : 'protocol_unconfirmed',
          target_used: 'codex_app',
          url_or_command: url,
          fallback_command: cmd,
          fallback_reason: opened ? undefined : 'web_mode'
        };
      }

      if (spec.cliCommand) {
        const cmd = spec.cliCommand(sid);
        return { ok: true, mode: 'web', action: 'copy_command', target_used: `${ed}_cli`, url_or_command: cmd, fallback_reason: 'web_mode' };
      }

      if (spec.buildDeepLink) {
        const url = spec.buildDeepLink(sid, mode, src);
        if (url) {
          const opened = await this._triggerProtocolWithCheck(url, 1200);
          return {
            ok: true,
            mode: 'protocol',
            action: opened ? 'deep_link' : 'protocol_unconfirmed',
            target_used: ed,
            url_or_command: url,
            fallback_command: sid,
            fallback_reason: opened ? undefined : 'web_mode'
          };
        }
      }

      return { ok: true, mode: 'web', action: 'copy_command', target_used: ed, url_or_command: sid, fallback_reason: 'web_mode' };
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (event) => {
      if (!EngineBridge.isNative()) return;
      const anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (!/^https?:\/\//i.test(href)) return;
      if (anchor.getAttribute('target') === '_blank' || !href.startsWith(window.location.origin)) {
        event.preventDefault();
        EngineBridge.openExternalUrl(href);
      }
    });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => EngineBridge.renderSponsorBanner());
    } else {
      EngineBridge.renderSponsorBanner();
    }
  }

  global.EngineBridge = EngineBridge;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { EngineBridge, SESSION_JUMP_SPECS };
  }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
