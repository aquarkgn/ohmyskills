#!/usr/bin/env node
/**
 * Generate isolated, privacy-safe showcase sandbox data for OhMySkills Desktop screenshots.
 * Usage: node scripts/screenshot-demo-seed.mjs --home <dir> --lang <en|zh>
 */
import fs from 'fs';
import path from 'path';

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 2) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k && k.startsWith('--') && v !== undefined) {
      args[k.slice(2)] = v;
    }
  }
  return args;
}

const args = parseArgs(process.argv);
const sandboxHome = path.resolve(args.home || '');
const lang = args.lang === 'zh' ? 'zh' : 'en';

if (!args.home) {
  console.error('usage: node scripts/screenshot-demo-seed.mjs --home <dir> --lang <en|zh>');
  process.exit(2);
}

const dataDir = path.join(sandboxHome, '.ohmyskills');
const catalogDir = path.join(sandboxHome, 'Skills', 'catalog');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(catalogDir, { recursive: true });

const assistantDirs = [
  '.cursor/skills',
  '.claude/skills',
  '.gemini/config/skills',
  '.codex/skills',
  '.windsurf/skills',
  '.qoder/skills'
];
for (const rel of assistantDirs) {
  fs.mkdirSync(path.join(sandboxHome, rel), { recursive: true });
}

