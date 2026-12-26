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

let _skillSearchTimer = null;
function handleSkillSearch(val) {
  clearTimeout(_skillSearchTimer);
  _skillSearchTimer = setTimeout(() => {
    AnalyticsEngine.setSkillSearch(val);
  }, 220);
}

function handleSkillSort(val) {
  AnalyticsEngine.setSkillSort(val);
}

function clearSkillSearch() {
  const input = document.getElementById("skillSearchInput");
  if (input) input.value = "";
  AnalyticsEngine.setSkillSearch("");
}

function resetSkillFilters() {
  AnalyticsEngine.resetSkillFilters();
}

function setSessionEditorFilter(ed) {
  AnalyticsEngine.setSessionEditorFilter(ed);
}

function setSessionSkillFilter(skill) {
  AnalyticsEngine.setSessionSkillFilter(skill);
}

function setSessionViewMode(mode) {
  AnalyticsEngine.setSessionViewMode(mode);
}

function setSessionAssocFilter(assoc) {
  AnalyticsEngine.setSessionAssocFilter(assoc);
}

function toggleHasResponseFilter() {
  AnalyticsEngine.toggleHasResponseFilter();
}

function closeSessionPage() {
  AnalyticsEngine.closeSessionPage();
}

let _sessionSearchTimer = null;
function handleSessionPromptSearch(val) {
  const clearBtn = document.getElementById("sessionSearchClearBtn");
  if (clearBtn) {
    if (val && val.trim().length > 0) {
      clearBtn.classList.remove("hidden");
    } else {
      clearBtn.classList.add("hidden");
    }
  }
  clearTimeout(_sessionSearchTimer);
  _sessionSearchTimer = setTimeout(() => {
    AnalyticsEngine.setSessionSearch(val);
  }, 220);
}

async function reloadAllLocalData() {
  try {
    const scanned = await AnalyticsEngine.refreshViaScan();
    Toast.show(scanned ? "已完成本机冷库与多端会话扫描" : "本地技能库与会话数据已重新加载");
  } catch (err) {
    Toast.show(err.message || String(err), "warn", 3500);
  }
}

async function runColdStartScan() {
  await reloadAllLocalData();
}

async function runColdStartSync() {
  try {
    if (typeof EngineBridge !== 'undefined' && EngineBridge.isNative()) {
      const report = await EngineBridge.syncSkills(false, null);
      const created = (report.editors || []).reduce((acc, e) => acc + (e.created || 0), 0);
      Toast.show(`同步完成：新建 ${created} 项技能软链`);
    } else {
      Toast.show("请在终端执行 ohmyskills sync", "warn");
    }
  } catch (err) {
    Toast.show(err.message || String(err), "warn", 3500);
  }
}

