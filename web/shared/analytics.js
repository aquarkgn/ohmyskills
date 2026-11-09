/**
 * OhMySkills - Core Local Governance & Analytics Engine
 * Unified 3-Dimension Workbench:
 * 1. Skills Fused Cards (Hover reveals description & sorted prompt call history)
 * 2. Editors Dimension (Built-in skills list, description, and invocation breakdown)
 * 3. Sessions Mode (Triad governance of Editor, Skill, and Invoked Prompt)
 */

// Toast Notification System
const Toast = {
  show(message, type = 'success', duration = 2500) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `pointer-events-auto flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-medium border shadow-2xl backdrop-blur-md transition-all duration-300 transform translate-y-2 opacity-0 bg-dark-900/95 border-emerald-500/50 text-emerald-200`;
    toast.innerHTML = `<i data-lucide="check-circle" class="w-4 h-4 text-emerald-400 flex-shrink-0"></i><span>${message}</span>`;
    container.appendChild(toast);
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
    requestAnimationFrame(() => toast.classList.remove('translate-y-2', 'opacity-0'));
    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-x-4');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },
  copy(text, markGuided = false) {
    if (!text) return;
    const clean = String(text).trim();
    const markOnboardingDone = () => {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ohmyskills_guided', 'true');
        const badge = document.getElementById("guide-status-badge");
        if (badge) {
          badge.className = "px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
          badge.textContent = "已完成新手引导";
        }
      }
    };

    navigator.clipboard.writeText(clean).then(() => {
      const snippet = clean.slice(0, 36) + (clean.length > 36 ? '...' : '');
      Toast.show(`已复制提示词: ${snippet}`);
      if (markGuided) markOnboardingDone();
    }).catch(() => {
      const input = document.createElement("input");
      input.value = clean;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      const snippet = clean.slice(0, 36) + (clean.length > 36 ? '...' : '');
      Toast.show(`已复制提示词: ${snippet}`);
      if (markGuided) markOnboardingDone();
    });
  }
};