const skillsSeed = [
  {
    name: 'seo-audit',
    domain: 'efficiency',
    domain_zh: '办公效能与分析图表',
    desc_en: 'Audit technical SEO, Core Web Vitals, canonical tags, Open Graph metadata, and crawl health.',
    desc_zh: '全面排查技术 SEO、Core Web Vitals、规范标签、Open Graph 元数据与收录健康度。',
    triggers: ['seo-audit', 'technical seo', 'meta tags'],
    prompt_en: 'Run a full technical SEO audit on our landing page and check canonical tags.',
    prompt_zh: '使用 ohmyskills 调度 seo-audit 技能：全面排查落地页技术 SEO 与元数据。',
    calls: 142,
    by_editor: { cursor: 52, antigravity: 42, claude: 24, codex: 12, windsurf: 8, qoder: 4 }
  },
  {
    name: 'plan-file-save-rule',
    domain: 'governance',
    domain_zh: '治理与开发底座',
    desc_en: 'Create, update, and archive multi-phase implementation plans with base.md and task.md tracking.',
    desc_zh: '创建、更新、恢复或归档跨阶段开发计划，在 .planning 目录下维护 base.md 与 task.md。',
    triggers: ['plan', 'implementation plan', 'milestone', 'roadmap', 'archive'],
    prompt_en: 'Draft a phased rollout plan with base.md and verification checklist before coding.',
    prompt_zh: '使用 ohmyskills 调度 plan-file-save-rule 技能：输出分阶段开发计划与验收清单。',
    calls: 118,
    by_editor: { cursor: 38, claude: 44, antigravity: 18, codex: 10, windsurf: 5, qoder: 3 }
  },
  {
    name: 'one-click-flowchart',
    domain: 'efficiency',
    domain_zh: '办公效能与分析图表',
    desc_en: 'Generate clean Mermaid flowcharts for business logic, approvals, task pipelines, and system flows.',
    desc_zh: '一键生成清晰规范的 Mermaid 流程图，适用于判断分支、审批节点与系统处理链路。',
    triggers: ['flowchart', 'mermaid', 'diagram', 'workflow', 'pipeline', 'chart'],
    prompt_en: 'Generate a Mermaid flowchart showing local skill symlink sync and conflict backup.',
    prompt_zh: '使用 ohmyskills 调度 one-click-flowchart 技能：绘制本地技能软链同步流程图。',
    calls: 96,
    by_editor: { antigravity: 36, windsurf: 24, cursor: 18, claude: 10, codex: 5, qoder: 3 }
  },
  {
    name: 'one-click-uml',
    domain: 'efficiency',
    domain_zh: '办公效能与分析图表',
    desc_en: 'Generate sequence, class, state, and entity-relationship UML diagrams with automatic syntax checks.',
    desc_zh: '一键生成类图、时序图、状态图与 ER 实体关系图，并自动校验语法与渲染成片。',
    triggers: ['uml', 'sequence diagram', 'class diagram', 'state diagram', 'er diagram'],
    prompt_en: 'Draw a Mermaid sequence diagram for pre-sync backup, symlink creation, and rollback.',
    prompt_zh: '使用 ohmyskills 调度 one-click-uml 技能：生成同步前备份与回滚时序图。',
    calls: 84,
    by_editor: { claude: 28, antigravity: 24, cursor: 16, codex: 8, windsurf: 4, qoder: 4 }
  },
  {
    name: 'copywriting',
    domain: 'governance',
    domain_zh: '治理与开发底座',
    desc_en: 'Write and refine clear, conversion-focused product and landing page copy without AI filler.',
    desc_zh: '撰写和打磨产品落地页、功能说明与社区推广文案，逻辑直给、拒绝空洞套话。',
    triggers: ['write copy', 'landing page copy', 'marketing copy'],
    prompt_en: 'Rewrite the hero headline and showcase captions so non-CLI users understand them fast.',
    prompt_zh: '使用 ohmyskills 调度 copywriting 技能：重写首页主标题与截图说明文案。',
    calls: 71,
    by_editor: { cursor: 22, windsurf: 16, claude: 14, antigravity: 10, codex: 5, qoder: 4 }
  },
  {
    name: 'humanizer',
    domain: 'governance',
    domain_zh: '治理与开发底座',
    desc_en: 'Edit AI-drafted prose to read naturally like a human writer while keeping every technical fact intact.',
    desc_zh: '去除生硬 AI 味与模板化句式，让产品说明和更新日志更像真人工程师手写。',
    triggers: ['humanize', 'natural prose'],
    prompt_en: 'Humanize the release notes and quickstart onboarding guide for v0.4.1.',
    prompt_zh: '使用 ohmyskills 调度 humanizer 技能：润色新版更新日志与快速上手说明。',
    calls: 64,
    by_editor: { qoder: 14, windsurf: 12, cursor: 14, claude: 12, antigravity: 8, codex: 4 }
  },
  {
    name: 'gstack-review',
    domain: 'gstack',
    domain_zh: '研发质量工作流',
    desc_en: 'Pre-landing PR review: checks SQL safety, race conditions, trust boundaries, and diff regressions.',
    desc_zh: '合并前代码深度审查：排查 SQL 安全、并发竞态、信任边界与变更回归风险。',
    triggers: ['code review', 'pre-landing review'],
    prompt_en: 'Review Rust scanner diff for edge cases with empty transcripts and symlink loops.',
    prompt_zh: '使用 ohmyskills 调度 gstack-review 技能：审查 Rust 扫描器空日志与软链边界。',
    calls: 58,
    by_editor: { codex: 24, claude: 16, cursor: 10, antigravity: 5, windsurf: 2, qoder: 1 }
  },
  {
    name: 'gstack-ship',
    domain: 'gstack',
    domain_zh: '研发质量工作流',
    desc_en: 'Automated shipping workflow: sync main, run test suites, audit diffs, and prepare release notes.',
    desc_zh: '自动化发布工作流：核对主干状态、运行测试套件、检查变更并准备发版说明。',
    triggers: ['ship release', 'release checklist'],
    prompt_en: 'Run the pre-release shipping checklist and verify artifacts across all targets.',
    prompt_zh: '使用 ohmyskills 调度 gstack-ship 技能：执行发版前检查清单并核对产物。',
    calls: 49,
    by_editor: { codex: 18, claude: 14, cursor: 9, antigravity: 5, windsurf: 2, qoder: 1 }
  },
  {
    name: 'playwright-skill',
    domain: 'gstack',
    domain_zh: '研发质量工作流',
    desc_en: 'End-to-end browser verification for responsive layouts, keyboard shortcuts, and visual state.',
    desc_zh: '端到端页面自动化验证：覆盖响应式布局、快捷键交互与多语言状态检查。',
    triggers: ['e2e test', 'playwright', 'visual check'],
    prompt_en: 'Verify dashboard filtering, Cmd+K Spotlight search, and theme persistence.',
    prompt_zh: '使用 ohmyskills 调度 playwright-skill 技能：验证仪表盘筛选与 Cmd+K 检索。',
    calls: 44,
    by_editor: { claude: 16, cursor: 12, antigravity: 8, codex: 4, windsurf: 2, qoder: 2 }
  },
  {
    name: 'seo-keyword-clustering',
    domain: 'efficiency',
    domain_zh: '办公效能与分析图表',
    desc_en: 'Cluster search keywords by intent and map each topic group to dedicated landing pages.',
    desc_zh: '按搜索意图进行语义分簇与页面映射规划，避免同主题关键词互相蚕食。',
    triggers: ['keyword clustering', 'topic cluster', 'seo mapping'],
    prompt_en: 'Group AI skill manager keywords by search intent for the public rules directory.',
    prompt_zh: '使用 ohmyskills 调度 seo-keyword-clustering 技能：整理公开规则目录关键词分簇。',
    calls: 39,
    by_editor: { qoder: 12, cursor: 11, claude: 7, antigravity: 5, windsurf: 2, codex: 2 }
  },
  {
    name: 'video-creation',
    domain: 'efficiency',
    domain_zh: '办公效能与分析图表',
    desc_en: 'Design and render programmatic product walkthrough videos and motion previews.',
    desc_zh: '以编程方式设计与渲染产品演示视频、动效短片与功能预览成片。',
    triggers: ['video creation', 'motion preview', 'remotion'],
    prompt_en: 'Create a 10-second product walkthrough storyboard highlighting cross-assistant sync.',
    prompt_zh: '使用 ohmyskills 调度 video-creation 技能：设计跨助手同步演示短片分镜。',
    calls: 33,
    by_editor: { antigravity: 12, cursor: 9, claude: 6, windsurf: 4, codex: 1, qoder: 1 }
  },
  {
    name: 'ga4-analytics',
    domain: 'efficiency',
    domain_zh: '办公效能与分析图表',
    desc_en: 'Inspect traffic trends, landing page conversion funnels, and top referral sources.',
    desc_zh: '分析站点流量趋势、落地页转化漏斗与核心引流渠道表现。',
    triggers: ['ga4', 'traffic analytics', 'conversion funnel'],
    prompt_en: 'Summarize weekly landing page visits and download click-through rates.',
    prompt_zh: '使用 ohmyskills 调度 ga4-analytics 技能：汇总本周官网访问与下载点击转化。',
    calls: 27,
    by_editor: { cursor: 10, claude: 7, antigravity: 5, codex: 2, windsurf: 2, qoder: 1 }
  }
];

