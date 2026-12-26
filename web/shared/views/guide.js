const GUIDE_UNIVERSAL_PROMPT_TEXT = `请帮我检查电脑上已经装好的技能和 AI 助手同步情况，之后按下面顺序配合我干活：
1. 【先检查同步】确认我当前用的 AI 助手已经连上 OhMySkills 的本机技能库。如果还有本地技能没同步过来，先列出清单让我确认，再同步好（不会覆盖我原本自己写的文件）。
2. 【优先用现成的】听完我的需求后，先翻一下我电脑里已经有的技能，有能用的就直接照着做。
3. 【没有就去平台找】如果本机没有现成技能，帮我去 skills.sh、cursor.directory、Smithery 或 GitHub 找评价高、近期还在更新的开源技能，挑出 2 个对比优缺点并检查脚本安不安全，我确认后再下载到本机并同步给所有 AI 助手。
4. 【做完留下来】如果这次摸索出一套以后还会重复用的做法，问我一句要不要存成新技能，方便我下次换别的 AI 助手时直接接着用。

请先告诉我你现在能看到哪些本地技能，我准备好发任务了。`;

// 兼容旧引用：保留 GUIDE_PROMPT_MODES 映射到通用接入提示词
const GUIDE_PROMPT_MODES = {
  init: {
    id: 'init',
    label: '一键通用引导',
    hint: '— 一段话搞定本地检查、平台找技能与多助手同步',
    text: GUIDE_UNIVERSAL_PROMPT_TEXT
  }
};

const GUIDE_PROMPT_TEXT = GUIDE_UNIVERSAL_PROMPT_TEXT;