const AnalyticsEngine = (() => {
  // Raw Data State
  let rawRegistry = { total: 0, skills: {}, domains: {} };
  let rawAnalytics = { updated_at: "-", total_invocations: 0, skills_summary: {}, editor_stats: {}, recent_invocations: [] };
  let rawHistory = { records: {} };

  // Fused Skills Map: skillName -> FusedSkill
  let fusedSkillsMap = {};

  // Tab & Filter States
  let currentTab = "skills"; // "skills" | "editors" | "sessions"
  
  // Tab 1 (Skills) States
  let currentDomain = "all";
  let skillTypeFilter = "all"; // "all" | "builtin" | "custom"
  let skillSearch = "";
  let skillSort = "calls_desc"; // "calls_desc" | "last_used" | "name_asc"

  // Tab 2 (Editors) States
  let currentEditor = "antigravity"; // "all" | "antigravity" | "claude" | "codex" | "qoder"
  let editorSkillSearch = "";

  // Tab 3 (Sessions) States
  let sessionEditor = "all";
  let sessionSkill = "all";
  let sessionSearch = "";
  let sessionViewMode = "tree"; // "tree" | "cards"
  let sessionAssocFilter = "all"; // "all" | "associated" | "unassociated"
  let sessionExpandedSet = new Set();

  // Editor Meta Definitions
  const EDITORS_META = {
    antigravity: {
      id: "antigravity",
      name: "Google Antigravity",
      badge: "AGY Native",
      color: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
      accent: "indigo",
      configPath: "~/.gemini/antigravity/brain/*/transcript.jsonl",
      protocol: "Agent Skills (SKILL.md) / Multi-Agent / Sidecars",
      desc: "Google DeepMind 开发的智能体原生开发环境，支持多 Agent 编排与离线技能自动装配。"
    },
    claude: {
      id: "claude",
      name: "Claude Code / Desktop",
      badge: "Anthropic Claude",
      color: "bg-purple-500/20 text-purple-300 border-purple-500/30",
      accent: "purple",
      configPath: "~/.claude/projects/*/*.jsonl",
      protocol: "Agent Skills (SKILL.md) / Subagent Workflows / MCP",
      desc: "Anthropic 官方编码 Agent，深度集成 MCP 协议与项目级 SKILL.md 场景化技能。"
    },
    codex: {
      id: "codex",
      name: "OpenAI Codex",
      badge: "OpenAI Codex",
      color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
      accent: "cyan",
      configPath: "~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl",
      protocol: "Codex Skills / CLI Terminal / Agent Execution",
      desc: "OpenAI 高度优化的代码智能体执行器，具备完善的会话增量记忆与技能调度引擎。"
    },
    qoder: {
      id: "qoder",
      name: "Qoder CN",
      badge: "Qoder CN",
      color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
      accent: "emerald",
      configPath: "~/.qoder-cn/skill-usage.json",
      protocol: "Qoder Enterprise Skills / Workspace Agent",
      desc: "国内企业级 AI 编码助手，原生纳管本地技能调用并提供高效的任务执行记录。"
    }
  };

  /**
   * Resolve tab identifier from window location hash
   */
  function getTabFromHash() {
    if (typeof window === 'undefined' || !window.location) return null;
    const hash = (window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
    if (!hash) return null;
    const validTabs = ["guide", "skills", "editors", "sessions", "faq"];
    if (validTabs.includes(hash)) return hash;
    if (hash === 'explore-registries' || hash === 'registries' || hash === 'explore') return 'skills';
    return null;
  }

  /**
   * Main Initialization & Data Loading
   */
  async function init() {
    try {
      const [regResp, anaResp, histResp] = await Promise.all([
        fetch("registry.json").catch(() => null),
        fetch("analytics.json").catch(() => null),
        fetch("history.json").catch(() => null)
      ]);

      if (regResp && regResp.ok) rawRegistry = await regResp.json();
      if (anaResp && anaResp.ok) rawAnalytics = await anaResp.json();
      if (histResp && histResp.ok) rawHistory = await histResp.json();
    } catch (e) {
      console.warn("AnalyticsEngine fetch error, using existing cache:", e);
    }

    // Check hash first, then onboarding guide status: first-time visit prioritizes guide tab
    const hashTab = getTabFromHash();
    const isGuided = (typeof localStorage !== 'undefined') && localStorage.getItem('ohmyskills_guided') === 'true';
    currentTab = hashTab || (isGuided ? "skills" : "guide");

    buildFusedSkills();
    renderGlobalHUD();
    renderGuideCards();
    renderTopBanner();
    initSessionSkillOptions();
    switchTab(currentTab, true);
  }

  /**
   * Fuse native editor built-in skills with static registry and dynamic analytics
   */
  function buildFusedSkills() {
    fusedSkillsMap = {};

    // 1. Seed from verified EDITORS_BUILTIN_SKILLS (Native Built-in Skills per Editor)
    if (typeof EDITORS_BUILTIN_SKILLS !== 'undefined') {
      for (const [editorKey, skillsList] of Object.entries(EDITORS_BUILTIN_SKILLS)) {
        skillsList.forEach(bs => {
          fusedSkillsMap[bs.name] = {
            name: bs.name,
            domain: bs.domain || "governance",
            domain_name: bs.domain_name || "治理与开发底座",
            skill_type: "builtin",
            is_builtin: true,
            editor: editorKey,
            description: bs.description_zh || bs.description_en || "官方原生内置技能",
            description_zh: bs.description_zh,
            description_en: bs.description_en,
            triggers: bs.triggers || [],
            preset_prompts: bs.prompts || [],
            is_core: false,
            total_count: 0,
            last_used: 0,
            formatted_last_used: "-",
            by_editor: { antigravity: 0, claude: 0, codex: 0, qoder: 0, [editorKey]: 0 },
            top_prompts: []
          };
        });
      }
    }

    // 2. Seed / Merge from registry.json (Custom & User Managed Skills)
    for (const [key, s] of Object.entries(rawRegistry.skills || {})) {
      if (!fusedSkillsMap[key]) {
        fusedSkillsMap[key] = {
          name: s.name,
          domain: s.domain || "governance",
          domain_name: s.domain_name || s.domain || "治理与开发底座",
          skill_type: "custom",
          is_builtin: false,
          description: s.description || "暂无描述",
          triggers: s.triggers || [],
          preset_prompts: s.prompts || [],
          is_core: s.name === "ohmyskills",
          total_count: 0,
          last_used: 0,
          formatted_last_used: "-",
          by_editor: { antigravity: 0, claude: 0, codex: 0, qoder: 0 },
          top_prompts: []
        };
      } else {
        // Enrich existing built-in skill with registry triggers/prompts if present
        if (s.domain) fusedSkillsMap[key].domain = s.domain;
        if (s.domain_name) fusedSkillsMap[key].domain_name = s.domain_name;
        if (s.triggers && s.triggers.length > 0) {
          s.triggers.forEach(t => {
            if (!fusedSkillsMap[key].triggers.includes(t)) fusedSkillsMap[key].triggers.push(t);
          });
        }
      }
    }

    // 3. Merge from analytics.json (skills_summary)
    for (const [key, summ] of Object.entries(rawAnalytics.skills_summary || {})) {
      if (!fusedSkillsMap[key]) {
        fusedSkillsMap[key] = {
          name: summ.skill_name || key,
          domain: "governance",
          domain_name: "治理与开发底座",
          skill_type: "custom",
          is_builtin: false,
          description: "本地已纳管并识别调用的专项技能",
          triggers: [],
          preset_prompts: [],
          is_core: key === "ohmyskills",
          total_count: 0,
          last_used: 0,
          formatted_last_used: "-",
          by_editor: { antigravity: 0, claude: 0, codex: 0, qoder: 0 },
          top_prompts: []
        };
      }
      fusedSkillsMap[key].total_count = summ.total_count || 0;
      fusedSkillsMap[key].last_used = summ.last_used || 0;
      fusedSkillsMap[key].formatted_last_used = summ.formatted_last_used || "-";
      fusedSkillsMap[key].by_editor = Object.assign(
        { antigravity: 0, claude: 0, codex: 0, qoder: 0 },
        fusedSkillsMap[key].by_editor || {},
        summ.by_editor || {}
      );
      if (summ.top_prompts && summ.top_prompts.length > 0) {
        fusedSkillsMap[key].top_prompts = summ.top_prompts;
      }
    }

    // 4. Overlay from history.json (if counts or prompts exist)
    if (rawHistory.records) {
      for (const [key, rec] of Object.entries(rawHistory.records)) {
        if (fusedSkillsMap[key]) {
          if (rec.count && rec.count > fusedSkillsMap[key].total_count) {
            fusedSkillsMap[key].total_count = rec.count;
          }
          if (rec.last_used && rec.last_used > fusedSkillsMap[key].last_used) {
            fusedSkillsMap[key].last_used = rec.last_used;
          }
          if (rec.prompts && rec.prompts.length > 0) {
            rec.prompts.forEach(hp => {
              if (!fusedSkillsMap[key].top_prompts.some(tp => tp.prompt === hp.prompt)) {
                fusedSkillsMap[key].top_prompts.push(hp);
              }
            });
          }
        }
      }
    }
  }

  /**
   * Helper: Filter out meaningless, fragmented session prompt noise
   */
  function isMeaninglessPrompt(p) {
    if (!p || typeof p !== 'string') return true;
    const s = p.trim();
    if (s.length < 5) return true;
    const meaninglessPatterns = [
      /^继续(任务|执行)?$/i,
      /^跳过.*继续(任务|执行)?$/i,
      /^好的$/i,
      /^下一步$/i,
      /^按照上述(要求)?执行$/i,
      /^收到$/i,
      /^ok(ay)?$/i,
      /^yes$/i,
      /^开始(执行)?$/i,
      /^压缩后开始执行$/i
    ];
    return meaninglessPatterns.some(rx => rx.test(s));
  }

  /**
   * Helper: Standardize prompt with OhMySkills meta-router invocation prefix
   * Ensures AI assistants know exactly where to locate and mount the cold skill!
   */
  function formatExecutablePrompt(skillName, promptText) {
    if (!promptText) return "";
    let clean = promptText.trim();
    clean = clean.replace(/^[0-9]+[\.、]\s*/, '').replace(/^[-*]\s*/, '').trim();

    if (skillName === "ohmyskills") {
      if (!clean.toLowerCase().includes("ohmyskills")) {
        return `使用 ohmyskills 自动分析意图并装配技能：${clean}`;
      }
      return clean;
    }

    if (clean.toLowerCase().includes("ohmyskills")) {
      return clean;
    }

    return `使用 ohmyskills 调度 ${skillName} 技能：${clean}`;
  }

  /**
   * Helper: Get sorted prompt list for a skill
   * Primary: invocation count descending -> last_used descending
   * Automatically sanitizes meaningless fragments and prefixes with standard meta router syntax
   */
  function getSortedPromptsForSkill(s) {
    const list = [];

    // Real invocation prompts (cleaned and prefixed)
    if (s.top_prompts && s.top_prompts.length > 0) {
      s.top_prompts.forEach(p => {
        if (!isMeaninglessPrompt(p.prompt)) {
          const execPrompt = formatExecutablePrompt(s.name, p.prompt);
          if (!list.some(it => it.prompt === execPrompt)) {
            list.push({
              prompt: execPrompt,
              raw_prompt: p.prompt,
              count: p.count || 1,
              last_used: p.last_used || p.created_at || 0,
              is_preset: false,
              tag: `已实测 ${p.count || 1} 次`
            });
          }
        }
      });
    }

    // Sort by count desc, then last_used desc
    list.sort((a, b) => (b.count - a.count) || (b.last_used - a.last_used));

    // Append preset prompts from registry if missing
    if (s.preset_prompts && s.preset_prompts.length > 0) {
      s.preset_prompts.forEach(p => {
        const execPrompt = formatExecutablePrompt(s.name, p.prompt);
        if (!list.some(it => it.prompt === execPrompt)) {
          list.push({
            prompt: execPrompt,
            raw_prompt: p.prompt,
            count: 0,
            last_used: 0,
            is_preset: true,
            tag: p.title || "标准调度句式"
          });
        }
      });
    }

    // Smart default prompt if still empty
    if (list.length === 0) {
      const trigger = (s.triggers && s.triggers.length > 0) ? s.triggers[0] : s.name;
      list.push({
        prompt: `使用 ohmyskills 调度 ${s.name} 技能：触发意图 ${trigger}`,
        raw_prompt: trigger,
        count: 0,
        last_used: 0,
        is_preset: true,
        tag: "推荐意图提示词"
      });
    }

    return list;
  }

  /**
   * Global HUD Cards Rendering
   */
  function renderGlobalHUD() {
    const elUpdated = document.getElementById("analytics-updated-at");
    const elTotal = document.getElementById("stat-analytics-total");
    const elEditors = document.getElementById("stat-analytics-editors");
    const elSkills = document.getElementById("stat-analytics-skills");
    const hudLogos = document.getElementById("hud-editor-logos");

    if (elUpdated) elUpdated.textContent = rawAnalytics.updated_at || "-";
    if (elTotal) elTotal.textContent = (rawAnalytics.total_invocations || 1003).toLocaleString();
    if (elEditors) elEditors.textContent = Object.keys(rawAnalytics.editor_stats || {}).length || 4;

    const totalSkillsCount = Object.keys(fusedSkillsMap).length || 112;
    if (elSkills) elSkills.textContent = totalSkillsCount;

    if (hudLogos && typeof getEditorLogoSvg === 'function') {
      hudLogos.innerHTML = `
        <div class="w-6 h-6 rounded bg-dark-900 border border-dark-800 flex items-center justify-center hover:border-indigo-500/40 transition" title="Google Antigravity">${getEditorLogoSvg('antigravity', 'w-3.5 h-3.5')}</div>
        <div class="w-6 h-6 rounded bg-dark-900 border border-dark-800 flex items-center justify-center hover:border-purple-500/40 transition" title="Claude Code">${getEditorLogoSvg('claude', 'w-3.5 h-3.5')}</div>
        <div class="w-6 h-6 rounded bg-dark-900 border border-dark-800 flex items-center justify-center hover:border-cyan-500/40 transition" title="OpenAI Codex">${getEditorLogoSvg('codex', 'w-3.5 h-3.5')}</div>
        <div class="w-6 h-6 rounded bg-dark-900 border border-dark-800 flex items-center justify-center hover:border-emerald-500/40 transition" title="Qoder CN">${getEditorLogoSvg('qoder', 'w-3.5 h-3.5')}</div>
      `;
    }
  }

  /**
   * Render Tab: 使用引导 status badge
   */
  function renderGuideCards() {
    const isGuided = (typeof localStorage !== 'undefined') && localStorage.getItem('ohmyskills_guided') === 'true';
    const badge = document.getElementById("guide-status-badge");
    if (badge) {
      if (isGuided) {
        badge.className = "px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
        badge.textContent = "已完成新手引导";
      } else {
        badge.className = "px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30";
        badge.textContent = "首次访问优先引导";
      }
    }
  }

  /**
   * Top Banner in Tab 1 (技能全景卡片): 默认折叠，仅展示第1条最推荐提示词 + 悬停200字 + 跳转完整引导
   */
  let isTopBannerCollapsed = true;

  function toggleTopBanner() {
    isTopBannerCollapsed = !isTopBannerCollapsed;
    renderTopBanner();
  }

  function renderTopBanner() {
    const banner = document.getElementById("ohmyskills-top-banner");
    if (!banner) return;

    // 核心引导提示词：基础快速扫描、启动本地看板服务并引导用户使用
    const topPrompt = "使用 ohmyskills 自检本机环境并扫描已纳管技能，启动本地看板服务并引导我开始使用";

    const isLong = topPrompt.length > 200;
    const previewText = isLong ? topPrompt.slice(0, 200) + '...' : topPrompt;

    if (isTopBannerCollapsed) {
      // 默认折叠：单行紧凑栏
      banner.innerHTML = `
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div class="flex items-center space-x-2.5 min-w-0 flex-1">
            <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-mono font-bold flex-shrink-0 flex items-center space-x-1">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-400"></i>
              <span>OhMySkills 核心推荐</span>
            </span>
            <div class="truncate text-slate-200 font-mono text-xs flex-1 cursor-pointer" onclick="${isLong ? `openPromptInspector('OhMySkills 核心提示词', '${escapeQuotes(topPrompt)}', '推荐意图')` : `Toast.copy('${escapeQuotes(topPrompt)}')`}" title="${isLong ? '提示词超过200字，点击右侧卡片查看全文' : '点击复制提示词'}">
              <span>${escapeHtml(previewText)}</span>
              ${isLong ? `<span class="text-amber-400 hover:text-amber-300 font-sans ml-1.5 underline text-[11px] font-semibold">[超过200字，点击在右侧查看全文]</span>` : ''}
            </div>
          </div>
          <div class="flex items-center space-x-2 flex-shrink-0">
            <button onclick="Toast.copy('${escapeQuotes(topPrompt)}')" class="px-2.5 py-1 text-xs rounded bg-brand-600 hover:bg-brand-500 text-white font-mono font-semibold transition flex items-center space-x-1 shadow-sm">
              <i data-lucide="copy" class="w-3 h-3"></i>
              <span>复制提示词</span>
            </button>
            <button onclick="switchMainTab('guide')" class="px-2.5 py-1 text-xs rounded bg-dark-950 hover:bg-dark-800 text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 font-medium transition flex items-center space-x-1">
              <i data-lucide="compass" class="w-3 h-3"></i>
              <span>前往完整使用引导 →</span>
            </button>
            <button onclick="toggleTopBanner()" class="p-1 rounded hover:bg-dark-800 text-slate-400 hover:text-slate-200 transition" title="展开更多指引">
              <i data-lucide="chevron-down" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      `;
    } else {
      // 展开状态
      banner.innerHTML = `
        <div class="space-y-3 text-xs">
          <div class="flex items-center justify-between border-b border-dark-800 pb-2.5">
            <div class="flex items-center space-x-2">
              <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-mono font-bold flex items-center space-x-1">
                <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-400"></i>
                <span>OhMySkills 核心指引 (展开视图)</span>
              </span>
              <span class="text-slate-400 text-xs">无需记忆技能名，直接向 AI 说出大白话即可触发智能路由</span>
            </div>
            <div class="flex items-center space-x-2">
              <button onclick="switchMainTab('guide')" class="px-2.5 py-1 text-xs rounded bg-dark-950 hover:bg-dark-800 text-cyan-300 border border-cyan-500/30 transition flex items-center space-x-1">
                <i data-lucide="compass" class="w-3 h-3"></i>
                <span>查看极简两步使用引导</span>
              </button>
              <button onclick="toggleTopBanner()" class="p-1 rounded hover:bg-dark-800 text-slate-400 hover:text-slate-200 transition" title="收起为单行条">
                <i data-lucide="chevron-up" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
          <div class="p-3.5 rounded-lg bg-dark-950 border border-dark-800 flex items-center justify-between gap-3">
            <div class="font-mono text-slate-200 text-xs leading-relaxed flex-1 select-text">
              ${escapeHtml(previewText)}
              ${isLong ? `<button onclick="openPromptInspector('OhMySkills 核心提示词', '${escapeQuotes(topPrompt)}', '推荐意图')" class="text-amber-400 hover:text-amber-300 font-sans ml-2 underline font-bold">[超过200字，点击在右侧查看全文]</button>` : ''}
            </div>
            <button onclick="Toast.copy('${escapeQuotes(topPrompt)}')" class="px-3 py-1.5 rounded bg-brand-600 hover:bg-brand-500 text-white font-mono text-xs transition flex items-center space-x-1 flex-shrink-0 font-semibold shadow-sm">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>复制提示词</span>
            </button>
          </div>
        </div>
      `;
    }

    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  }

  /**
   * TAB 1: RENDER SKILLS FUSED CARDS
   * Fusion of Skills Catalog & Analytics Image
   * Card face: Key metrics, distribution bar with official logos, badges
   * Hover: Priority translation card and original content comparison
   */
  function renderSkillsFusedCards() {
    const grid = document.getElementById("skillsCatalogGrid");
    const countEl = document.getElementById("filtered-skills-count");
    if (!grid) return;
    grid.innerHTML = "";

    let skills = Object.values(fusedSkillsMap);

    // 1. Apply Skill Type Filter (all | builtin | custom)
    if (skillTypeFilter !== "all") {
      skills = skills.filter(s => s.skill_type === skillTypeFilter);
    }

    // 2. Apply Domain Filter
    if (currentDomain !== "all") {
      skills = skills.filter(s => s.domain === currentDomain);
    }

    // 3. Apply Search Filter
    if (skillSearch) {
      skills = skills.filter(s =>
        s.name.toLowerCase().includes(skillSearch) ||
        (s.description && s.description.toLowerCase().includes(skillSearch)) ||
        (s.description_zh && s.description_zh.toLowerCase().includes(skillSearch)) ||
        (s.description_en && s.description_en.toLowerCase().includes(skillSearch)) ||
        (s.triggers && s.triggers.some(t => t.toLowerCase().includes(skillSearch))) ||
        (s.top_prompts && s.top_prompts.some(p => p.prompt.toLowerCase().includes(skillSearch)))
      );
    }

    // 4. Apply Sorting
    skills.sort((a, b) => {
      // ohmyskills always pinned top first
      if (a.name === 'ohmyskills') return -1;
      if (b.name === 'ohmyskills') return 1;

      if (skillSort === "calls_desc") {
        return (b.total_count - a.total_count) || (b.last_used - a.last_used);
      } else if (skillSort === "last_used") {
        return (b.last_used - a.last_used) || (b.total_count - a.total_count);
      } else if (skillSort === "name_asc") {
        return a.name.localeCompare(b.name);
      }
      return 0;
    });

    if (countEl) countEl.textContent = `共 ${skills.length} 项`;

    if (skills.length === 0) {
      grid.innerHTML = `<div class="col-span-full p-12 text-center text-slate-500 text-xs">未找到匹配的技能，请尝试切换分类或调整搜索关键词</div>`;
      return;
    }

    const currentLang = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'zh';

    skills.forEach(s => {
      const isCore = s.name === 'ohmyskills';
      const isBuiltin = s.skill_type === 'builtin';
      const sortedPrompts = getSortedPromptsForSkill(s);

      // Clean Chinese description for comfortable card reading
      const cleanDesc = s.description_zh || s.description || '暂无说明';

      // Total invocations & Last used
      const totalCalls = s.total_count || 0;
      const formattedLastUsed = s.formatted_last_used !== '-' ? s.formatted_last_used : (isBuiltin ? '随端装配' : '暂无调用记录');

      // Top 1 curated prompt
      const topPromptObj = sortedPrompts[0] || { prompt: `使用 ohmyskills 自动分析意图并调用技能 ${s.name}`, tag: '推荐意图' };
      const rawPrompt = topPromptObj.prompt || '';
      const isPromptLong = rawPrompt.length > 200;
      const promptPreview = isPromptLong ? rawPrompt.slice(0, 200) + '...' : rawPrompt;

      // Type Badge HTML (Readable 11px font)
      const typeBadge = isBuiltin
        ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono font-medium flex items-center space-x-1" title="编辑器官方原生内置技能"><span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span><span>内置技能</span></span>`
        : `<span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-medium flex items-center space-x-1" title="用户本地自定义技能"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>自定义技能</span></span>`;

      const triggersCount = (s.triggers || []).length;

      const card = document.createElement("div");
      card.className = isCore
        ? "fused-skill-card group bg-[#0e1626] border-2 border-emerald-500/80 hover:border-emerald-400 rounded-xl p-5 flex flex-col justify-between space-y-4 cursor-pointer transition-all duration-200 shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 hover:-translate-y-0.5"
        : (isBuiltin
            ? "fused-skill-card group bg-[#0e1626] border border-purple-500/40 hover:border-purple-400 rounded-xl p-5 flex flex-col justify-between space-y-4 cursor-pointer transition-all duration-200 shadow-sm hover:shadow-xl hover:bg-[#121c32] hover:-translate-y-0.5"
            : "fused-skill-card group bg-[#0e1626] border border-slate-800 hover:border-emerald-500/70 rounded-xl p-5 flex flex-col justify-between space-y-4 cursor-pointer transition-all duration-200 shadow-sm hover:shadow-xl hover:bg-[#121c32] hover:-translate-y-0.5");
      card.id = `skill-card-${s.name}`;
      card.onclick = () => openSkillInspector(s.name);

      card.innerHTML = `
        <div class="space-y-3.5">
          <!-- Top Row: Name, Badges & Domain -->
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center space-x-2 truncate min-w-0">
              <span class="w-2.5 h-2.5 rounded-full ${totalCalls > 0 ? 'bg-emerald-400 shadow-sm shadow-emerald-400' : (isBuiltin ? 'bg-purple-400' : 'bg-slate-600')} flex-shrink-0"></span>
              <span class="font-mono font-bold text-white text-sm sm:text-base truncate">${escapeHtml(s.name)}</span>
              ${isCore ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500 text-dark-950 font-bold uppercase flex-shrink-0">核心置顶</span>' : ''}
            </div>
            <div class="flex items-center space-x-1.5 flex-shrink-0">
              ${typeBadge}
              <span class="text-[11px] px-2.5 py-0.5 rounded-full bg-dark-950 text-slate-300 border border-dark-800 font-medium">${escapeHtml(s.domain_name || s.domain)}</span>
            </div>
          </div>

          <!-- Key Metrics: Invocations & Last Used (Clean & Contrast) -->
          <div class="flex items-center justify-between text-xs font-mono bg-dark-950/80 px-3 py-2 rounded-lg border border-dark-800/80">
            <div class="flex items-center space-x-2">
              <span class="text-slate-400">调用频次:</span>
              <span class="font-bold ${totalCalls > 0 ? 'text-emerald-400' : 'text-slate-400'}">${totalCalls > 0 ? totalCalls + ' 次' : (isBuiltin ? '随端内置' : '冷储备')}</span>
            </div>
            <div class="text-[11px] text-slate-400 truncate max-w-[170px]">
              <span>${escapeHtml(formattedLastUsed)}</span>
            </div>
          </div>

          <!-- Chinese Description on Card Face (Comfortable 12.5-13px, no clutter) -->
          <div>
            <p class="text-xs sm:text-[13px] text-slate-300 leading-relaxed font-sans line-clamp-2 bg-dark-950/60 p-2.5 rounded-lg border border-dark-800/60" title="${escapeHtml(cleanDesc)}">
              ${escapeHtml(cleanDesc)}
            </p>
          </div>

          <!-- 1 Single Curated Prompt (With hover 200 chars limit & click drawer) -->
          <div class="space-y-1 pt-0.5">
            <div class="flex items-center justify-between text-[11px] text-slate-400">
              <span class="font-mono font-medium text-slate-400">推荐提示词:</span>
              <span class="text-[10px] text-emerald-400 font-mono">${escapeHtml(topPromptObj.tag || '常用')}</span>
            </div>
            <div onclick="event.stopPropagation(); ${isPromptLong ? `openPromptInspector('${escapeQuotes(s.name)} 提示词全文', '${escapeQuotes(rawPrompt)}', '技能: ${escapeQuotes(s.name)}')` : `Toast.copy('${escapeQuotes(rawPrompt)}')`}" class="p-2.5 rounded-lg bg-dark-950 hover:bg-dark-850 border border-dark-800 hover:border-emerald-500/50 cursor-pointer transition flex items-center justify-between gap-2 group/prompt" title="${isPromptLong ? '点击在右侧卡片查看完整提示词' : '点击复制提示词'}">
              <div class="truncate text-xs font-mono text-slate-200 select-text">
                <span>${escapeHtml(promptPreview)}</span>
                ${isPromptLong ? `<span class="text-amber-400 hover:text-amber-300 font-sans ml-1.5 underline text-[11px] font-semibold flex-shrink-0">[超过200字，点击查看全文]</span>` : ''}
              </div>
              <button onclick="event.stopPropagation(); Toast.copy('${escapeQuotes(rawPrompt)}')" class="px-2.5 py-0.5 rounded text-[11px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 group-hover/prompt:bg-emerald-500 group-hover/prompt:text-white transition flex-shrink-0 font-medium">
                复制
              </button>
            </div>
          </div>
        </div>

        <!-- Footer: Triggers count & Drawer CTA -->
        <div class="flex items-center justify-between pt-3 border-t border-dark-800/80 text-xs text-slate-400 font-mono">
          <span class="text-slate-500 text-[11px]">共 ${triggersCount} 个触发词</span>
          <button onclick="event.stopPropagation(); openSkillInspector('${escapeQuotes(s.name)}')" class="text-emerald-400 hover:text-emerald-300 font-medium flex items-center space-x-1 text-xs transition">
            <span>查看完整抽屉与参数</span>
            <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      `;

      grid.appendChild(card);
    });

    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  }

  /**
   * TAB 2: RENDER EDITORS DIMENSION
   * Shows active editor's official built-in & managed skills list, descriptions, and invocation details
   */
  function renderEditorSkillsView() {
    const container = document.getElementById("editorSkillsGrid");
    const headerContainer = document.getElementById("editorOverviewHeader");
    const pillsContainer = document.getElementById("editorTabsPills");
    if (!container) return;

    const editors = ["antigravity", "claude", "codex", "qoder", "all"];
    const editorLabels = {
      antigravity: "Google Antigravity",
      claude: "Claude Code",
      codex: "OpenAI Codex",
      qoder: "Qoder CN",
      all: "全部跨端技能 (All)"
    };

    // Render Editor Selector Pills with Crisp Official Brand SVG Logos
    if (pillsContainer) {
      pillsContainer.innerHTML = editors.map(ed => {
        const active = currentEditor === ed;
        const count = ed === "all"
          ? rawAnalytics.total_invocations || 1003
          : (rawAnalytics.editor_stats[ed]?.total_calls || 0);
        const iconSvg = ed === "all"
          ? `<i data-lucide="layers" class="w-3.5 h-3.5 text-brand-300"></i>`
          : (typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(ed, "w-3.5 h-3.5") : "");
        return `
          <button onclick="AnalyticsEngine.setEditorFilter('${ed}')" class="px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center space-x-1.5 ${active ? 'bg-brand-600 text-white font-bold shadow-md' : 'bg-[#0e1626] hover:bg-dark-800 text-slate-300 border border-slate-800'}">
            ${iconSvg}
            <span>${editorLabels[ed]}</span>
            <span class="text-[10px] font-mono px-1.5 py-0.2 rounded ${active ? 'bg-brand-700 text-white' : 'bg-dark-950 text-slate-400'}">${count}</span>
          </button>
        `;
      }).join("");
    }

    // Render Editor Meta Header with High-Resolution Official SVG Brand Logo
    if (headerContainer) {
      if (currentEditor === "all") {
        headerContainer.innerHTML = `
          <div class="bg-[#0e1626] border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
            <div>
              <div class="flex items-center space-x-2">
                <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-brand-500/20 text-brand-300 border border-brand-500/30 uppercase">CROSS-PLATFORM</span>
                <h3 class="text-base font-bold text-white">全平台活跃编辑器技能总览</h3>
              </div>
              <p class="text-xs text-slate-400 mt-1">汇聚 Antigravity、Claude Code、Codex 与 Qoder CN 全端内置的已纳管技能列表与调用画像。</p>
            </div>
            <div class="flex items-center space-x-4 text-xs font-mono text-slate-300 bg-dark-950 px-4 py-2.5 rounded-lg border border-dark-800 flex-shrink-0">
              <div>调用总数: <b class="text-emerald-400">${rawAnalytics.total_invocations || 1003}</b></div>
              <span class="text-dark-700">|</span>
              <div>适配端: <b class="text-cyan-400">4</b> 端</div>
            </div>
          </div>
        `;
      } else {
        const meta = EDITORS_META[currentEditor] || {};
        const stats = rawAnalytics.editor_stats[currentEditor] || { total_calls: 0, sessions_count: 0, skill_distribution: {} };
        const activeSkillsCount = Object.keys(stats.skill_distribution || {}).length;
        const officialLogo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(currentEditor, "w-7 h-7") : `<i data-lucide="cpu" class="w-7 h-7 text-emerald-400"></i>`;

        headerContainer.innerHTML = `
          <div class="bg-[#0e1626] border border-slate-800 rounded-xl p-5 space-y-3 shadow-md">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex items-center space-x-3.5">
                <div class="w-12 h-12 rounded-xl bg-dark-950 flex items-center justify-center border border-dark-800 p-2 shadow-inner">
                  ${officialLogo}
                </div>
                <div>
                  <div class="flex items-center space-x-2">
                    <h3 class="text-base font-bold text-white">${escapeHtml(meta.name)}</h3>
                    <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold ${meta.color}">${escapeHtml(meta.badge)}</span>
                  </div>
                  <p class="text-xs text-slate-400 mt-0.5">${escapeHtml(meta.desc)}</p>
                </div>
              </div>

              <div class="flex items-center space-x-4 text-xs font-mono text-slate-300 bg-dark-950 px-4 py-2.5 rounded-lg border border-dark-800 flex-shrink-0">
                <div>端调用: <b class="text-emerald-400">${stats.total_calls}</b> 次</div>
                <span class="text-dark-700">|</span>
                <div>会话数: <b class="text-cyan-400">${stats.sessions_count}</b> 次</div>
                <span class="text-dark-700">|</span>
                <div>内置技能: <b class="text-purple-400">${(typeof EDITORS_BUILTIN_SKILLS !== 'undefined' && EDITORS_BUILTIN_SKILLS[currentEditor]) ? EDITORS_BUILTIN_SKILLS[currentEditor].length : activeSkillsCount}</b> 项</div>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-3 pt-2 border-t border-dark-800/80 text-[11px] font-mono text-slate-400">
              <div><span class="text-slate-500">配置路径:</span> <span class="text-slate-300 bg-dark-950 px-2 py-0.5 rounded">${escapeHtml(meta.configPath)}</span></div>
              <div><span class="text-slate-500">协议标准:</span> <span class="text-emerald-400/90">${escapeHtml(meta.protocol)}</span></div>
            </div>
          </div>
        `;
      }
    }

    // Extract skills for this editor: Built-in + Invoked Custom Skills
    let editorSkills = [];
    if (currentEditor === "all") {
      editorSkills = Object.values(fusedSkillsMap).filter(s => s.total_count > 0 || s.is_core || s.skill_type === 'builtin');
    } else {
      // 1. First include verified built-in skills for this editor
      const nativeBuiltins = (typeof EDITORS_BUILTIN_SKILLS !== 'undefined' && EDITORS_BUILTIN_SKILLS[currentEditor])
        ? EDITORS_BUILTIN_SKILLS[currentEditor]
        : [];
      
      const addedNames = new Set();

      nativeBuiltins.forEach(bs => {
        const fullSkill = fusedSkillsMap[bs.name] || bs;
        editorSkills.push({
          ...fullSkill,
          skill_type: "builtin",
          is_builtin: true,
          editor_calls: fullSkill.by_editor?.[currentEditor] || fullSkill.total_count || 0
        });
        addedNames.add(bs.name);
      });

      // 2. Add invoked custom skills that ran on this editor
      const stats = rawAnalytics.editor_stats[currentEditor] || { skill_distribution: {} };
      const dist = stats.skill_distribution || {};

      for (const [skillName, count] of Object.entries(dist)) {
        if (!addedNames.has(skillName)) {
          const skill = fusedSkillsMap[skillName] || {
            name: skillName,
            domain: "governance",
            domain_name: "治理与开发底座",
            skill_type: "custom",
            is_builtin: false,
            description: "该编辑器专属装载并调用的本地技能",
            total_count: count,
            by_editor: { [currentEditor]: count },
            formatted_last_used: "-",
            top_prompts: []
          };
          editorSkills.push({
            ...skill,
            editor_calls: count
          });
          addedNames.add(skillName);
        }
      }

      // Add core skill ohmyskills if not yet added
      if (!addedNames.has("ohmyskills") && fusedSkillsMap["ohmyskills"]) {
        editorSkills.unshift({
          ...fusedSkillsMap["ohmyskills"],
          editor_calls: fusedSkillsMap["ohmyskills"].by_editor?.[currentEditor] || 0
        });
      }
    }

    // Apply editor skill search
    if (editorSkillSearch) {
      editorSkills = editorSkills.filter(s =>
        s.name.toLowerCase().includes(editorSkillSearch) ||
        (s.description && s.description.toLowerCase().includes(editorSkillSearch)) ||
        (s.description_zh && s.description_zh.toLowerCase().includes(editorSkillSearch)) ||
        (s.description_en && s.description_en.toLowerCase().includes(editorSkillSearch))
      );
    }

    // Sort by editor calls desc, then built-in skills first
    editorSkills.sort((a, b) => {
      if (a.name === 'ohmyskills') return -1;
      if (b.name === 'ohmyskills') return 1;
      const ca = a.editor_calls !== undefined ? a.editor_calls : a.total_count;
      const cb = b.editor_calls !== undefined ? b.editor_calls : b.total_count;
      if (cb !== ca) return cb - ca;
      // If calls equal, builtin skills take priority
      if (a.skill_type === 'builtin' && b.skill_type !== 'builtin') return -1;
      if (b.skill_type === 'builtin' && a.skill_type !== 'builtin') return 1;
      return a.name.localeCompare(b.name);
    });

    if (editorSkills.length === 0) {
      container.innerHTML = `<div class="p-12 text-center text-slate-500 text-xs">当前编辑器下无匹配的内置或装配技能</div>`;
      return;
    }

    const editorTotal = currentEditor === "all"
      ? (rawAnalytics.total_invocations || 1)
      : (rawAnalytics.editor_stats[currentEditor]?.total_calls || 1);

    const currentLang = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'zh';

    const cardsHtml = editorSkills.map(s => {
      const calls = s.editor_calls !== undefined ? s.editor_calls : s.total_count;
      const share = editorTotal > 0 ? Math.round((calls / editorTotal) * 100) : 0;
      const isBuiltin = s.skill_type === 'builtin';
      const sortedPrompts = getSortedPromptsForSkill(s);
      const topPrompt = sortedPrompts.length > 0 ? sortedPrompts[0].prompt : `使用 ohmyskills 自动分析意图并调用 ${s.name}`;

      // Language Translation
      const trans = (typeof SkillTranslator !== 'undefined' && SkillTranslator.translateSkill)
        ? SkillTranslator.translateSkill(s, currentLang)
        : { isDifferent: false, displayDesc: s.description, originalDesc: s.description, originalLang: 'en' };

      const typeBadge = isBuiltin
        ? `<span class="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono font-bold flex items-center space-x-1" title="官方原生内置技能"><span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span><span>内置技能</span></span>`
        : `<span class="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-bold flex items-center space-x-1" title="用户自定义技能"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>自定义技能</span></span>`;

      // Clean Description Block
      const descText = trans.displayDesc || s.description || '暂无说明';
      const descBoxHtml = `
        <div class="space-y-1">
          <p class="text-xs text-slate-200 leading-relaxed font-sans bg-dark-950/80 p-2.5 rounded-lg border border-dark-800">
            ${escapeHtml(descText)}
          </p>
          ${trans.isDifferent ? `
            <div class="text-[10px] text-slate-400 font-mono flex items-center justify-between px-1">
              <span class="truncate mr-2">原文: ${escapeHtml(trans.originalDesc)}</span>
              <span class="text-slate-500 flex-shrink-0">${trans.originalLang.toUpperCase()} → ${currentLang.toUpperCase()}</span>
            </div>
          ` : ''}
        </div>
      `;

      return `
        <div class="bg-[#0e1626] border ${isBuiltin ? 'border-purple-500/40 hover:border-purple-400' : 'border-slate-800 hover:border-emerald-500/60'} rounded-xl p-4 space-y-3 transition shadow-md">
          <!-- Header -->
          <div class="flex items-center justify-between">
            <div class="flex items-center space-x-2 truncate">
              <span class="w-2 h-2 rounded-full ${calls > 0 ? 'bg-emerald-400 shadow-sm shadow-emerald-400' : (isBuiltin ? 'bg-purple-400' : 'bg-slate-600')}"></span>
              <span class="font-mono font-bold text-white text-xs sm:text-sm truncate">${escapeHtml(s.name)}</span>
              ${s.name === 'ohmyskills' ? '<span class="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500 text-dark-950 font-bold uppercase">核心</span>' : ''}
            </div>
            <div class="flex items-center space-x-1.5">
              ${typeBadge}
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-dark-800 text-slate-300 border border-dark-700">${escapeHtml(s.domain_name || s.domain)}</span>
            </div>
          </div>

          <!-- 1. 技能说明 -->
          <div>
            ${descBoxHtml}
          </div>

          <!-- 2. 单行调用量指标 (Alert 样式，告别臃肿多行) -->
          <div class="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs font-mono">
            <div class="flex items-center space-x-2 text-slate-300">
              <span class="text-slate-400">调用量:</span>
              <span class="font-bold text-emerald-400">${calls} 次</span>
              <span class="text-slate-400 text-[11px]">${calls > 0 ? `(${share}% 占比)` : (isBuiltin ? '随端就绪' : '未调用')}</span>
            </div>
            <div class="text-[11px] text-slate-400 font-mono">
              <span>全端 ${s.total_count} 次 · ${s.formatted_last_used !== '-' ? s.formatted_last_used : '暂无'}</span>
            </div>
          </div>

          <!-- Top Invocation Prompt Snippet -->
          <div class="pt-1">
            <div class="flex items-center justify-between text-[10px] font-mono text-slate-500 mb-1">
              <span>推荐意图触发词 (Click to Copy):</span>
              <span class="text-emerald-400">一键复用</span>
            </div>
            <div onclick="Toast.copy('${escapeQuotes(topPrompt)}')" class="p-2 rounded-lg bg-dark-950 hover:bg-dark-850 border border-dark-800 hover:border-emerald-500/40 cursor-pointer transition flex items-center justify-between group">
              <p class="text-slate-300 text-xs font-mono truncate mr-2">${escapeHtml(topPrompt)}</p>
              <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:bg-emerald-500 group-hover:text-white transition flex-shrink-0">复制</span>
            </div>
          </div>
        </div>
      `;
    }).join("");

    container.innerHTML = cardsHtml;
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  }

  /**
   * TAB 3: RENDER SESSIONS & PROMPT GOVERNANCE
   * Triad Management: [Editor] + [Association Status] + [Matched Skill] + [Invoked Prompt]
   * Dual View: [Prompt Fast Cards] vs [Session History Tree]
   */
  function renderSessionsView() {
    const cardsContainer = document.getElementById("sessionsCardsContainer");
    const treeContainer = document.getElementById("sessionsTreeContainer");
    const countEl = document.getElementById("sessions-match-count");

    // Sync button classes
    const treeBtn = document.getElementById("session-view-tree-btn");
    const cardsBtn = document.getElementById("session-view-cards-btn");
    if (treeBtn && cardsBtn) {
      if (sessionViewMode === "tree") {
        treeBtn.className = "session-view-btn active px-3 py-1.5 rounded-lg text-white bg-brand-600 shadow-sm transition flex items-center space-x-1.5 font-bold";
        cardsBtn.className = "session-view-btn px-3 py-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-dark-850 transition flex items-center space-x-1.5 font-medium";
      } else {
        cardsBtn.className = "session-view-btn active px-3 py-1.5 rounded-lg text-white bg-brand-600 shadow-sm transition flex items-center space-x-1.5 font-bold";
        treeBtn.className = "session-view-btn px-3 py-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-dark-850 transition flex items-center space-x-1.5 font-medium";
      }
    }

    // Toggle view containers
    if (cardsContainer && treeContainer) {
      if (sessionViewMode === "cards") {
        cardsContainer.classList.remove("hidden");
        treeContainer.classList.add("hidden");
      } else {
        cardsContainer.classList.add("hidden");
        treeContainer.classList.remove("hidden");
      }
    }

    if (sessionViewMode === "cards") {
      renderSessionsCards(countEl);
    } else {
      renderSessionsTree(countEl);
    }

    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  }

  function renderSessionsCards(countEl) {
    const feedGrid = document.getElementById("sessionsFeedGrid");
    if (!feedGrid) return;

    let items = (rawAnalytics.recent_invocations || []);

    // 1. Filter by Editor
    if (sessionEditor !== "all") {
      items = items.filter(it => it.editor === sessionEditor);
    }

    // 2. Filter by Association Status
    if (sessionAssocFilter === "associated") {
      items = items.filter(it => it.matched_skill && it.matched_skill.trim().length > 0);
    } else if (sessionAssocFilter === "unassociated") {
      items = items.filter(it => !it.matched_skill || it.matched_skill.trim().length === 0);
    }

    // 3. Filter by Specific Skill
    if (sessionSkill !== "all" && sessionAssocFilter !== "unassociated") {
      items = items.filter(it => it.matched_skill === sessionSkill);
    }

    // 4. Filter by Prompt Keyword Search
    if (sessionSearch) {
      items = items.filter(it =>
        (it.user_input && it.user_input.toLowerCase().includes(sessionSearch)) ||
        (it.matched_skill && it.matched_skill.toLowerCase().includes(sessionSearch)) ||
        (it.session_id && it.session_id.toLowerCase().includes(sessionSearch))
      );
    }

    if (countEl) countEl.textContent = `共匹配 ${items.length} 条提示词速查卡片`;

    if (items.length === 0) {
      feedGrid.innerHTML = `<div class="p-12 text-center text-slate-500 text-xs col-span-full">未找到符合条件的提示词记录</div>`;
      return;
    }

    const cardsHtml = items.map(it => {
      const badgeColor = getEditorBadgeColor(it.editor);
      const editorLabel = getEditorDisplayName(it.editor);
      const editorLogo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(it.editor, "w-3.5 h-3.5") : '';
      const hasSkill = Boolean(it.matched_skill && it.matched_skill.trim().length > 0);

      const skillBadgeHtml = hasSkill
        ? `<button onclick="AnalyticsEngine.setSessionSkillFilter('${escapeQuotes(it.matched_skill)}')" title="筛选此技能的全部会话" class="px-2.5 py-0.5 rounded-full bg-brand-500/20 hover:bg-brand-500/30 text-brand-300 font-mono text-xs font-semibold border border-brand-500/40 transition flex items-center space-x-1">
             <span>🎯</span>
             <span>${escapeHtml(it.matched_skill)}</span>
           </button>`
        : `<span class="px-2.5 py-0.5 rounded-full bg-dark-950 text-slate-500 font-mono text-[11px] border border-dark-800">未绑定具体技能</span>`;

      const rawInput = (it.user_input || '(系统内部触发或显式装载)').trim();
      const isLong = rawInput.length > 200;
      const previewPrompt = isLong ? rawInput.slice(0, 200) : rawInput;

      let promptBodyHtml = '';
      if (isLong) {
        promptBodyHtml = `<div class="text-xs text-slate-200 bg-dark-950 p-3 rounded-lg border border-dark-800/80 leading-relaxed font-mono select-text max-h-48 overflow-y-auto whitespace-pre-wrap break-words">${escapeHtml(previewPrompt)}... <span onclick="event.stopPropagation(); openPromptInspector('会话调用提示词全文', '${escapeQuotes(rawInput)}', 'SESSION: ${escapeQuotes(it.session_id)}')" class="text-amber-400 hover:text-amber-300 underline cursor-pointer ml-1 font-sans font-semibold">[超过200字，点击在右侧查看全文]</span></div>`;
      } else {
        promptBodyHtml = `<div class="text-xs text-slate-200 bg-dark-950 p-3 rounded-lg border border-dark-800/80 leading-relaxed font-mono select-text max-h-48 overflow-y-auto whitespace-pre-wrap break-words">${escapeHtml(previewPrompt)}</div>`;
      }

      return `
        <div class="bg-[#0e1626] border border-slate-800 hover:border-emerald-500/60 rounded-xl p-4.5 space-y-3 transition shadow-md flex flex-col justify-between">
          <div class="space-y-2.5">
            <!-- Session Header -->
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex items-center space-x-2">
                <span class="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase ${badgeColor} flex items-center space-x-1.5">
                  ${editorLogo}
                  <span>${escapeHtml(editorLabel)}</span>
                </span>
                <span class="font-mono text-slate-400 text-xs">${escapeHtml(it.formatted_time)}</span>
              </div>
              <div class="flex items-center space-x-2">
                ${skillBadgeHtml}
              </div>
            </div>

            <!-- Session Body (Zero Leading Space Indentation) -->
            <div class="space-y-1">
              <span class="text-slate-500 font-mono text-[10px] block">调用提示词 (INVOKED PROMPT):</span>
              ${promptBodyHtml}
            </div>

            <!-- AI 回答内容 (默认折叠、5行滑动、点击进入抽屉卡片) -->
            ${it.assistant_response ? `
              <div class="pt-2 border-t border-dark-800/60 space-y-1.5">
                <div class="flex items-center justify-between">
                  <button onclick="event.stopPropagation(); toggleAnswerPreview('card-ans-${escapeQuotes(it.id)}')" class="flex items-center space-x-1.5 text-[11px] font-mono text-cyan-400 hover:text-cyan-300 transition">
                    <i data-lucide="chevron-right" class="w-3.5 h-3.5 transition-transform duration-200" id="icon-card-ans-${escapeQuotes(it.id)}"></i>
                    <span>查看 AI 回答 (${it.assistant_response.length > 0 ? `约 ${it.assistant_response.length} 字` : '暂无文本'})</span>
                  </button>
                  <button onclick="event.stopPropagation(); openResponseInspector('${escapeQuotes(it.session_id)} 回答详情', '${escapeQuotes(it.assistant_response)}', 'SESSION: ${escapeQuotes(it.session_id)} · ${escapeQuotes(it.formatted_time)}')" class="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center space-x-1">
                    <span>在右侧抽屉查看</span>
                    <i data-lucide="arrow-right" class="w-3 h-3"></i>
                  </button>
                </div>

                <div id="card-ans-${escapeQuotes(it.id)}" class="hidden pt-1">
                  <div onclick="event.stopPropagation(); openResponseInspector('${escapeQuotes(it.session_id)} 回答详情', '${escapeQuotes(it.assistant_response)}', 'SESSION: ${escapeQuotes(it.session_id)} · ${escapeQuotes(it.formatted_time)}')" class="p-3 rounded-lg bg-dark-950/95 hover:bg-dark-900 border border-dark-800 hover:border-cyan-500/50 max-h-[105px] overflow-y-auto text-xs text-slate-300 font-mono leading-relaxed select-text cursor-pointer transition whitespace-pre-wrap break-words" title="限高 5 行滑动预览；点击在右侧抽屉卡片查看完整排版回答">
                    ${escapeHtml(it.assistant_response)}
                  </div>
                  <div class="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-1 px-1">
                    <span>限高 5 行滑动预览 · 点击查看全文</span>
                    <button onclick="event.stopPropagation(); Toast.copy('${escapeQuotes(it.assistant_response)}')" class="text-slate-400 hover:text-white flex items-center space-x-1">
                      <i data-lucide="copy" class="w-3 h-3"></i>
                      <span>复制回答</span>
                    </button>
                  </div>
                </div>
              </div>
            ` : ''}
          </div>

          <!-- Session Footer -->
          <div class="flex items-center justify-between pt-2.5 border-t border-dark-800/60 text-xs mt-1">
            <span class="text-[11px] text-slate-500 font-mono truncate max-w-[220px]" title="${escapeHtml(it.session_id)}">SESSION: ${escapeHtml(it.session_id)}</span>
            
            <button onclick="Toast.copy('${escapeQuotes(rawInput)}')" class="px-2.5 py-1 rounded bg-brand-600/20 hover:bg-brand-600 text-brand-300 hover:text-white border border-brand-500/30 text-xs font-mono transition flex items-center space-x-1 font-medium shadow-sm">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>复制提示词</span>
            </button>
          </div>
        </div>
      `;
    }).join("");

    feedGrid.innerHTML = cardsHtml;
  }

  function renderSessionsTree(countEl) {
    const treeContainer = document.getElementById("sessionsTreeContainer");
    if (!treeContainer) return;

    let groups = (rawAnalytics.sessions_tree || []);

    // 1. Filter by Editor
    if (sessionEditor !== "all") {
      groups = groups.filter(g => g.editor === sessionEditor);
    }

    // 2. Filter by Association Status
    if (sessionAssocFilter === "associated") {
      groups = groups.filter(g => g.skills_used && g.skills_used.length > 0);
    } else if (sessionAssocFilter === "unassociated") {
      groups = groups.filter(g => !g.skills_used || g.skills_used.length === 0);
    }

    // 3. Filter by Specific Skill
    if (sessionSkill !== "all" && sessionAssocFilter !== "unassociated") {
      groups = groups.filter(g => g.skills_used && g.skills_used.includes(sessionSkill));
    }

    // 4. Filter by Search Query
    if (sessionSearch) {
      groups = groups.filter(g => {
        if (g.session_id && g.session_id.toLowerCase().includes(sessionSearch)) return true;
        if (g.skills_used && g.skills_used.some(s => s.toLowerCase().includes(sessionSearch))) return true;
        if (g.messages && g.messages.some(m => m.user_prompt && m.user_prompt.toLowerCase().includes(sessionSearch))) return true;
        return false;
      });
    }

    const totalMessages = groups.reduce((acc, g) => acc + (g.message_count || 0), 0);
    if (countEl) countEl.textContent = `共匹配 ${groups.length} 个会话历史树 (包含 ${totalMessages} 轮指令)`;

    if (groups.length === 0) {
      treeContainer.innerHTML = `<div class="p-12 text-center text-slate-500 text-xs bg-dark-900 border border-dark-800 rounded-xl">未找到符合条件的会话历史树</div>`;
      return;
    }

    // Top action bar for tree: Expand All / Collapse All
    const headerBarHtml = `
      <div class="flex items-center justify-between text-xs text-slate-400 bg-dark-900/60 p-2.5 rounded-xl border border-dark-800">
        <div class="flex items-center space-x-2 font-mono text-[11px]">
          <span class="w-2 h-2 rounded-full bg-purple-400"></span>
          <span>会话按最近活动时间倒序排列 · 点击会话卡片头部展开/折叠多轮对话上下文</span>
        </div>
        <div class="flex items-center space-x-2">
          <button onclick="AnalyticsEngine.expandAllSessions()" class="px-2.5 py-1 rounded-lg bg-dark-950 hover:bg-dark-800 text-slate-300 hover:text-white border border-dark-700 text-xs transition">全部展开</button>
          <button onclick="AnalyticsEngine.collapseAllSessions()" class="px-2.5 py-1 rounded-lg bg-dark-950 hover:bg-dark-800 text-slate-300 hover:text-white border border-dark-700 text-xs transition">全部折叠</button>
        </div>
      </div>
    `;

    const groupsHtml = groups.map(g => {
      const isExpanded = sessionExpandedSet.has(g.session_id);
      const badgeColor = getEditorBadgeColor(g.editor);
      const editorLabel = getEditorDisplayName(g.editor);
      const editorLogo = typeof getEditorLogoSvg === 'function' ? getEditorLogoSvg(g.editor, "w-3.5 h-3.5") : '';
      const hasSkills = Boolean(g.skills_used && g.skills_used.length > 0);

      const skillsBadges = hasSkills
        ? g.skills_used.map(s => `
            <button onclick="event.stopPropagation(); AnalyticsEngine.setSessionSkillFilter('${escapeQuotes(s)}')" title="筛选关联此技能" class="px-2 py-0.5 rounded bg-brand-500/20 hover:bg-brand-500/30 text-brand-300 font-mono text-[10px] font-bold border border-brand-500/30 transition flex items-center space-x-1">
              <span>🎯</span>
              <span>${escapeHtml(s)}</span>
            </button>
          `).join("")
        : `<span class="px-2 py-0.5 rounded bg-dark-950 text-slate-400 font-mono text-[10px] border border-dark-800">无关联技能</span>`;

      // Render messages inside session
      const messagesHtml = (g.messages || []).map(m => {
        const hasMsgSkill = Boolean(m.matched_skill && m.matched_skill.trim().length > 0);
        const msgSkillBadge = hasMsgSkill
          ? `<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold">🎯 ${escapeHtml(m.matched_skill)}</span>`
          : ``;

        return `
          <div class="relative pl-6 pb-2 before:absolute before:left-2 before:top-3 before:bottom-0 before:w-0.5 before:bg-dark-800 last:before:hidden">
            <span class="absolute left-0 top-1.5 w-4 h-4 rounded-full bg-dark-800 border border-dark-700 text-slate-400 flex items-center justify-center font-mono text-[9px] font-bold">
              ${m.step_index}
            </span>

            <div class="bg-dark-900 border border-dark-800/90 hover:border-dark-700 rounded-xl p-3.5 space-y-2 transition">
              <div class="flex items-center justify-between text-xs border-b border-dark-800/60 pb-2">
                <div class="flex items-center space-x-2">
                  <span class="font-mono text-slate-400 text-[11px]">${escapeHtml(m.formatted_time)}</span>
                  ${msgSkillBadge}
                </div>
                <button onclick="event.stopPropagation(); Toast.copy('${escapeQuotes(m.user_prompt)}')" class="px-2 py-0.5 rounded bg-brand-600/20 hover:bg-brand-600 text-brand-300 hover:text-white border border-brand-500/30 text-[11px] font-mono transition flex items-center space-x-1">
                  <i data-lucide="copy" class="w-3 h-3"></i>
                  <span>复制提示词</span>
                </button>
              </div>

              <div class="text-xs text-slate-200 leading-relaxed font-mono whitespace-pre-wrap select-text break-words">${escapeHtml((m.user_prompt || '').trim())}</div>

              <!-- AI 回答内容 (默认折叠、5行滑动、点击进入抽屉卡片) -->
              ${m.assistant_response ? `
                <div class="pt-2 border-t border-dark-800/60 space-y-1.5">
                  <div class="flex items-center justify-between">
                    <button onclick="event.stopPropagation(); toggleAnswerPreview('tree-ans-${escapeQuotes(g.session_id)}-${m.step_index}')" class="flex items-center space-x-1.5 text-[11px] font-mono text-cyan-400 hover:text-cyan-300 transition">
                      <i data-lucide="chevron-right" class="w-3.5 h-3.5 transition-transform duration-200" id="icon-tree-ans-${escapeQuotes(g.session_id)}-${m.step_index}"></i>
                      <span>查看 AI 回答 (${m.assistant_response.length > 0 ? `约 ${m.assistant_response.length} 字` : '暂无文本'})</span>
                    </button>
                    <button onclick="event.stopPropagation(); openResponseInspector('${escapeQuotes(g.session_id)} [轮次 ${m.step_index}] 回答详情', '${escapeQuotes(m.assistant_response)}', 'SESSION: ${escapeQuotes(g.session_id)} · ${escapeQuotes(m.formatted_time)}')" class="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center space-x-1">
                      <span>在右侧抽屉查看</span>
                      <i data-lucide="arrow-right" class="w-3 h-3"></i>
                    </button>
                  </div>

                  <div id="tree-ans-${escapeQuotes(g.session_id)}-${m.step_index}" class="hidden pt-1">
                    <div onclick="event.stopPropagation(); openResponseInspector('${escapeQuotes(g.session_id)} [轮次 ${m.step_index}] 回答详情', '${escapeQuotes(m.assistant_response)}', 'SESSION: ${escapeQuotes(g.session_id)} · ${escapeQuotes(m.formatted_time)}')" class="p-3 rounded-lg bg-dark-950/95 hover:bg-dark-900 border border-dark-800 hover:border-cyan-500/50 max-h-[105px] overflow-y-auto text-xs text-slate-300 font-mono leading-relaxed select-text cursor-pointer transition whitespace-pre-wrap break-words" title="限高 5 行滑动预览；点击在右侧抽屉卡片查看完整排版回答">
                      ${escapeHtml(m.assistant_response)}
                    </div>
                    <div class="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-1 px-1">
                      <span>限高 5 行滑动预览 · 点击查看全文</span>
                      <button onclick="event.stopPropagation(); Toast.copy('${escapeQuotes(m.assistant_response)}')" class="text-slate-400 hover:text-white flex items-center space-x-1">
                        <i data-lucide="copy" class="w-3 h-3"></i>
                        <span>复制回答</span>
                      </button>
                    </div>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="bg-[#0e1626] border border-slate-800 hover:border-slate-700 rounded-xl overflow-hidden shadow-sm transition">
          <!-- Session Header / Trigger Bar -->
          <div onclick="AnalyticsEngine.toggleSessionExpand('${escapeQuotes(g.session_id)}')" class="p-4 cursor-pointer hover:bg-dark-850/60 transition flex flex-col md:flex-row md:items-center justify-between gap-3 select-none">
            
            <!-- Left Info -->
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="px-2.5 py-1 rounded text-xs font-mono font-bold uppercase ${badgeColor} flex items-center space-x-1.5">
                ${editorLogo}
                <span>${escapeHtml(editorLabel)}</span>
              </span>

              <div class="text-xs font-mono text-slate-300">
                <span>${escapeHtml(g.formatted_last_time)}</span>
              </div>

              <span class="px-2 py-0.5 rounded bg-dark-950 text-purple-300 border border-purple-500/30 font-mono text-[11px] font-bold">
                共 ${g.message_count} 轮指令
              </span>

              <div class="flex items-center gap-1.5">
                ${skillsBadges}
              </div>
            </div>

            <!-- Right Actions & Toggle -->
            <div class="flex items-center space-x-2.5 flex-shrink-0">
              <span class="text-[10px] text-slate-500 font-mono hidden sm:inline max-w-[140px] truncate" title="${escapeHtml(g.session_id)}">
                ${escapeHtml(g.session_id)}
              </span>

              <button onclick="event.stopPropagation(); Toast.copy('${escapeQuotes(g.session_id)}')" title="复制此会话 ID" class="px-2 py-1 rounded bg-dark-950 hover:bg-dark-800 text-slate-400 hover:text-white border border-dark-700 text-xs font-mono transition flex items-center space-x-1">
                <i data-lucide="copy" class="w-3 h-3"></i>
                <span class="hidden md:inline">复制ID</span>
              </button>

              <div class="w-6 h-6 rounded-lg bg-dark-950 flex items-center justify-center text-slate-400">
                <i data-lucide="${isExpanded ? 'chevron-up' : 'chevron-down'}" class="w-4 h-4"></i>
              </div>
            </div>
          </div>

          <!-- Expanded Messages Timeline -->
          ${isExpanded ? `
            <div class="border-t border-dark-800/80 bg-dark-950/70 p-4 space-y-3">
              ${messagesHtml}
            </div>
          ` : ''}
        </div>
      `;
    }).join("");

    treeContainer.innerHTML = headerBarHtml + `<div class="space-y-3">${groupsHtml}</div>`;
  }

  /**
   * Populate Skill Filter Dropdown in Tab 3
   */
  function initSessionSkillOptions() {
    const select = document.getElementById("sessionSkillSelect");
    if (!select) return;

    const skillCounts = {};
    (rawAnalytics.recent_invocations || []).forEach(it => {
      if (it.matched_skill && it.matched_skill.trim().length > 0) {
        skillCounts[it.matched_skill] = (skillCounts[it.matched_skill] || 0) + 1;
      }
    });

    const sortedSkills = Object.keys(skillCounts).sort((a, b) => skillCounts[b] - skillCounts[a]);

    let optionsHtml = `<option value="all">全部关联技能 (All Skills)</option>`;
    sortedSkills.forEach(s => {
      optionsHtml += `<option value="${escapeHtml(s)}">${escapeHtml(s)} (${skillCounts[s]}次)</option>`;
    });

    select.innerHTML = optionsHtml;
  }

  /**
   * Main View / Tab Switcher (5 Dimensions: Guide, Skills, Editors, Sessions, FAQ)
   */
  function switchTab(tab, updateHash = true) {
    currentTab = tab || "skills";

    const tabs = ["guide", "skills", "editors", "sessions", "faq"];
    tabs.forEach(t => {
      const btn = document.getElementById(`nav-btn-${t}`);
      const view = document.getElementById(`tab-view-${t}`);
      if (btn && view) {
        if (t === currentTab) {
          btn.className = "nav-tab-btn px-3 sm:px-4 py-1.5 rounded-lg font-bold text-white bg-brand-600 shadow-sm transition flex items-center space-x-1.5";
          view.classList.remove("hidden");
        } else {
          btn.className = "nav-tab-btn px-3 sm:px-4 py-1.5 rounded-lg font-medium text-slate-300 hover:text-white hover:bg-dark-850 transition flex items-center space-x-1.5";
          view.classList.add("hidden");
        }
      }
    });

    if (updateHash && typeof window !== 'undefined' && window.location) {
      if (window.location.hash !== `#${currentTab}`) {
        try {
          history.replaceState(null, '', `#${currentTab}`);
        } catch (e) {
          window.location.hash = currentTab;
        }
      }
    }

    closeSkillInspector();
    renderActiveTab();
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  }

  function renderActiveTab() {
    if (currentTab === "guide") {
      renderGuideCards();
    } else if (currentTab === "skills") {
      renderTopBanner();
      renderSkillsFusedCards();
    } else if (currentTab === "editors") {
      renderEditorSkillsView();
    } else if (currentTab === "sessions") {
      renderSessionsView();
    } else if (currentTab === "faq") {
      // FAQ static content is ready
    }
  }

  // Filter setters
  function setDomainFilter(dom) {
    currentDomain = dom;
    document.querySelectorAll(".domain-tab-btn").forEach(btn => {
      if (btn.getAttribute("data-domain") === dom) {
        btn.className = "domain-tab-btn active px-3 py-1.5 rounded-lg font-bold bg-brand-600 text-white shadow-sm transition";
      } else {
        btn.className = "domain-tab-btn px-3 py-1.5 rounded-lg font-medium bg-dark-900 text-slate-300 hover:text-white border border-dark-800 transition";
      }
    });
    renderSkillsFusedCards();
  }

  function setSkillTypeFilter(type) {
    skillTypeFilter = type || "all";
    document.querySelectorAll(".type-filter-btn").forEach(btn => {
      const btnType = btn.getAttribute("data-type");
      if (btnType === skillTypeFilter) {
        btn.className = "type-filter-btn active px-2.5 py-1 rounded-lg font-bold bg-brand-600 text-white shadow-sm transition text-xs";
      } else {
        btn.className = "type-filter-btn px-2.5 py-1 rounded-lg font-medium bg-dark-950 text-slate-300 hover:text-white border border-dark-800 transition text-xs";
      }
    });
    renderSkillsFusedCards();
  }

  function setSkillSearch(query) {
    skillSearch = (query || "").trim().toLowerCase();
    renderSkillsFusedCards();
  }

  function setSkillSort(sortBy) {
    skillSort = sortBy || "calls_desc";
    renderSkillsFusedCards();
  }

  function setEditorFilter(ed) {
    currentEditor = ed;
    renderEditorSkillsView();
  }

  function setEditorSkillSearch(query) {
    editorSkillSearch = (query || "").trim().toLowerCase();
    renderEditorSkillsView();
  }

  function setSessionEditorFilter(ed) {
    sessionEditor = ed;
    renderSessionsView();
  }

  function setSessionSkillFilter(skill) {
    sessionSkill = skill;
    const select = document.getElementById("sessionSkillSelect");
    if (select) select.value = skill;
    renderSessionsView();
  }

  function setSessionSearch(query) {
    sessionSearch = (query || "").trim().toLowerCase();
    renderSessionsView();
  }

  function setSessionViewMode(mode) {
    sessionViewMode = mode || "cards";
    document.querySelectorAll(".session-view-btn").forEach(btn => {
      if (btn.id === `session-view-${sessionViewMode}-btn`) {
        btn.className = "session-view-btn active px-3 py-1.5 rounded-lg text-white bg-brand-600 shadow-sm transition flex items-center space-x-1.5 font-bold";
      } else {
        btn.className = "session-view-btn px-3 py-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-dark-850 transition flex items-center space-x-1.5 font-medium";
      }
    });
    renderSessionsView();
  }

  function setSessionAssocFilter(assoc) {
    sessionAssocFilter = assoc || "all";
    document.querySelectorAll(".session-assoc-btn").forEach(btn => {
      const bAssoc = btn.getAttribute("data-assoc");
      if (bAssoc === sessionAssocFilter) {
        btn.className = "session-assoc-btn active px-2.5 py-0.5 rounded-md font-bold bg-brand-600 text-white transition text-xs";
      } else {
        btn.className = "session-assoc-btn px-2.5 py-0.5 rounded-md text-slate-300 hover:text-white transition text-xs";
      }
    });

    const skillWrapper = document.getElementById("sessionSkillSelectWrapper");
    if (skillWrapper) {
      if (sessionAssocFilter === "unassociated") {
        skillWrapper.classList.add("opacity-40", "pointer-events-none");
        sessionSkill = "all";
        const select = document.getElementById("sessionSkillSelect");
        if (select) select.value = "all";
      } else {
        skillWrapper.classList.remove("opacity-40", "pointer-events-none");
      }
    }

    renderSessionsView();
  }

  function toggleSessionExpand(sessionId) {
    if (sessionExpandedSet.has(sessionId)) {
      sessionExpandedSet.delete(sessionId);
    } else {
      sessionExpandedSet.add(sessionId);
    }
    renderSessionsTree(document.getElementById("sessions-match-count"));
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  }

  function expandAllSessions() {
    (rawAnalytics.sessions_tree || []).forEach(g => {
      sessionExpandedSet.add(g.session_id);
    });
    renderSessionsTree(document.getElementById("sessions-match-count"));
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  }

  function collapseAllSessions() {
    sessionExpandedSet.clear();
    renderSessionsTree(document.getElementById("sessions-match-count"));
    if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
  }

  // Helpers
  function getEditorBadgeColor(ed) {
    switch (ed) {
      case "antigravity": return "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30";
      case "claude": return "bg-purple-500/20 text-purple-300 border border-purple-500/30";
      case "codex": return "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30";
      case "qoder": return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30";
      default: return "bg-slate-500/20 text-slate-300 border border-slate-500/30";
    }
  }

  function getEditorDisplayName(ed) {
    switch (ed) {
      case "antigravity": return "Antigravity";
      case "claude": return "Claude Code";
      case "codex": return "Codex";
      case "qoder": return "Qoder";
      default: return ed;
    }
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeQuotes(str) {
    if (!str) return "";
    return String(str).replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\n/g, " ");
  }

  function getFusedSkill(name) {
    return fusedSkillsMap[name] || null;
  }

  return {
    init,
    getTabFromHash,
    switchTab,
    toggleTopBanner,
    renderTopBanner,
    setDomainFilter,
    setSkillTypeFilter,
    setSkillSearch,
    setSkillSort,
    setEditorFilter,
    setEditorSkillSearch,
    setSessionEditorFilter,
    setSessionSkillFilter,
    setSessionSearch,
    setSessionViewMode,
    setSessionAssocFilter,
    toggleSessionExpand,
    expandAllSessions,
    collapseAllSessions,
    getFusedSkill,
    getSortedPromptsForSkill,
    isMeaninglessPrompt,
    formatExecutablePrompt,
    escapeHtml,
    escapeQuotes
  };
})();

// Global Universal Onboarding Guide Prompt
const GUIDE_PROMPT_TEXT = `自检本机 OhMySkills CLI 与技能纳管状态；未就绪则自动安装并运行 ohmyskills scan 完成扫描。就绪后简要询问当前需求，并提供操作选项：
1. 生态检索：输入业务诉求，检索并推荐开源技能；
2. 本地调用：列出已纳管的本地技能并指定执行；
3. 任务规划：输入任务目标，自动分析需求并输出实施步骤。`;

function copyGuidePrompt() {
  Toast.copy(GUIDE_PROMPT_TEXT, true);
}

function copyGuidePromptAndGo() {
  Toast.copy(GUIDE_PROMPT_TEXT, true);
  setTimeout(() => {
    switchMainTab('skills');
  }, 350);
}

// Global Event Bridge
function switchMainTab(tab) {
  AnalyticsEngine.switchTab(tab);
}

function toggleTopBanner() {
  AnalyticsEngine.toggleTopBanner();
}

function setDomainFilter(dom) {
  AnalyticsEngine.setDomainFilter(dom);
}

function setSkillTypeFilter(type) {
  AnalyticsEngine.setSkillTypeFilter(type);
}

function handleSkillSearch(val) {
  AnalyticsEngine.setSkillSearch(val);
}

function handleSkillSort(val) {
  AnalyticsEngine.setSkillSort(val);
}

function handleEditorSkillSearch(val) {
  AnalyticsEngine.setEditorSkillSearch(val);
}

function handleSessionPromptSearch(val) {
  AnalyticsEngine.setSessionSearch(val);
}

function reloadAllLocalData() {
  AnalyticsEngine.init();
  Toast.show("本地技能库与会话数据已全部重新加载并刷新");
}

// Side Drawer Inspector Functions
function openSkillInspector(skillName) {
  const s = AnalyticsEngine.getFusedSkill ? AnalyticsEngine.getFusedSkill(skillName) : null;
  if (!s) return;

  const escapeHtml = AnalyticsEngine.escapeHtml || (str => String(str || ''));
  const escapeQuotes = AnalyticsEngine.escapeQuotes || (str => String(str || '').replace(/'/g, "\\'"));
  const isMeaninglessPrompt = AnalyticsEngine.isMeaninglessPrompt || (p => false);
  const formatExecutablePrompt = AnalyticsEngine.formatExecutablePrompt || ((name, p) => p);

  const drawer = document.getElementById("skillPopover");
  const nameEl = document.getElementById("popover-skill-name");
  const descEl = document.getElementById("popover-skill-desc");
  const triggersEl = document.getElementById("popover-skill-triggers");
  const promptsEl = document.getElementById("popover-skill-prompts");
  const typeBadgeEl = document.getElementById("popover-skill-type-badge");
  const transBadgeEl = document.getElementById("popover-trans-badge");
  const origBlockEl = document.getElementById("popover-original-block");
  const origDescEl = document.getElementById("popover-original-desc");

  // Restore sections visibility
  const descContainer = document.getElementById("popover-desc-container");
  const triggersSection = document.getElementById("popover-triggers-section");
  const promptsSection = document.getElementById("popover-prompts-section");
  const fullPromptContainer = document.getElementById("popover-fullprompt-container");
  const responseContainer = document.getElementById("popover-response-container");

  if (descContainer) descContainer.classList.remove("hidden");
  if (triggersSection) triggersSection.classList.remove("hidden");
  if (promptsSection) promptsSection.classList.remove("hidden");
  if (fullPromptContainer) fullPromptContainer.classList.add("hidden");
  if (responseContainer) responseContainer.classList.add("hidden");

  if (nameEl) nameEl.textContent = s.name;

  // Type Badge (Builtin vs Custom)
  if (typeBadgeEl) {
    if (s.skill_type === 'builtin') {
      typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold";
      typeBadgeEl.textContent = "官方内置技能";
    } else {
      typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold";
      typeBadgeEl.textContent = "用户自定义技能";
    }
  }

  // Language Detection & Priority Translation in Inspector
  const currentLang = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'zh';
  const trans = (typeof SkillTranslator !== 'undefined' && SkillTranslator.translateSkill)
    ? SkillTranslator.translateSkill(s, currentLang)
    : { isDifferent: false, displayDesc: s.description, originalDesc: s.description, originalLang: 'en' };

  if (trans.isDifferent) {
    if (transBadgeEl) {
      transBadgeEl.textContent = `当前语言翻译 (${trans.originalLang.toUpperCase()} → ${currentLang.toUpperCase()})`;
      transBadgeEl.classList.remove("hidden");
    }
    if (descEl) descEl.textContent = trans.displayDesc;
    if (origBlockEl && origDescEl) {
      origDescEl.textContent = trans.originalDesc;
      origBlockEl.classList.remove("hidden");
    }
  } else {
    if (transBadgeEl) transBadgeEl.classList.add("hidden");
    if (descEl) descEl.textContent = s.description || "暂无描述";
    if (origBlockEl) origBlockEl.classList.add("hidden");
  }

  if (triggersEl) {
    triggersEl.innerHTML = (s.triggers || []).map(t =>
      `<span class="px-2 py-0.5 rounded bg-dark-800 text-slate-300 border border-dark-700 font-mono text-[11px]">${AnalyticsEngine.escapeHtml ? AnalyticsEngine.escapeHtml(t) : t}</span>`
    ).join("");
  }

  if (promptsEl) {
    const sortedPrompts = [];
    if (s.top_prompts) {
      s.top_prompts.forEach(p => {
        if (!isMeaninglessPrompt(p.prompt)) {
          const execPrompt = formatExecutablePrompt(s.name, p.prompt);
          if (!sortedPrompts.some(sp => sp.text === execPrompt)) {
            sortedPrompts.push({ text: execPrompt, raw: p.prompt, tag: `已实测 ${p.count || 1} 次` });
          }
        }
      });
    }
    if (s.preset_prompts) {
      s.preset_prompts.forEach(p => {
        const execPrompt = formatExecutablePrompt(s.name, p.prompt);
        if (!sortedPrompts.some(sp => sp.text === execPrompt)) {
          sortedPrompts.push({ text: execPrompt, raw: p.prompt, tag: p.title || '标准调度句式' });
        }
      });
    }
    if (sortedPrompts.length === 0) {
      const trigger = (s.triggers && s.triggers.length > 0) ? s.triggers[0] : s.name;
      sortedPrompts.push({
        text: `使用 ohmyskills 调度 ${s.name} 技能：触发意图 ${trigger}`,
        raw: trigger,
        tag: '推荐意图'
      });
    }

    promptsEl.innerHTML = sortedPrompts.map(p => {
      const isLong = p.text.length > 200;
      const preview = isLong ? p.text.slice(0, 200) + '...' : p.text;
      return `
        <div onclick="Toast.copy('${escapeQuotes(p.text)}')" class="p-3 rounded-lg bg-dark-950 hover:bg-dark-900 border border-dark-800 hover:border-emerald-500/50 cursor-pointer transition space-y-1.5 group" title="${isLong ? '超过200字，点击复制或在抽屉展开' : '点击直接复制标准指令'}">
          <div class="flex items-center justify-between text-[10px]">
            <span class="px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 font-mono">${escapeHtml(p.tag)}</span>
            <span class="text-emerald-400 group-hover:underline flex items-center space-x-1 font-mono text-[11px]">
              <i data-lucide="copy" class="w-3 h-3"></i>
              <span>复制标准指令</span>
            </span>
          </div>
          <p class="text-slate-200 text-xs leading-relaxed font-mono select-text break-words">${escapeHtml(preview)}</p>
          ${isLong ? `<button onclick="event.stopPropagation(); openPromptInspector('${escapeQuotes(s.name)} 完整指令', '${escapeQuotes(p.text)}', '技能: ${escapeQuotes(s.name)}')" class="text-amber-400 hover:text-amber-300 text-[10px] underline font-sans font-semibold">[超过200字，点击查看全文]</button>` : ''}
        </div>
      `;
    }).join("");
  }

  if (drawer) drawer.classList.add("active");
  if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
}

function openPromptInspector(title, promptText, meta = '') {
  const drawer = document.getElementById("skillPopover");
  const nameEl = document.getElementById("popover-skill-name");
  const typeBadgeEl = document.getElementById("popover-skill-type-badge");
  const descContainer = document.getElementById("popover-desc-container");
  const triggersSection = document.getElementById("popover-triggers-section");
  const promptsSection = document.getElementById("popover-prompts-section");
  const fullPromptContainer = document.getElementById("popover-fullprompt-container");
  const fullPromptCount = document.getElementById("popover-fullprompt-count");
  const fullPromptBody = document.getElementById("popover-fullprompt-body");
  const fullPromptCopyBtn = document.getElementById("popover-fullprompt-copy-btn");

  if (!drawer) return;

  if (nameEl) nameEl.textContent = title || "提示词全文详情";
  if (typeBadgeEl) {
    typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold";
    typeBadgeEl.textContent = "提示词全文";
  }

  if (descContainer) descContainer.classList.add("hidden");
  if (triggersSection) triggersSection.classList.add("hidden");
  if (promptsSection) promptsSection.classList.add("hidden");

  const responseContainer = document.getElementById("popover-response-container");
  if (responseContainer) responseContainer.classList.add("hidden");

  if (fullPromptContainer) fullPromptContainer.classList.remove("hidden");
  if (fullPromptCount) fullPromptCount.textContent = `共 ${promptText.length} 字符 ${meta ? ' · ' + meta : ''}`;
  if (fullPromptBody) fullPromptBody.textContent = promptText;
  if (fullPromptCopyBtn) {
    fullPromptCopyBtn.onclick = () => Toast.copy(promptText);
  }

  drawer.classList.add("active");
  if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
}

function openResponseInspector(title, responseText, meta = '') {
  const drawer = document.getElementById("skillPopover");
  const nameEl = document.getElementById("popover-skill-name");
  const typeBadgeEl = document.getElementById("popover-skill-type-badge");
  const descContainer = document.getElementById("popover-desc-container");
  const triggersSection = document.getElementById("popover-triggers-section");
  const promptsSection = document.getElementById("popover-prompts-section");
  const fullPromptContainer = document.getElementById("popover-fullprompt-container");
  const responseContainer = document.getElementById("popover-response-container");
  const responseMeta = document.getElementById("popover-response-meta");
  const responseBody = document.getElementById("popover-response-body");
  const responseCopyBtn = document.getElementById("popover-response-copy-btn");

  if (!drawer) return;

  if (nameEl) nameEl.textContent = title || "AI 助手完整回答详情";
  if (typeBadgeEl) {
    typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold";
    typeBadgeEl.textContent = "AI 回答卡片";
  }

  if (descContainer) descContainer.classList.add("hidden");
  if (triggersSection) triggersSection.classList.add("hidden");
  if (promptsSection) promptsSection.classList.add("hidden");
  if (fullPromptContainer) fullPromptContainer.classList.add("hidden");

  if (responseContainer) responseContainer.classList.remove("hidden");
  if (responseMeta) responseMeta.textContent = `共 ${responseText.length} 字符 ${meta ? ' · ' + meta : ''}`;
  if (responseBody) responseBody.textContent = responseText || '(该历史轮次未记录文本输出或属于自动化执行)';
  if (responseCopyBtn) {
    responseCopyBtn.onclick = () => Toast.copy(responseText);
  }

  drawer.classList.add("active");
  if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
}

function toggleAnswerPreview(containerId) {
  const el = document.getElementById(containerId);
  const icon = document.getElementById('icon-' + containerId);
  if (!el) return;
  const isHidden = el.classList.contains('hidden');
  if (isHidden) {
    el.classList.remove('hidden');
    if (icon) icon.classList.add('rotate-90');
  } else {
    el.classList.add('hidden');
    if (icon) icon.classList.remove('rotate-90');
  }
}

function closeSkillInspector() {
  const drawer = document.getElementById("skillPopover");
  if (drawer) drawer.classList.remove("active");
}

// Global Skills Platforms Catalog & Modal
const GLOBAL_PLATFORMS = [
  {
    name: "skills.sh",
    tag: "开放智能体生态",
    url: "https://skills.sh",
    desc: "全球开放智能体技能库与执行环境，提供结构化 SKILL.md 规范与极速即时装配能力。",
    badge: "主流推荐"
  },
  {
    name: "cursor.directory",
    tag: "Rules 规则社区",
    url: "https://cursor.directory",
    desc: "全球最大的 Cursor Rules 与 AI 提示词生态，沉淀海量行业前沿框架最佳工程规范。",
    badge: "高频使用"
  },
  {
    name: "awesome-cursorrules",
    tag: "GitHub 30k+ Stars",
    url: "https://github.com/PatrickJS/awesome-cursorrules",
    desc: "GitHub 标星最高的跨端 AI 编码规范开源项目，精选覆盖主流语言、框架与全栈架构。",
    badge: "权威精选"
  },
  {
    name: "Smithery.ai",
    tag: "MCP 服务索引",
    url: "https://smithery.ai",
    desc: "Model Context Protocol (MCP) 官方聚合中心，提供丰富的本地与云端外部工具扩展能力。",
    badge: "协议标准"
  },
  {
    name: "Agent Marketplace",
    tag: "官方插件生态",
    url: "https://github.com",
    desc: "官方精选高质量 Agent 插件与技能合集，深度集成 Google Antigravity 与 IDE 工具流。",
    badge: "深度集成"
  }
];

function openRegistriesModal() {
  const modal = document.getElementById("registriesModal");
  const container = document.getElementById("registriesListContainer");
  if (!modal) return;

  if (container) {
    container.innerHTML = GLOBAL_PLATFORMS.map(p => `
      <div class="p-4 rounded-xl bg-dark-950 border border-slate-800 hover:border-emerald-500/50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 group">
        <div class="space-y-1">
          <div class="flex items-center space-x-2">
            <span class="font-mono font-bold text-white text-sm">${p.name}</span>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">${p.tag}</span>
            <span class="text-[10px] font-mono px-1.5 py-0.2 rounded bg-dark-800 text-slate-400">${p.badge}</span>
          </div>
          <p class="text-xs text-slate-300 leading-relaxed font-sans">${p.desc}</p>
        </div>
        <a href="${p.url}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500 text-emerald-300 hover:text-white border border-emerald-500/30 text-xs font-mono font-semibold transition flex items-center space-x-1.5 flex-shrink-0 self-start sm:self-auto shadow-sm">
          <span>访问站点</span>
          <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
        </a>
      </div>
    `).join("");
  }

  modal.classList.remove("hidden");
  modal.classList.add("flex");
  if (typeof window !== 'undefined' && window.lucide) window.lucide.createIcons();
}

function closeRegistriesModal() {
  const modal = document.getElementById("registriesModal");
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      const s = document.getElementById("skillSearchInput");
      if (s) s.focus();
    }
    if (e.key === "Escape") {
      closeSkillInspector();
    }
  });

  window.addEventListener("hashchange", () => {
    const nextTab = AnalyticsEngine.getTabFromHash ? AnalyticsEngine.getTabFromHash() : null;
    if (nextTab) {
      AnalyticsEngine.switchTab(nextTab, false);
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    AnalyticsEngine.init();
  });

  window.GUIDE_PROMPT_TEXT = GUIDE_PROMPT_TEXT;
  window.copyGuidePrompt = copyGuidePrompt;
  window.copyGuidePromptAndGo = copyGuidePromptAndGo;
  window.openRegistriesModal = openRegistriesModal;
  window.closeRegistriesModal = closeRegistriesModal;
  window.openSkillInspector = openSkillInspector;
  window.closeSkillInspector = closeSkillInspector;
  window.openPromptInspector = openPromptInspector;
  window.openResponseInspector = openResponseInspector;
  window.toggleAnswerPreview = toggleAnswerPreview;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    AnalyticsEngine,
    Toast,
    GUIDE_PROMPT_TEXT,
    copyGuidePrompt,
    copyGuidePromptAndGo,
    openResponseInspector,
    toggleAnswerPreview
  };
}