const skillsMap = {};
const skillsSummary = {};
const domainsCount = {};
const baseTs = 1797240000; // 2026-12-14

for (const [idx, s] of skillsSeed.entries()) {
  const skillDir = path.join(catalogDir, s.name);
  fs.mkdirSync(skillDir, { recursive: true });
  const desc = lang === 'zh' ? s.desc_zh : s.desc_en;
  const promptText = lang === 'zh' ? s.prompt_zh : s.prompt_en;
  const domainName = lang === 'zh' ? s.domain_zh : s.domain;

  fs.writeFileSync(
    path.join(skillDir, 'SKILL.md'),
    `---\nname: ${s.name}\ndescription: ${desc}\n---\n\n# ${s.name}\n\n${desc}\n`
  );

  domainsCount[s.domain] = (domainsCount[s.domain] || 0) + 1;
  skillsMap[s.name] = {
    name: s.name,
    description: desc,
    domain: s.domain,
    domain_name: domainName,
    triggers: s.triggers,
    path: path.join(skillDir, 'SKILL.md'),
    prompts: [
      {
        title: lang === 'zh' ? '推荐提示词' : 'Suggested Prompt',
        prompt: promptText,
        scenario: domainName
      }
    ],
    installed_editors: ['cursor', 'claude', 'antigravity', 'codex', 'windsurf', 'qoder']
  };

  skillsSummary[s.name] = {
    skill_name: s.name,
    total_count: s.calls,
    last_used: baseTs - idx * 1800,
    formatted_last_used: '2026-12-14 18:15:00',
    by_editor: s.by_editor,
    top_prompts: [
      {
        prompt: promptText,
        count: Math.max(1, Math.round(s.calls / 10)),
        created_at: baseTs - 86400,
        last_used: baseTs - idx * 1800
      }
    ]
  };
}