const GUIDE_COMMON_SCENES = [
  // 多助手同步 (4)
  {
    id: 'sync-new-assistant',
    category: 'sync',
    categoryLabel: '多助手同步',
    title: '新装了 AI 助手，把以前的技能带过去',
    tags: ['刚装软件', '同步'],
    prompt: '我刚装了一个新的 AI 助手，请帮我查看电脑里已经整理好的技能，先预览一遍同步清单，确认不会覆盖原来已有的配置后，把所有技能同步到这个新助手里。'
  },
  {
    id: 'sync-troubleshoot',
    category: 'sync',
    categoryLabel: '多助手同步',
    title: '技能在这个助手能用、另一个没反应',
    tags: ['排查', '修复'],
    prompt: '帮我查一下「{技能名称}」为什么在当前 AI 助手里没生效：看看它的存放路径对不对、触发说明清不清楚，检查完直接告诉我怎么修，或者帮我修复对齐。'
  },
  {
    id: 'sync-dedup-cleanup',
    category: 'sync',
    categoryLabel: '多助手同步',
    title: '本机多个文件夹有重复技能，合并整理',
    tags: ['去重', '清理'],
    prompt: '帮我扫一遍电脑里各个 AI 助手的技能目录，找出名字相同、版本不一样或者链接已经失效的技能，列出来让我看看哪个是最新版的，先备份旧文件再只留一份标准版。'
  },
  {
    id: 'sync-backup-restore',
    category: 'sync',
    categoryLabel: '多助手同步',
    title: '先备份再统一对齐全部助手的技能',
    tags: ['安全备份', '全端'],
    prompt: '准备把我本地所有的技能统一同步给本机所有 AI 助手。请先预览有哪些差异，帮我确认已有备份，再执行对齐，保证不会误删任何原有文件夹。'
  },

  // 找回对话 (4)
  {
    id: 'history-find-prompt',
    category: 'history',
    categoryLabel: '找回对话',
    title: '找回以前在别的助手里用过的好提示词',
    tags: ['找记录', '复用'],
    prompt: '我之前在别的 AI 助手里用「{关键词或任务名称}」跑通过一套不错的方法，但现在找不到了。请帮我结合 OhMySkills 对话记录里导出的内容或本地历史日志，把当时管用的提问方式提炼出来，改写成今天能直接用的模板。'
  },
  {
    id: 'history-save-as-skill',
    category: 'history',
    categoryLabel: '找回对话',
    title: '把刚才聊顺的步骤存成技能，全助手共用',
    tags: ['沉淀', '存技能'],
    prompt: '把我们刚才（或下面这段历史对话里）反复试出来的正确步骤、注意事项和检查清单，整理成一个标准的 SKILL.md 技能存进本机技能库，并同步给我的其他 AI 助手。'
  },
  {
    id: 'history-handoff-context',
    category: 'history',
    categoryLabel: '找回对话',
    title: '换另一个 AI 助手接着干，生成简短交接',
    tags: ['换助手', '交接'],
    prompt: '现在要换到另一个 AI 助手继续处理手头的任务。请把目前改过哪些文件、排除了哪些错误原因、还卡在哪一步以及接下来要验证什么，写成 300 字以内的交接说明，方便我直接复制过去接着做。'
  },
  {
    id: 'history-weekly-summary',
    category: 'history',
    categoryLabel: '找回对话',
    title: '汇总这周在不同助手里做完的事情',
    tags: ['周报', '复盘'],
    prompt: '结合我这周的本地代码提交记录，以及本机各个 AI 助手最近几天的对话主题，按项目帮我整理一份周报：这周做完了什么、解决了什么问题、下周准备做什么。'
  },

  // 技能平台 (4)
  {
    id: 'download-discover-install',
    category: 'download',
    categoryLabel: '技能平台',
    title: '本地没有这个能力，去技能平台找并装好',
    tags: ['热门', '找技能'],
    prompt: '我想实现「{具体需求，比如整理发票、写接口测试}」。先查查我电脑里有没有现成技能；没有的话，帮我去 skills.sh、cursor.directory、Smithery 和 GitHub 找用的人多、最近有更新的开源技能，对比 2 个候选后下载到本机并同步给所有 AI 助手。'
  },
  {
    id: 'download-security-check',
    category: 'download',
    categoryLabel: '技能平台',
    title: '网上下载的技能，启用前先查安不安全',
    tags: ['防偷传', '安全'],
    prompt: '在正式启用这个新下载的技能前，先帮我检查里面的说明和附带脚本：有没有删文件、改系统关键设置、读取本机密码密钥或者偷偷往外部网站发数据的代码，确认安全后再同步给其他助手。'
  },
  {
    id: 'download-github-import',
    category: 'download',
    categoryLabel: '技能平台',
    title: '把别人分享的 GitHub 技能链接装进本机',
    tags: ['GitHub', '导入'],
    prompt: '请帮我把这个开源技能地址导入电脑的技能库，检查里面的 SKILL.md 和附属脚本是否完整、安全，确认没问题后刷新本地列表并同步到我常用的 AI 助手：{贴入链接}'
  },
  {
    id: 'download-batch-update',
    category: 'download',
    categoryLabel: '技能平台',
    title: '看看以前下载的开源技能有没有新版',
    tags: ['检查更新', '维护'],
    prompt: '帮我查一下本机技能库里从开源平台下载来的技能，对比原仓库最近有没有修 Bug 或更新说明，先列出变动摘要给我看，我确认后再更新并重新同步。'
  },

  // 写代码查错 (4)
  {
    id: 'dev-project-setup',
    category: 'dev',
    categoryLabel: '写代码查错',
    title: '新建或接手项目，配好匹配的编码规范',
    tags: ['规范', '项目'],
    prompt: '帮我看看当前项目用了哪些技术栈，从我本机已有的技能里挑出最匹配的一套规范，避免把不相干的规则全塞进对话框里影响回答质量。'
  },
  {
    id: 'dev-debug-root-cause',
    category: 'dev',
    categoryLabel: '写代码查错',
    title: '遇到报错，按本地排障技能定位真实原因',
    tags: ['修 Bug', '排查'],
    prompt: '下面这个报错总是修不干净。先查查本机有没有调试或排障类技能，按步骤找出真正出问题的代码位置和触发条件，给出最小修改方案并帮我跑命令验证。'
  },
  {
    id: 'dev-code-review',
    category: 'dev',
    categoryLabel: '写代码查错',
    title: '提交代码前做一次风险检查和漏测提醒',
    tags: ['检查', '质量'],
    prompt: '用本机的代码审查技能帮我过一遍刚改完的内容：有没有重复逻辑、边界情况漏判、敏感信息泄露风险，以及还需要补哪几条最直接的测试。'
  },
  {
    id: 'dev-repo-tour',
    category: 'dev',
    categoryLabel: '写代码查错',
    title: '快速看懂一个陌生项目的结构',
    tags: ['读源码', '上手'],
    prompt: '我刚打开一个陌生代码库，帮我用简洁的大白话梳理出它的目录分工、核心启动入口、数据流向以及本地怎么跑起来。'
  },

  // 日常办公 (6)
  {
    id: 'office-meeting-minutes',
    category: 'office',
    categoryLabel: '日常办公',
    title: '会议录音文字整理出结论和待办',
    tags: ['会议', '待办'],
    prompt: '把下面这段零散的会议记录整理成三部分：已经拍板的结论、接下来谁在什么时候前要做什么待办、以及需要提前留意的风险。'
  },
  {
    id: 'office-pdf-summary',
    category: 'office',
    categoryLabel: '日常办公',
    title: '长文档、合同或行业报告快速抓重点',
    tags: ['文档', '提炼'],
    prompt: '快速读完下面这份长文档或合同，用 500 字以内告诉我核心讲了什么、有哪些关键数字对比，以及容易踩坑的条款。'
  },
  {
    id: 'office-excel-clean',
    category: 'office',
    categoryLabel: '日常办公',
    title: 'Excel / CSV 表格去重清洗并画统计图',
    tags: ['表格', '图表'],
    prompt: '帮我处理这份本地 Excel 或 CSV 数据：去掉重复行和明显异常值，按我需要的维度汇总统计，并输出一张清晰好懂的图表。'
  },
  {
    id: 'office-email-polish',
    category: 'office',
    categoryLabel: '日常办公',
    title: '把口语草稿改成得体的工作邮件',
    tags: ['邮件', '润色'],
    prompt: '把我下面写的这几句大白话草稿，改写为一封客气、干脆、不啰嗦的中文或英文工作邮件，让对方一眼看懂接下来要配合做什么。'
  },
  {
    id: 'office-video-script',
    category: 'office',
    categoryLabel: '日常办公',
    title: '写短视频口播稿和画面分镜提示',
    tags: ['短视频', '脚本'],
    prompt: '围绕这个主题帮我写一份短视频脚本：前 3 秒怎么留住人、逐字怎么念才像平时说话、以及每一段画面上放什么内容。'
  },
  {
    id: 'office-image-cover',
    category: 'office',
    categoryLabel: '日常办公',
    title: '抠图去背景或整理封面海报文案',
    tags: ['图片', '封面'],
    prompt: '找一个本地或开源图片处理技能，帮我把产品图背景去掉导出透明底，或者根据这组卖点生成高点击率的封面标题和排版建议。'
  }
];

