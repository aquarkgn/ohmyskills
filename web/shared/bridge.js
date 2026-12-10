/**
 * OhMySkills - Unified Native Engine Bridge
 * Bridges frontend UI with the private Rust native kernel (Tauri IPC / CLI)
 * while maintaining pure-browser fallback capabilities for open-source development.
 */

(function (global) {
  'use strict';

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
    async runFullScan() {
      if (this.isNative()) {
        return await this._invoke('run_full_scan');
      }
      throw new Error('需要桌面端或 CLI `ohmyskills scan` 支持');
    },

    /**
     * Sync catalog skills to editor global directories
     */
    async syncSkills(dryRun = false, only = null) {
      if (this.isNative()) {
        return await this._invoke('sync_skills', { dryRun, only });
      }
      throw new Error('需要桌面端或 CLI `ohmyskills sync` 支持');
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
    async auditDirectory(dir) {
      if (this.isNative()) {
        return await this._invoke('audit_directory', { dir });
      }
      throw new Error('项目目录审计需在桌面端运行或执行 `ohmyskills audit <dir>`');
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
      try {
        const data = await this.getSponsorInfo();
        if (!data || !data.sponsor || !data.sponsor.enabled) return;
        const banner = document.getElementById('sponsor-top-banner');
        if (!banner) return;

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
    }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => EngineBridge.renderSponsorBanner());
    } else {
      EngineBridge.renderSponsorBanner();
    }
  }

  global.EngineBridge = EngineBridge;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