// Add 87 extra lightweight catalog entries so total matches rich library feel (99 skills)
for (let i = 1; i <= 87; i++) {
  const name = `workflow-template-${String(i).padStart(2, '0')}`;
  const desc = lang === 'zh'
    ? `预置工程与效率模板 #${i}，支持一键同步至所有已安装 AI 助手。`
    : `Curated engineering & workflow rule template #${i} ready to sync across all local AI assistants.`;
  const domain = i % 3 === 0 ? 'gstack' : (i % 2 === 0 ? 'governance' : 'efficiency');
  const domainZh = domain === 'gstack' ? '研发质量工作流' : (domain === 'governance' ? '治理与开发底座' : '办公效能与分析图表');
  domainsCount[domain] = (domainsCount[domain] || 0) + 1;
  skillsMap[name] = {
    name,
    description: desc,
    domain,
    domain_name: lang === 'zh' ? domainZh : domain,
    triggers: [name, domain],
    path: path.join(catalogDir, name, 'SKILL.md'),
    prompts: [
      {
        title: lang === 'zh' ? '推荐提示词' : 'Suggested Prompt',
        prompt: lang === 'zh' ? `使用 ${name} 协助排查与规范当前工程任务` : `Apply ${name} standards to the active workspace task`,
        scenario: lang === 'zh' ? domainZh : domain
      }
    ],
    installed_editors: ['cursor', 'claude', 'antigravity', 'codex']
  };
}

const editorStats = {
  cursor: {
    editor: 'cursor',
    total_calls: 428,
    sessions_count: 86,
    skill_distribution: { 'seo-audit': 52, 'plan-file-save-rule': 38, copywriting: 22 }
  },
  claude: {
    editor: 'claude',
    total_calls: 364,
    sessions_count: 72,
    skill_distribution: { 'plan-file-save-rule': 44, 'one-click-uml': 28, 'gstack-review': 16 }
  },
  antigravity: {
    editor: 'antigravity',
    total_calls: 312,
    sessions_count: 64,
    skill_distribution: { 'seo-audit': 42, 'one-click-flowchart': 36, 'one-click-uml': 24 }
  },
  codex: {
    editor: 'codex',
    total_calls: 94,
    sessions_count: 23,
    skill_distribution: { 'gstack-review': 24, 'gstack-ship': 18, 'seo-audit': 12 }
  },
  windsurf: {
    editor: 'windsurf',
    total_calls: 52,
    sessions_count: 14,
    skill_distribution: { 'one-click-flowchart': 24, copywriting: 16, humanizer: 12 }
  },
  qoder: {
    editor: 'qoder',
    total_calls: 36,
    sessions_count: 9,
    skill_distribution: { 'seo-keyword-clustering': 12, humanizer: 14, 'one-click-uml': 4 }
  }
};