let _activeGuideTab = 'quickstart';
let _activeGuideMode = 'init';
let _activeGuideSceneCat = 'all';
let _guideSceneSearch = '';
let _guideSceneIncludePrefix = true;

const GUIDE_OHMYSKILLS_PREFIX = '请先确认我电脑上已经整理好的本地技能，有现成的就直接用；如果没有，再去技能平台找评分高、安全的新技能下载到本地并同步给所有 AI 助手：';

const GUIDE_UNIVERSAL_PROMPT_TEXT_EN = `Please check the local skills and AI assistant sync status on my computer, then work with me in this order:
1. [Check Sync] Verify that my current AI assistant is connected to the local OhMySkills vault. If any local skills are not synced yet, list them for my confirmation before syncing (without overwriting my own custom files).
2. [Local First] When I give you a task, check my local skills first and apply any matching skill directly.
3. [Search Hubs] If no local skill matches, search skills.sh, cursor.directory, Smithery, or GitHub for well-rated, actively maintained open-source skills, compare the top 2 options, audit script safety, and install & sync across assistants once I confirm.
4. [Save Workflows] If we discover a reusable workflow, ask if I want to save it as a new skill so I can reuse it in other AI assistants later.

Tell me which local skills you can see right now—I'm ready to start.`;

const GUIDE_OHMYSKILLS_PREFIX_EN = 'First check my local skills; if a matching skill exists, use it directly. Otherwise, search public skill hubs for a high-rated, safe skill, install it locally, and sync across all AI assistants:';