// Side Drawer Inspector Functions
function openSkillInspector(skillName, fallbackSkill = null, options = {}) {
  let s = AnalyticsEngine.getFusedSkill ? AnalyticsEngine.getFusedSkill(skillName) : null;
  if (!s && fallbackSkill) {
    s = fallbackSkill;
  }
  if (!s) {
    s = {
      name: skillName || "未知技能",
      skill_type: "custom",
      description: "该技能当前仅在端内调用统计中出现，本地未检测到对应的 SKILL.md 元数据文件。",
      triggers: [],
      top_prompts: [],
      total_count: 0,
      by_editor: {}
    };
  }

  const escapeHtml = AnalyticsEngine.escapeHtml || (str => String(str || ''));
  const escapeQuotes = AnalyticsEngine.escapeQuotes || (str => String(str || '').replace(/\\/g, '\\x5c').replace(/'/g, '\\x27').replace(/"/g, '\\x22').replace(/</g, '\\x3c').replace(/>/g, '\\x3e').replace(/&/g, '\\x26').replace(/[\r\n]/g, ' '));
  const isMeaninglessPrompt = AnalyticsEngine.isMeaninglessPrompt || (p => false);
  const formatExecutablePrompt = AnalyticsEngine.formatExecutablePrompt || ((name, p) => p);
  const hlQuery = String((options && options.highlightQuery) || "").trim();
  const renderHighlighted = (txt) => (hlQuery && typeof AnalyticsEngine.highlightKeywords === 'function')
    ? AnalyticsEngine.highlightKeywords(txt, hlQuery)
    : escapeHtml(txt);

  const drawer = document.getElementById("skillPopover");
  if (drawer) drawer.classList.remove("drawer-wide");
  document.querySelectorAll(".session-turn-card.active-turn-inspect").forEach(el => el.classList.remove("active-turn-inspect"));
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

  if (nameEl) nameEl.innerHTML = renderHighlighted(s.name);

  // Type Badge (Builtin vs Custom)
  if (typeBadgeEl) {
    if (s.skill_type === 'builtin') {
      typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold";
      typeBadgeEl.textContent = _bi("官方内置技能", "Official Built-in");
    } else {
      typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold";
      typeBadgeEl.textContent = _bi("用户自定义技能", "Custom Skill");
    }
  }

  // Language Detection & Priority Translation in Inspector
  const currentLang = (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : 'zh';
  const trans = (typeof SkillTranslator !== 'undefined' && SkillTranslator.translateSkill)
    ? SkillTranslator.translateSkill(s, currentLang)
    : { isDifferent: false, displayDesc: s.description, originalDesc: s.description, originalLang: 'en' };

  if (trans.isDifferent) {
    if (transBadgeEl) {
      transBadgeEl.textContent = _bi(`当前语言翻译 (${trans.originalLang.toUpperCase()} → ${currentLang.toUpperCase()})`, `Translated (${trans.originalLang.toUpperCase()} → ${currentLang.toUpperCase()})`);
      transBadgeEl.classList.remove("hidden");
    }
    if (descEl) descEl.innerHTML = renderHighlighted(trans.displayDesc);
    if (origBlockEl && origDescEl) {
      origDescEl.innerHTML = renderHighlighted(trans.originalDesc);
      origBlockEl.classList.remove("hidden");
    }
  } else {
    if (transBadgeEl) transBadgeEl.classList.add("hidden");
    if (descEl) descEl.innerHTML = renderHighlighted(s.description || _bi("暂无描述", "No description"));
    if (origBlockEl) origBlockEl.classList.add("hidden");
  }

  if (triggersEl) {
    triggersEl.innerHTML = (s.triggers || []).map(t =>
      `<span class="px-2 py-0.5 rounded bg-dark-800 text-slate-300 border border-dark-700 font-mono text-[11px]">${renderHighlighted(t)}</span>`
    ).join("");
  }

  if (promptsEl) {
    const sortedPrompts = [];
    if (s.top_prompts) {
      s.top_prompts.forEach(p => {
        if (!isMeaninglessPrompt(p.prompt)) {
          const execPrompt = formatExecutablePrompt(s.name, p.prompt);
          if (!sortedPrompts.some(sp => sp.text === execPrompt)) {
            sortedPrompts.push({ text: execPrompt, raw: p.prompt, tag: _bi(`已实测 ${p.count || 1} 次`, `Used ${p.count || 1}x`) });
          }
        }
      });
    }
    if (s.preset_prompts) {
      s.preset_prompts.forEach(p => {
        const execPrompt = formatExecutablePrompt(s.name, p.prompt);
        if (!sortedPrompts.some(sp => sp.text === execPrompt)) {
          sortedPrompts.push({ text: execPrompt, raw: p.prompt, tag: p.title || _bi('标准调度句式', 'Standard Prompt') });
        }
      });
    }
    if (sortedPrompts.length === 0) {
      const trigger = (s.triggers && s.triggers.length > 0) ? s.triggers[0] : s.name;
      sortedPrompts.push({
        text: _bi(`使用 ohmyskills 调度 ${s.name} 技能：触发意图 ${trigger}`, `Use ohmyskills to invoke ${s.name}: ${trigger}`),
        raw: trigger,
        tag: _bi('推荐意图', 'Suggested')
      });
    }

    promptsEl.innerHTML = sortedPrompts.map(p => {
      const isLong = p.text.length > 200;
      const preview = isLong ? p.text.slice(0, 200) + '...' : p.text;
      const copyAct = AnalyticsEngine.registerAction('copy', { text: p.text });
      const openAct = isLong ? AnalyticsEngine.registerAction('openPrompt', { title: _bi(`${s.name} 完整指令`, `${s.name} Full Prompt`), text: p.text, meta: _bi(`技能: ${s.name}`, `Skill: ${s.name}`) }) : '';
      return `
        <div data-oms-action="${copyAct}" class="p-3 rounded-lg bg-dark-950 hover:bg-dark-900 border border-dark-800 hover:border-emerald-500/50 cursor-pointer transition space-y-1.5 group" title="${isLong ? _bi('超过200字，点击复制或在抽屉展开', 'Over 200 chars, click to copy or expand') : _bi('点击直接复制标准指令', 'Click to copy prompt')}">
          <div class="flex items-center justify-between text-[10px]">
            <span class="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">${escapeHtml(p.tag)}</span>
            <span class="text-emerald-400 group-hover:underline flex items-center space-x-1 font-mono text-[11px]">
              <i data-lucide="copy" class="w-3 h-3"></i>
              <span>${_bi('复制标准指令', 'Copy Prompt')}</span>
            </span>
          </div>
          <p class="text-slate-200 text-xs leading-relaxed font-mono select-text break-words">${renderHighlighted(preview)}</p>
          ${isLong ? `<button data-oms-action="${openAct}" data-oms-stop="1" class="text-amber-400 hover:text-amber-300 text-[10px] underline font-sans font-semibold">[${_bi('超过200字，点击查看全文', 'View full prompt')}]</button>` : ''}
        </div>
      `;
    }).join("");
  }

  if (drawer) {
    drawer.classList.add("active");
    refreshIcons(drawer);
    if (hlQuery) {
      requestAnimationFrame(() => {
        const firstMark = drawer.querySelector("mark");
        if (firstMark && typeof firstMark.scrollIntoView === "function") {
          firstMark.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }
  }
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
  if (fullPromptBody) {
    fullPromptBody.className = "p-4 rounded-xl bg-dark-950 border border-dark-800/80 text-slate-200 text-xs leading-relaxed select-text max-h-[65vh] overflow-y-auto formatted-markdown";
    fullPromptBody.innerHTML = renderMarkdown(promptText);
  }
  if (fullPromptCopyBtn) {
    fullPromptCopyBtn.onclick = () => Toast.copy(promptText);
  }

  if (drawer) {
    drawer.classList.add("drawer-wide");
    drawer.classList.add("active");
    refreshIcons(drawer);
  }
}

function openSessionTurnInspector(sessionId, turnIndex) {
  const g = AnalyticsEngine.getSessionGroup ? AnalyticsEngine.getSessionGroup(sessionId) : null;
  if (!g || !Array.isArray(g.messages)) return;
  const idx = Number(turnIndex);
  const m = g.messages[idx];
  if (!m) return;

  document.querySelectorAll(".session-turn-card.active-turn-inspect").forEach(el => el.classList.remove("active-turn-inspect"));
  const turnKey = `${g.session_id}::${idx}`;
  document.querySelectorAll(".session-turn-card").forEach(el => {
    if (el.getAttribute("data-turn-key") === turnKey) {
      el.classList.add("active-turn-inspect");
    }
  });

  const editorLabel = AnalyticsEngine.getEditorDisplayName ? AnalyticsEngine.getEditorDisplayName(g.editor) : (g.editor || "AI 助手");
  const skills = (m.matched_skill || '').split(',').map(s => s.trim()).filter(Boolean);
  const shortSid = String(g.session_id || '').slice(0, 8);
  const title = `轮次 #${m.step_index} 问答详情`;
  const meta = `${m.formatted_time || ''} · 共 ${g.messages.length} 轮${shortSid ? ` · ${shortSid}` : ''}`;

  openResponseInspector(title, m.assistant_response || '', meta, {
    badge: editorLabel,
    prompt: m.user_prompt || '',
    images: Array.isArray(m.images) ? m.images : [],
    skills,
    onPrev: idx > 0 ? () => openSessionTurnInspector(sessionId, idx - 1) : null,
    onNext: idx < g.messages.length - 1 ? () => openSessionTurnInspector(sessionId, idx + 1) : null
  });
}

function openResponseInspector(title, responseText, meta = '', options = {}) {
  const drawer = document.getElementById("skillPopover");
  const nameEl = document.getElementById("popover-skill-name");
  const typeBadgeEl = document.getElementById("popover-skill-type-badge");
  const descContainer = document.getElementById("popover-desc-container");
  const triggersSection = document.getElementById("popover-triggers-section");
  const promptsSection = document.getElementById("popover-prompts-section");
  const fullPromptContainer = document.getElementById("popover-fullprompt-container");
  const responseContainer = document.getElementById("popover-response-container");
  const responseMeta = document.getElementById("popover-response-meta");
  const responseSkillsEl = document.getElementById("popover-response-skills");
  const prevBtn = document.getElementById("popover-response-prev-btn");
  const nextBtn = document.getElementById("popover-response-next-btn");
  const promptSection = document.getElementById("popover-response-prompt-section");
  const promptCountEl = document.getElementById("popover-response-prompt-count");
  const promptBodyEl = document.getElementById("popover-response-prompt-body");
  const copyPromptBtn = document.getElementById("popover-response-copy-prompt-btn");
  const answerCountEl = document.getElementById("popover-response-answer-count");
  const responseBody = document.getElementById("popover-response-body");
  const responseCopyBtn = document.getElementById("popover-response-copy-btn");

  if (!drawer) return;

  const rawResp = String(responseText || '');
  const rawPrompt = options && typeof options.prompt === 'string' ? options.prompt : '';
  const hasPrompt = rawPrompt.trim().length > 0;
  const hasResp = rawResp.trim().length > 0;
  const escapeHtml = AnalyticsEngine.escapeHtml || (str => String(str || ''));

  if (nameEl) nameEl.textContent = title || "问答详情";
  if (typeBadgeEl) {
    typeBadgeEl.className = "text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 font-bold whitespace-nowrap flex-shrink-0";
    typeBadgeEl.textContent = (options && options.badge) ? options.badge : "问答详情";
  }

  if (descContainer) descContainer.classList.add("hidden");
  if (triggersSection) triggersSection.classList.add("hidden");
  if (promptsSection) promptsSection.classList.add("hidden");
  if (fullPromptContainer) fullPromptContainer.classList.add("hidden");

  if (responseContainer) responseContainer.classList.remove("hidden");
  if (responseMeta) {
    const countLabel = hasPrompt
      ? `问 ${rawPrompt.length} 字 · 答 ${rawResp.length} 字`
      : `共 ${rawResp.length} 字符`;
    responseMeta.textContent = meta ? `${meta} · ${countLabel}` : countLabel;
  }

  if (responseSkillsEl) {
    const skills = Array.isArray(options && options.skills) ? options.skills.filter(Boolean) : [];
    responseSkillsEl.innerHTML = skills.map(s => `<span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-semibold">${escapeHtml(s)}</span>`).join('');
  }

  if (prevBtn) {
    if (options && typeof options.onPrev === 'function') {
      prevBtn.classList.remove("hidden");
      prevBtn.onclick = options.onPrev;
    } else {
      prevBtn.classList.add("hidden");
      prevBtn.onclick = null;
    }
  }
  if (nextBtn) {
    if (options && typeof options.onNext === 'function') {
      nextBtn.classList.remove("hidden");
      nextBtn.onclick = options.onNext;
    } else {
      nextBtn.classList.add("hidden");
      nextBtn.onclick = null;
    }
  }

  if (promptSection) {
    if (hasPrompt) {
      promptSection.classList.remove("hidden");
      if (promptCountEl) promptCountEl.textContent = `${rawPrompt.length} 字`;
      if (promptBodyEl) promptBodyEl.innerHTML = renderMarkdown(rawPrompt);
      if (copyPromptBtn) copyPromptBtn.onclick = () => Toast.copy(rawPrompt);
    } else {
      promptSection.classList.add("hidden");
    }
  }

  const imagesContainer = document.getElementById("popover-response-images");
  if (imagesContainer) {
    const imgs = Array.isArray(options && options.images) ? options.images.filter(Boolean) : [];
    if (imgs.length > 0 && hasPrompt) {
      imagesContainer.classList.remove("hidden");
      imagesContainer.innerHTML = imgs.map((imgPath, i) => {
        const fileName = AnalyticsEngine.pathBasename(imgPath, `image-${i + 1}`);
        return `
          <div data-oms-img-idx="${i}" class="rounded-lg border p-2 flex items-center space-x-2.5 max-w-[270px] transition" style="background: var(--surface-card); border-color: var(--border-subtle);" title="${escapeHtml(imgPath)}">
            <div class="w-12 h-12 rounded-md overflow-hidden flex items-center justify-center flex-shrink-0 bg-slate-500/10 text-[10px] font-mono opacity-70" data-img-slot>加载中</div>
            <div class="min-w-0 flex-1 space-y-0.5">
              <div class="text-[11px] font-mono font-medium truncate" style="color: var(--ink-primary);">${escapeHtml(fileName)}</div>
              <div class="text-[10px] font-mono opacity-70 truncate" data-img-status style="color: var(--ink-secondary);">关联图片 #${i + 1}</div>
            </div>
          </div>
        `;
      }).join('');
      imgs.forEach(async (imgPath, i) => {
        const card = imagesContainer.querySelector(`[data-oms-img-idx="${i}"]`);
        const slot = card ? card.querySelector('[data-img-slot]') : null;
        const statusEl = card ? card.querySelector('[data-img-status]') : null;
        if (!card || !slot) return;
        const res = (typeof EngineBridge !== 'undefined' && EngineBridge.readLocalImageDataUrl)
          ? await EngineBridge.readLocalImageDataUrl(imgPath)
          : { ok: false, reason: 'non_native' };
        if (res && res.ok && res.dataUrl) {
          slot.className = "w-14 h-14 rounded-md overflow-hidden flex-shrink-0 border";
          slot.style.borderColor = "var(--border-subtle)";
          slot.innerHTML = `<img src="${res.dataUrl}" alt="${escapeHtml(imgPath)}" class="w-full h-full object-cover" />`;
          if (statusEl) statusEl.textContent = "点击放大查看";
          card.classList.add("cursor-zoom-in", "hover:border-emerald-500/50");
          card.onclick = () => openImageLightbox(res.dataUrl, imgPath);
        } else {
          const isNonNative = res && res.reason === 'non_native';
          card.classList.add("border-dashed", "opacity-85");
          slot.className = "w-12 h-12 rounded-md flex items-center justify-center flex-shrink-0 bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/25";
          slot.innerHTML = `<i data-lucide="image-off" class="w-5 h-5"></i>`;
          if (statusEl) {
            statusEl.className = "text-[10px] font-mono text-amber-700 dark:text-amber-300 truncate";
            statusEl.textContent = isNonNative ? "仅桌面端可预览本地图" : "原图片已丢失或被清理";
          }
          const copyBtn = document.createElement("button");
          copyBtn.type = "button";
          copyBtn.className = "px-1.5 py-0.5 rounded border text-[10px] font-mono flex-shrink-0 opacity-80 hover:opacity-100 transition";
          copyBtn.style.cssText = "background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);";
          copyBtn.textContent = "复制路径";
          copyBtn.onclick = (ev) => {
            ev.stopPropagation();
            Toast.copy(imgPath);
          };
          card.appendChild(copyBtn);
          refreshIcons(card);
        }
      });
    } else {
      imagesContainer.classList.add("hidden");
      imagesContainer.innerHTML = "";
    }
  }

  if (answerCountEl) answerCountEl.textContent = hasResp ? `${rawResp.length} 字` : '0 字';
  if (responseBody) {
    responseBody.innerHTML = hasResp
      ? renderMarkdown(rawResp)
      : '<div class="py-6 text-center text-xs font-mono opacity-65" style="color: var(--ink-secondary);">该历史轮次未记录 AI 文本回答（或属于自动化工具调用）</div>';
  }
  if (responseCopyBtn) {
    if (hasResp) {
      responseCopyBtn.classList.remove("hidden");
      responseCopyBtn.onclick = () => Toast.copy(rawResp);
    } else {
      responseCopyBtn.classList.add("hidden");
      responseCopyBtn.onclick = null;
    }
  }

  drawer.classList.add("drawer-wide");
  drawer.classList.add("active");
  const scrollBody = drawer.querySelector(".overflow-y-auto");
  if (scrollBody) scrollBody.scrollTop = 0;
  refreshIcons(drawer);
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
  if (drawer) {
    drawer.classList.remove("active");
    drawer.classList.remove("drawer-wide");
  }
  document.querySelectorAll(".session-turn-card.active-turn-inspect").forEach(el => el.classList.remove("active-turn-inspect"));
}

function openImageLightbox(dataUrl, imgPath = '') {
  const modal = document.getElementById("imageLightboxModal");
  const imgEl = document.getElementById("imageLightboxImg");
  const titleEl = document.getElementById("imageLightboxTitle");
  const pathEl = document.getElementById("imageLightboxPath");
  const copyBtn = document.getElementById("imageLightboxCopyPathBtn");
  if (!modal || !imgEl) return;

  const fileName = AnalyticsEngine.pathBasename(imgPath, '图片预览');
  imgEl.src = dataUrl;
  if (titleEl) titleEl.textContent = fileName;
  if (pathEl) pathEl.textContent = imgPath || '';
  if (copyBtn) {
    copyBtn.onclick = () => Toast.copy(imgPath || '');
  }
  modal.classList.remove("hidden");
  modal.classList.add("flex");
  refreshIcons(modal);
  if (window.RegistryView && typeof window.RegistryView.load === "function") {
    window.RegistryView.load();
  }
}

function closeImageLightbox() {
  const modal = document.getElementById("imageLightboxModal");
  const imgEl = document.getElementById("imageLightboxImg");
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
  if (imgEl) imgEl.src = "";
  if (typeof window !== 'undefined' && typeof window.flushPendingUpdatePrompt === 'function') {
    window.flushPendingUpdatePrompt();
  }
}
if (typeof window !== 'undefined') {
  window.openImageLightbox = openImageLightbox;
  window.closeImageLightbox = closeImageLightbox;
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
      <div class="prism-surface-card p-4 rounded-xl hover:border-emerald-500/50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 group">
        <div class="space-y-1">
          <div class="flex items-center space-x-2">
            <span class="font-mono font-bold text-sm" style="color: var(--ink-primary);">${p.name}</span>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">${p.tag}</span>
            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded opacity-75" style="background: var(--surface-subtle);">${p.badge}</span>
          </div>
          <p class="text-xs leading-relaxed font-sans" style="color: var(--ink-secondary);">${p.desc}</p>
        </div>
        <a href="${p.url}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-300 hover:text-white border border-emerald-500/30 text-xs font-mono font-semibold transition flex items-center space-x-1.5 flex-shrink-0 self-start sm:self-auto shadow-sm">
          <span>访问站点</span>
          <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
        </a>
      </div>
    `).join("");
  }

  modal.classList.remove("hidden");
  modal.classList.add("flex");
  refreshIcons(modal);
}

function closeRegistriesModal() {
  const modal = document.getElementById("registriesModal");
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
}


if (typeof module !== 'undefined' && module.exports) { module.exports = { openResponseInspector, toggleAnswerPreview }; }