const sessionsSeed = [
  {
    id: 'a91f4c02-7b3e-4d1a-9c81-1102a81f0001',
    editor: 'cursor',
    time: '2026-12-14 18:15:00',
    ts: baseTs,
    skills: ['seo-audit', 'copywriting'],
    title_en: 'Audit landing page Core Web Vitals & meta tags',
    title_zh: '排查官网落地页 Core Web Vitals 与元标签规范',
    prompt_en: 'Run a full technical SEO audit on our landing page, check canonical tags, Open Graph metadata, and rewrite the hero subtitle.',
    prompt_zh: '全面排查落地页技术 SEO，检查 canonical 与 Open Graph 元标签，并重写首屏副标题文案。',
    reply_en: 'Completed audit across web/landing/index.html and sitemap.xml. Fixed canonical URLs and tightened the hero value proposition.',
    reply_zh: '已完成 web/landing/index.html 与 sitemap.xml 体检，修正规范链接并收紧了首屏核心卖点文案。',
    turns: 4
  },
  {
    id: 'b82e5d13-6a2c-4e2b-8f12-2203b92e0002',
    editor: 'claude',
    time: '2026-12-14 17:20:00',
    ts: baseTs - 3300,
    skills: ['plan-file-save-rule', 'playwright-skill'],
    title_en: 'Plan multi-assistant sync verification & QA checklist',
    title_zh: '制定多助手同步验收与 QA 检查清单',
    prompt_en: 'Verify dashboard filtering, Cmd+K Spotlight search shortcuts, and theme persistence across all desktop views.',
    prompt_zh: '制定跨桌面端视图的仪表盘筛选、Cmd+K 全局检索快捷键与亮暗主题持久化验收清单。',
    reply_en: 'Saved phased verification plan under .planning/ and validated Spotlight keyboard navigation and turn jump anchors.',
    reply_zh: '已在 .planning/ 归档分阶段验收计划，并完成 Spotlight 键盘导航与轮次跳转锚点核对。',
    turns: 6
  },
  {
    id: 'c73f6e24-5b1d-4f3c-9a04-3304c03f0003',
    editor: 'antigravity',
    time: '2026-12-14 15:20:00',
    ts: baseTs - 10500,
    skills: ['one-click-flowchart', 'one-click-uml'],
    title_en: 'Generate architecture flowchart for local symlink sync',
    title_zh: '绘制本地技能软链接同步与冲突回滚架构图',
    prompt_en: 'Draw a Mermaid sequence diagram showing conflict backup, symlink creation, and atomic rollback across Cursor and Claude.',
    prompt_zh: '绘制覆盖冲突备份、软链创建以及 Cursor/Claude 原位回滚的 Mermaid 时序图与流程图。',
    reply_en: 'Generated sequence and flowchart diagrams covering dry-run preview, timestamped backup, and safe link convergence.',
    reply_zh: '已生成包含 dry-run 预览、时间戳冲突备份与安全收敛流程的时序图及流程图。',
    turns: 3
  },
  {
    id: 'd64a7f35-4c0e-4a4d-8b15-4405d14a0004',
    editor: 'codex',
    time: '2026-12-14 13:20:00',
    ts: baseTs - 17700,
    skills: ['gstack-review', 'gstack-ship'],
    title_en: 'Pre-release code review & shipping checklist for v0.4.1',
    title_zh: 'v0.4.1 发版前 Rust 扫描器审查与发布清单',
    prompt_en: 'Review Rust scanner diff for edge cases with empty transcripts and prepare multi-architecture release artifacts.',
    prompt_zh: '审查 Rust 扫描器对空会话日志的边界处理逻辑，并核对全架构发版产物检查项。',
    reply_en: 'All unit tests passed after adding empty-transcript guards and verifying Cargo workspace manifest alignment.',
    reply_zh: '已补齐空日志边界防护并通过单元测试，所有 Cargo 与 Tauri 版本清单核对一致。',
    turns: 5
  },
  {
    id: 'e55b8a46-3d9f-4b5e-9c26-5506e25b0005',
    editor: 'windsurf',
    time: '2026-12-14 11:15:00',
    ts: baseTs - 25200,
    skills: ['humanizer', 'copywriting'],
    title_en: 'Humanize release notes and onboarding documentation',
    title_zh: '润色新版发布说明与新手快速上手指南',
    prompt_en: 'Rewrite the quickstart guide in plain language so non-CLI users can sync their skills in under a minute.',
    prompt_zh: '用通俗直观的语言重写快速上手指南，让不熟悉命令行的用户一分钟内完成技能同步。',
    reply_en: 'Removed jargon and simplified onboarding into three visual click-through steps inside the desktop workbench.',
    reply_zh: '已去掉冗余技术黑话，将接入指南精简为桌面端内可视化的三步点选流程。',
    turns: 2
  },
  {
    id: 'f46c9b57-2e8a-4c6f-8d37-6607f36c0006',
    editor: 'qoder',
    time: '2026-12-14 09:20:00',
    ts: baseTs - 32100,
    skills: ['seo-keyword-clustering', 'ga4-analytics'],
    title_en: 'Cluster rule directory keywords & conversion funnels',
    title_zh: '梳理公开规则目录关键词分簇与下载转化漏斗',
    prompt_en: 'Organize the 374 rule pages by search intent and review landing page installer download conversion.',
    prompt_zh: '按搜索意图整理 374 个规则详情页分簇结构，并复盘官网下载转化率变化。',
    reply_en: 'Mapped top-performing developer stack keywords to clean canonical URLs with zero cannibalization.',
    reply_zh: '已完成开发者高频技术栈词簇映射，消除了页面间关键词蚕食并提升了落地页下载转化。',
    turns: 4
  }
];