const GUIDE_COMMON_SCENES_EN = {
  'sync-new-assistant': { categoryLabel: 'Sync', title: 'Sync existing skills to a newly installed AI assistant', tags: ['New App', 'Sync'], prompt: 'I just installed a new AI assistant. Please inspect my local skill vault, preview the sync list to ensure existing files are safe, and sync all skills to the new assistant.' },
  'sync-troubleshoot': { categoryLabel: 'Sync', title: 'Skill works in one assistant but not another', tags: ['Debug', 'Fix'], prompt: 'Check why "{skill_name}" is not triggering in my current AI assistant: verify its folder path and trigger description, then tell me how to fix or align it.' },
  'sync-dedup-cleanup': { categoryLabel: 'Sync', title: 'Deduplicate overlapping skills across folders', tags: ['Dedup', 'Clean'], prompt: 'Scan all AI assistant skill folders on my machine, find duplicate names, mismatched versions, or broken symlinks, back up old files, and keep one canonical version.' },
  'sync-backup-restore': { categoryLabel: 'Sync', title: 'Back up first, then align all assistants', tags: ['Backup', 'All'], prompt: 'Prepare to sync all my local skills across every installed AI assistant. Preview the diff first, confirm backups are in place, and align without deleting custom folders.' },
  'history-find-prompt': { categoryLabel: 'History', title: 'Recover a great prompt used in another assistant', tags: ['Search', 'Reuse'], prompt: 'I previously solved "{keyword_or_task}" well in another AI assistant. Search my OhMySkills chat logs and distill that working prompt into a reusable template for today.' },
  'history-save-as-skill': { categoryLabel: 'History', title: 'Turn a working chat into a reusable SKILL.md', tags: ['Save', 'Skill'], prompt: 'Extract the verified steps, caveats, and checklist from this conversation into a standard SKILL.md skill in my local vault and sync it to my other AI assistants.' },
  'history-handoff-context': { categoryLabel: 'History', title: 'Generate a short handoff note for another assistant', tags: ['Handoff', 'Brief'], prompt: 'I am switching to another AI assistant for this task. Summarize modified files, ruled-out causes, current blocker, and next verification step in under 300 words.' },
  'history-weekly-summary': { categoryLabel: 'History', title: 'Compile a weekly report across assistants', tags: ['Report', 'Review'], prompt: 'Combine this week\'s local git commits with recent chat topics across my AI assistants and draft a project-by-project weekly summary (done, fixed, next).' },
  'download-find-best': { categoryLabel: 'Skill Hubs', title: 'Find & compare top skills for a task', tags: ['Search', 'Compare'], prompt: 'Search skills.sh, cursor.directory, Smithery, and GitHub for "{task_or_domain}" skills. Compare the top 2 by stars and recent updates, audit safety, and install on my confirmation.' },
  'download-security-audit': { categoryLabel: 'Skill Hubs', title: 'Audit a third-party skill before installing', tags: ['Security', 'Audit'], prompt: 'Before installing this third-party skill, inspect its SKILL.md and scripts for hidden network calls, credential access, or destructive commands, and give a clear verdict.' },
  'download-update-hub': { categoryLabel: 'Skill Hubs', title: 'Check installed hub skills for updates', tags: ['Update', 'Sync'], prompt: 'Check which installed skills came from public hubs, see if newer versions exist, summarize any breaking changes, and update & re-sync after I confirm.' },
  'download-create-custom': { categoryLabel: 'Skill Hubs', title: 'Scaffold a new custom skill from scratch', tags: ['Create', 'Template'], prompt: 'Create a clean SKILL.md skill for "{workflow_name}" with clear trigger rules, step-by-step instructions, and verification checks, then sync it across all assistants.' },
  'dev-bug-root-cause': { categoryLabel: 'Coding', title: 'Trace root cause of an error or stack trace', tags: ['Debug', 'Root Cause'], prompt: 'Trace the root cause of this error instead of patching symptoms. Identify the exact failing boundary, list verified evidence, and propose the minimal fix.' },
  'dev-code-review': { categoryLabel: 'Coding', title: 'Review my current diff before committing', tags: ['Review', 'Quality'], prompt: 'Review my current git diff for correctness bugs, edge cases, security risks, and unnecessary complexity. Keep feedback concise and actionable.' },
  'dev-write-tests': { categoryLabel: 'Coding', title: 'Add targeted unit / integration tests', tags: ['Testing', 'Verify'], prompt: 'Write focused tests covering the happy path and key edge/error cases for the recent changes, then run them and report the exact results.' },
  'dev-refactor-safe': { categoryLabel: 'Coding', title: 'Safely refactor a complex module', tags: ['Refactor', 'Clean'], prompt: 'Refactor this module to eliminate duplication and flatten nesting while preserving all public interfaces and behavior. Verify with existing tests.' },
  'office-weekly-report': { categoryLabel: 'Office', title: 'Turn scattered notes into a weekly report', tags: ['Report', 'Writing'], prompt: 'Organize these raw notes and commit logs into a crisp weekly report with Key Outcomes, In Progress, Risks, and Next Week Plan.' },
  'office-meeting-minutes': { categoryLabel: 'Office', title: 'Extract action items from meeting notes', tags: ['Meeting', 'TODO'], prompt: 'Turn this meeting transcript into structured minutes: Decisions Made, Action Items (Owner + Deadline), and Open Questions.' },
  'office-doc-polish': { categoryLabel: 'Office', title: 'Rewrite technical notes into clear prose', tags: ['Writing', 'Polish'], prompt: 'Rewrite this technical draft into clear, concise, human-sounding documentation without jargon or filler.' },
  'office-mermaid-chart': { categoryLabel: 'Office', title: 'Generate a clean architecture or flow diagram', tags: ['Diagram', 'Mermaid'], prompt: 'Turn this workflow description into a clean Mermaid flowchart/sequence diagram with clear node labels and error branches.' },
  'office-video-script': { categoryLabel: 'Office', title: 'Write a short video script & storyboard', tags: ['Video', 'Script'], prompt: 'Write a short video script for this topic: a 3-second hook, natural spoken lines, and visual cues for each scene.' },
  'office-image-cover': { categoryLabel: 'Office', title: 'Remove image background or draft cover copy', tags: ['Image', 'Cover'], prompt: 'Use a local or open-source image skill to remove the product background cleanly, or draft high-CTR cover headlines and layout suggestions.' }
};

function switchGuideMainTab(tabName) {
  if (tabName === 'scenarios') {
    _activeGuideTab = 'scenarios';
    if (typeof switchMainTab === 'function') {
      switchMainTab('scenarios');
    }
    return;
  }
  _activeGuideTab = 'quickstart';
  if (typeof switchMainTab === 'function') {
    switchMainTab('guide');
  }
}

function getActiveGuidePromptText() {
  return _isZh() ? GUIDE_UNIVERSAL_PROMPT_TEXT : GUIDE_UNIVERSAL_PROMPT_TEXT_EN;
}

function selectGuidePromptMode(modeId) {
  _activeGuideMode = modeId || 'init';
  renderGuidePromptMode();
}

function renderGuidePromptMode() {
  const box = document.getElementById('guidePromptBox');
  if (box) box.textContent = getActiveGuidePromptText();
}

function setGuideSceneCategory(cat) {
  _activeGuideSceneCat = cat || 'all';
  renderGuideCommonScenes();
}

function filterGuideScenes(query) {
  _guideSceneSearch = String(query || '').trim().toLowerCase();
  renderGuideCommonScenes();
}

function toggleGuideScenePrefix(checked) {
  _guideSceneIncludePrefix = Boolean(checked);
  renderGuideCommonScenes();
}

function getGuideSceneCopyText(scene) {
  if (!scene) return '';
  const enScene = !_isZh() && GUIDE_COMMON_SCENES_EN[scene.id];
  const promptText = enScene ? enScene.prompt : scene.prompt;
  if (!_guideSceneIncludePrefix) return promptText;
  const prefix = _isZh() ? GUIDE_OHMYSKILLS_PREFIX : GUIDE_OHMYSKILLS_PREFIX_EN;
  return `${prefix}\n${promptText}`;
}

function copyGuideScenePrompt(sceneId, btnEl) {
  const scene = GUIDE_COMMON_SCENES.find(item => item.id === sceneId);
  if (!scene) return;
  const text = getGuideSceneCopyText(scene);
  Toast.copy(text, true);
  if (btnEl) {
    const labelEl = btnEl.querySelector('[data-copy-label]');
    if (labelEl) {
      const prev = labelEl.textContent;
      labelEl.textContent = _bi('已复制', 'Copied');
      setTimeout(() => {
        labelEl.textContent = prev;
      }, 1200);
    }
  }
}