const sessionsTree = sessionsSeed.map((s) => {
  const title = lang === 'zh' ? s.title_zh : s.title_en;
  const prompt = lang === 'zh' ? s.prompt_zh : s.prompt_en;
  const reply = lang === 'zh' ? s.reply_zh : s.reply_en;
  const msgs = [];
  for (let i = 0; i < s.turns; i++) {
    msgs.push({
      step_index: i + 1,
      timestamp: s.ts - (s.turns - 1 - i) * 180,
      formatted_time: s.time,
      user_prompt: i === 0 ? prompt : (lang === 'zh' ? `继续完善第 ${i + 1} 步细节与边界检查` : `Refine step ${i + 1} verification and edge cases`),
      matched_skill: s.skills[i % s.skills.length],
      assistant_response: i === 0 ? reply : (lang === 'zh' ? `已完成第 ${i + 1} 步检查并输出可执行结果。` : `Completed step ${i + 1} checks and verified clean output.`),
      images: []
    });
  }
  return {
    session_id: s.id,
    session_title: title,
    editor: s.editor,
    start_time: s.ts - 600,
    formatted_start_time: s.time,
    last_time: s.ts,
    formatted_last_time: s.time,
    message_count: s.turns,
    skills_used: s.skills,
    messages: msgs
  };
});

const recentInvocations = sessionsSeed.map((s, idx) => ({
  id: `inv-${idx + 1}`,
  editor: s.editor,
  session_id: s.id,
  session_title: lang === 'zh' ? s.title_zh : s.title_en,
  timestamp: s.ts,
  formatted_time: s.time,
  user_input: lang === 'zh' ? s.prompt_zh : s.prompt_en,
  matched_skill: s.skills[0],
  prompt_snippet: lang === 'zh' ? s.prompt_zh : s.prompt_en,
  assistant_response: lang === 'zh' ? s.reply_zh : s.reply_en,
  images: []
}));

const registryJson = {
  updated_at: '2026-12-14 18:15:00',
  total: Object.keys(skillsMap).length,
  domains: domainsCount,
  skills: skillsMap
};

const analyticsJson = {
  updated_at: '2026-12-14 18:15:00',
  total_invocations: 1286,
  skills_summary: skillsSummary,
  editor_stats: editorStats,
  recent_invocations: recentInvocations,
  sessions_tree: sessionsTree
};

const historyRecords = {};
for (const s of skillsSeed) {
  historyRecords[s.name] = {
    skill_name: s.name,
    count: s.calls,
    last_used: baseTs,
    prompts: [
      {
        prompt: lang === 'zh' ? s.prompt_zh : s.prompt_en,
        count: Math.max(1, Math.round(s.calls / 10)),
        created_at: baseTs - 86400,
        last_used: baseTs
      }
    ]
  };
}

const autoScanJson = {
  enabled: true,
  scan_on_startup: true,
  interval_minutes: 60,
  last_auto_scan_at: baseTs
};