function renderGuideCommonScenes() {
  const grid = document.getElementById('guideCommonScenesGrid');
  if (!grid) return;

  const catLabels = {
    all: { zh: '全部场景', en: 'All' },
    sync: { zh: '多助手同步', en: 'Sync' },
    history: { zh: '找回对话', en: 'History' },
    download: { zh: '技能平台', en: 'Skill Hubs' },
    dev: { zh: '写代码查错', en: 'Coding' },
    office: { zh: '日常办公', en: 'Office' }
  };

  document.querySelectorAll('.guide-scene-cat-btn').forEach(btn => {
    const cat = btn.getAttribute('data-scene-cat');
    const isActive = cat === _activeGuideSceneCat;
    const catCount = cat === 'all' ? GUIDE_COMMON_SCENES.length : GUIDE_COMMON_SCENES.filter(s => s.category === cat).length;
    if (catLabels[cat]) {
      btn.textContent = `${_isZh() ? catLabels[cat].zh : catLabels[cat].en} (${catCount})`;
    }
    if (isActive) {
      btn.className = 'guide-scene-cat-btn active px-3 py-1 rounded-full text-xs font-bold bg-brand-600 text-white shadow-sm transition';
      btn.removeAttribute('style');
    } else {
      btn.className = 'guide-scene-cat-btn px-3 py-1 rounded-full text-xs font-medium border transition hover:border-emerald-500/40';
      btn.setAttribute('style', 'background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-primary);');
    }
  });

  const filtered = GUIDE_COMMON_SCENES.filter(scene => {
    const catMatch = _activeGuideSceneCat === 'all' || scene.category === _activeGuideSceneCat;
    if (!catMatch) return false;
    if (!_guideSceneSearch) return true;
    const enScene = GUIDE_COMMON_SCENES_EN[scene.id];
    const haystack = `${scene.title} ${scene.categoryLabel} ${scene.tags.join(' ')} ${scene.prompt} ${enScene ? `${enScene.title} ${enScene.categoryLabel} ${enScene.tags.join(' ')} ${enScene.prompt}` : ''}`.toLowerCase();
    return haystack.includes(_guideSceneSearch);
  });

  const countBadge = document.getElementById('guideScenesCountBadge');
  if (countBadge) {
    countBadge.textContent = _bi(`共 ${filtered.length} 条`, `${filtered.length} prompts`);
  }

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="col-span-full p-6 rounded-xl border text-center text-xs" style="background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);">${_bi(`未找到匹配的常用场景，可清空搜索词或切换分类查看全部 ${GUIDE_COMMON_SCENES.length} 个高频提示词。`, `No matching scenarios found. Clear search or switch category to view all ${GUIDE_COMMON_SCENES.length} prompts.`)}</div>`;
    return;
  }

  const catColorMap = {
    sync: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
    history: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30',
    download: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
    dev: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
    office: 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30'
  };

  grid.innerHTML = filtered.map(scene => {
    const catBadgeCls = catColorMap[scene.category] || 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30';
    const enScene = !_isZh() && GUIDE_COMMON_SCENES_EN[scene.id];
    const displayCat = enScene ? enScene.categoryLabel : scene.categoryLabel;
    const displayTitle = enScene ? enScene.title : scene.title;
    const displayTags = enScene ? enScene.tags : scene.tags;
    const displayPrompt = enScene ? enScene.prompt : scene.prompt;
    return `
      <div class="p-3 rounded-xl border transition hover:border-emerald-500/50 flex flex-col justify-between gap-2.5 group" style="background: var(--surface-subtle); border-color: var(--border-subtle);">
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border flex-shrink-0 ${catBadgeCls}">${displayCat}</span>
              <span class="text-xs font-bold truncate" style="color: var(--ink-primary);">${displayTitle}</span>
            </div>
            <div class="flex items-center gap-1 flex-shrink-0">
              ${displayTags.map(t => `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono border" style="background: var(--surface-input); border-color: var(--border-subtle); color: var(--ink-secondary);">${t}</span>`).join('')}
            </div>
          </div>
          <p class="text-[11px] leading-relaxed select-text" style="color: var(--ink-secondary);">${displayPrompt}</p>
        </div>
        <div class="flex items-center justify-end pt-1 border-t" style="border-color: var(--border-subtle);">
          <button type="button" data-oms-on-click="copyGuideScenePrompt('${scene.id}', this)" class="pressable px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition flex items-center space-x-1 hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-300" style="background: var(--surface-input); border-color: var(--border-subtle); color: var(--ink-primary);">
            <i data-lucide="copy" class="w-3 h-3 text-emerald-500"></i>
            <span data-copy-label>${_bi('复制这段提示词', 'Copy Prompt')}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');

  refreshIcons(grid);
}

function renderGuideWorkspace() {
  renderGuidePromptMode();
  renderGuideCommonScenes();
}

function copyGuidePrompt() {
  Toast.copy(getActiveGuidePromptText(), true);
}

function copyGuidePromptAndGo() {
  Toast.copy(getActiveGuidePromptText(), true);
  setTimeout(() => {
    switchMainTab('skills');
  }, 350);
}


if (typeof module !== 'undefined' && module.exports) { module.exports = { GUIDE_PROMPT_TEXT, copyGuidePrompt, copyGuidePromptAndGo }; }