const scanRulesJson = {
  default_rule: {
    max_depth: 2,
    file_patterns: ['SKILL.md', '*.md'],
    exclude_dirs: ['.git', 'node_modules', 'target', 'dist', '.planning']
  },
  directories: [
    {
      id: 'default_catalog',
      path: '~/Skills/catalog',
      label: '默认技能冷库',
      kind: 'default_catalog',
      enabled: true,
      include_in_auto_scan: true,
      rule_override: null,
      editor_id: null
    },
    {
      id: 'assistant_cursor',
      path: '~/.cursor/skills',
      label: 'Cursor 技能目录',
      kind: 'assistant_dir',
      enabled: true,
      include_in_auto_scan: true,
      rule_override: null,
      editor_id: 'cursor'
    },
    {
      id: 'assistant_claude',
      path: '~/.claude/skills',
      label: 'Claude 技能目录',
      kind: 'assistant_dir',
      enabled: true,
      include_in_auto_scan: true,
      rule_override: null,
      editor_id: 'claude'
    },
    {
      id: 'assistant_antigravity',
      path: '~/.gemini/config/skills',
      label: 'Antigravity 技能目录',
      kind: 'assistant_dir',
      enabled: true,
      include_in_auto_scan: true,
      rule_override: null,
      editor_id: 'antigravity'
    },
    {
      id: 'assistant_codex',
      path: '~/.codex/skills',
      label: 'Codex 技能目录',
      kind: 'assistant_dir',
      enabled: true,
      include_in_auto_scan: true,
      rule_override: null,
      editor_id: 'codex'
    },
    {
      id: 'assistant_windsurf',
      path: '~/.windsurf/skills',
      label: 'Windsurf 技能目录',
      kind: 'assistant_dir',
      enabled: true,
      include_in_auto_scan: true,
      rule_override: null,
      editor_id: 'windsurf'
    },
    {
      id: 'assistant_qoder',
      path: '~/.qoder/skills',
      label: 'Qoder 技能目录',
      kind: 'assistant_dir',
      enabled: true,
      include_in_auto_scan: true,
      rule_override: null,
      editor_id: 'qoder'
    }
  ]
};

fs.writeFileSync(path.join(dataDir, 'registry.json'), JSON.stringify(registryJson, null, 2));
fs.writeFileSync(path.join(dataDir, 'analytics.json'), JSON.stringify(analyticsJson, null, 2));
fs.writeFileSync(path.join(dataDir, 'history.json'), JSON.stringify({ records: historyRecords }, null, 2));
fs.writeFileSync(path.join(dataDir, 'auto_scan_config.json'), JSON.stringify(autoScanJson, null, 2));
fs.writeFileSync(path.join(dataDir, 'scan_rules.json'), JSON.stringify(scanRulesJson, null, 2));

// Seed an isolated demo project for the Rule Audit showcase screenshot
const demoProject = path.join(sandboxHome, 'demo-project');
const demoRules = path.join(demoProject, '.cursor', 'rules');
fs.mkdirSync(demoRules, { recursive: true });
fs.writeFileSync(
  path.join(demoRules, 'typescript.mdc'),
  `---\nname: typescript-conventions\ndescription: Enforce strict TypeScript types, explicit error handling, and clean module exports.\nglobs: src/**/*.ts\nalwaysApply: false\n---\n\nUse strict null checks and return typed errors instead of swallowing exceptions.\n`
);
fs.writeFileSync(
  path.join(demoRules, 'security-baseline.mdc'),
  `---\nname: security-baseline\ndescription: Prevent hardcoded secrets, unsafe shell interpolation, and unvalidated external URLs.\nglobs: **/*.{ts,js,rs,sh}\nalwaysApply: true\n---\n\nNever commit plaintext credentials. Validate inputs at process boundaries.\n`
);
fs.writeFileSync(
  path.join(demoRules, 'api-notes.mdc'),
  `---\nname: api-notes\nalwaysApply: false\n---\n\nFollow RESTful naming and check references in \`docs/missing-spec.md\` before shipping.\n`
);
fs.writeFileSync(
  path.join(demoProject, 'AGENTS.md'),
  `---\nname: repo-guidelines\ndescription: Core repository architecture, test commands, and minimal-diff conventions.\nalwaysApply: false\n---\n\nRun unit tests before committing and keep changes tightly scoped.\n`
);
fs.writeFileSync(
  path.join(demoProject, 'CLAUDE.md'),
  `---\nname: claude-router\ndescription: Route domain tasks dynamically via OhMySkills Meta-Router without context bloat.\nalwaysApply: false\n---\n\nLoad specialized skills on demand rather than keeping all instructions alwaysApply.\n`
);
console.log(`seeded ${lang} sandbox at ${sandboxHome}`);
