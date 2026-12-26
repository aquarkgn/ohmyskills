/**
 * OhMySkills - Markdown, Search Highlight & Collapsible Box Helpers
 * Extracted from analytics.js to keep core engine maintainable while preserving
 * identical global/CommonJS behavior and CSP compliance.
 */
(function (root) {
  function _getRefreshIcons(node) {
    if (typeof refreshIcons === 'function') return refreshIcons(node);
    if (root && typeof root.refreshIcons === 'function') return root.refreshIcons(node);
  }

  function sanitizePromptText(str) {
    if (!str || typeof str !== 'string') return "";
    let out = str
      .replace(/<task-notification>[\s\S]*?<\/task-notification>/gi, '')
      .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, '')
      .replace(/<voice_instructions>[\s\S]*?<\/voice_instructions>/gi, '')
      .replace(/<tool-use-id>[\s\S]*?<\/tool-use-id>/gi, '')
      .replace(/<task-id>[\s\S]*?<\/task-id>/gi, '');
    const talkerMatch = out.match(/<talker_agent_context>([\s\S]*?)<\/talker_agent_context>/i);
    if (talkerMatch) {
      const userLine = talkerMatch[1].split(/\r?\n/).find(l => l.includes('user:'));
      if (userLine) {
        const after = userLine.slice(userLine.indexOf('user:') + 5).trim().replace(/^"|"$/g, '').trim();
        out = out.replace(/<talker_agent_context>[\s\S]*?<\/talker_agent_context>/gi, after);
      } else {
        out = out.replace(/<talker_agent_context>[\s\S]*?<\/talker_agent_context>/gi, '');
      }
    }
    return out
      .replace(/^(?:@(?:image|share-html|file)#\S+\s*|@skill:\S+\s*)+/i, '')
      .trim();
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
    return String(str)
      .replace(/\\/g, "\\x5c")
      .replace(/'/g, "\\x27")
      .replace(/"/g, "\\x22")
      .replace(/</g, "\\x3c")
      .replace(/>/g, "\\x3e")
      .replace(/&/g, "\\x26")
      .replace(/\r/g, " ")
      .replace(/\n/g, " ");
  }

  function pathBasename(path, fallback = "") {
    return String(path || "").split(/[\\/]/).filter(Boolean).pop() || fallback;
  }

  function tokenizeSearchQuery(query) {
    const clean = String(query || "").trim().toLowerCase();
    if (!clean) return [];
    const baseTokens = clean.split(/[\s,，、/|;:]+/).filter(Boolean);
    const tokens = [];
    for (const tok of baseTokens) {
      if (!tokens.includes(tok)) tokens.push(tok);
      // Split mixed CJK/ASCII boundaries e.g. "workbuddy技能" -> ["workbuddy", "技能"]
      const subParts = tok.match(/[a-z0-9._-]+|[\u4e00-\u9fff]+/g);
      if (subParts && subParts.length > 1) {
        for (const sp of subParts) {
          if (sp.length >= 1 && !tokens.includes(sp)) tokens.push(sp);
        }
      }
      // Split long CJK chunks (> 4 chars) into overlapping bigrams for fuzzy match
      if (/^[\u4e00-\u9fff]+$/.test(tok) && tok.length > 4) {
        for (let i = 0; i <= tok.length - 2; i += 2) {
          const bg = tok.slice(i, i + 2);
          if (!tokens.includes(bg)) tokens.push(bg);
        }
      }
    }
    return tokens.slice(0, 12);
  }

  function isFuzzySubsequence(needle, haystack) {
    if (!needle || !haystack || needle.length < 2) return false;
    let ni = 0;
    for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
      if (haystack[hi] === needle[ni]) ni++;
    }
    return ni === needle.length;
  }

  function scoreFieldTokens(text, tokens, exactWeight, tokenWeight, fuzzyWeight = 0) {
    if (!text || tokens.length === 0) return 0;
    const lower = String(text).toLowerCase();
    const joined = tokens.join(" ");
    let score = 0;
    if (lower === joined) score += exactWeight * 1.5;
    else if (lower.startsWith(joined)) score += exactWeight * 1.2;
    else if (lower.includes(joined)) score += exactWeight;

    let hitCount = 0;
    for (const t of tokens) {
      if (lower.includes(t)) {
        hitCount++;
        score += tokenWeight;
      } else if (fuzzyWeight > 0 && t.length >= 3 && isFuzzySubsequence(t, lower)) {
        hitCount += 0.5;
        score += fuzzyWeight;
      }
    }
    if (tokens.length > 1 && hitCount >= tokens.length) {
      score += tokenWeight * 1.5;
    }
    return score;
  }

  function highlightKeywords(text, searchStr) {
    if (!text) return "";
    const raw = String(text);
    if (!searchStr || !searchStr.trim()) return escapeHtml(raw);
    const words = tokenizeSearchQuery(searchStr);
    if (words.length === 0) return escapeHtml(raw);
    const pattern = words
      .sort((a, b) => b.length - a.length)
      .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');
    const reg = new RegExp(`(${pattern})`, 'gi');
    let out = "";
    let lastIndex = 0;
    let m;
    while ((m = reg.exec(raw)) !== null) {
      if (m.index > lastIndex) {
        out += escapeHtml(raw.slice(lastIndex, m.index));
      }
      out += `<mark class="bg-amber-400/45 text-amber-950 dark:text-amber-100 px-0.5 rounded font-semibold">${escapeHtml(m[0])}</mark>`;
      lastIndex = m.index + m[0].length;
      if (m[0].length === 0) reg.lastIndex++;
    }
    if (lastIndex < raw.length) {
      out += escapeHtml(raw.slice(lastIndex));
    }
    return out;
  }

  function highlightSearchMatch(text, searchStr) {
    if (!text) return "";
    const raw = String(text);
    const maxPreviewLen = 800;
    const clipped = raw.length > maxPreviewLen ? `${raw.slice(0, maxPreviewLen)}...` : raw;
    return highlightKeywords(clipped, searchStr);
  }

  /**
   * Safe, zero-dependency Markdown Formatter with Table, Code Blocks, Headings & Keywords Highlighting
   */
  function renderMarkdown(content, searchStr = "") {
    if (!content) return "";
    let text = String(content);

    // 1. Code blocks protection
    const codeBlocks = [];
    text = text.replace(/```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g, (match, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push({ lang, code });
      return `___CODE_BLOCK_${idx}___`;
    });

    // 2. Inline code protection
    const inlineCodes = [];
    text = text.replace(/`([^`\n]+)`/g, (match, code) => {
      const idx = inlineCodes.length;
      inlineCodes.push(code);
      return `___INLINE_CODE_${idx}___`;
    });

    // Escape HTML in prose
    text = escapeHtml(text);
    // Restore safe <br>
    text = text.replace(/&lt;br\s*\/?&gt;/gi, "<br/>");

    // 3. Process Markdown Tables
    const lines = text.split(/\r?\n/);
    const outLines = [];
    let inTable = false;
    let tableLines = [];

    function flushTable() {
      if (tableLines.length < 2) {
        outLines.push(...tableLines);
        tableLines = [];
        inTable = false;
        return;
      }
      const headerLine = tableLines[0].trim();
      const sepLine = tableLines[1].trim();
      if (!sepLine.includes("-") || !sepLine.includes("|")) {
        outLines.push(...tableLines);
        tableLines = [];
        inTable = false;
        return;
      }
      const headers = headerLine.split("|").map(s => s.trim()).filter((s, idx, arr) => !(idx === 0 && s === "") && !(idx === arr.length - 1 && s === ""));
      const dataRows = tableLines.slice(2).map(row => {
        return row.split("|").map(s => s.trim()).filter((s, idx, arr) => !(idx === 0 && s === "") && !(idx === arr.length - 1 && s === ""));
      });

      let tableHtml = `<div class="overflow-x-auto my-2.5 rounded-lg border border-slate-700/60 shadow-inner bg-dark-950/40"><table class="min-w-full divide-y divide-slate-700/60 text-xs text-left">`;
      tableHtml += `<thead class="bg-dark-950/90 text-slate-200 font-bold"><tr>`;
      headers.forEach(h => {
        tableHtml += `<th class="px-3 py-2 border-r border-slate-800 last:border-r-0 whitespace-nowrap">${h}</th>`;
      });
      tableHtml += `</tr></thead>`;
      tableHtml += `<tbody class="divide-y divide-slate-800/60 bg-dark-900/60 text-slate-200">`;
      dataRows.forEach(row => {
        tableHtml += `<tr class="hover:bg-dark-850/80 transition-colors">`;
        for (let i = 0; i < headers.length; i++) {
          const cell = row[i] !== undefined ? row[i] : "";
          tableHtml += `<td class="px-3 py-2 border-r border-slate-800/60 last:border-r-0 leading-relaxed align-top">${cell}</td>`;
        }
        tableHtml += `</tr>`;
      });
      tableHtml += `</tbody></table></div>`;
      outLines.push(tableHtml);
      tableLines = [];
      inTable = false;
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      if (trimmed.startsWith("|") && (trimmed.endsWith("|") || trimmed.includes("|"))) {
        inTable = true;
        tableLines.push(trimmed);
      } else {
        if (inTable) flushTable();
        outLines.push(line);
      }
    }
    if (inTable) flushTable();

    // 4. Headings & Lists line-by-line
    const parsedLines = [];
    let inUl = false;
    let inOl = false;

    for (let line of outLines) {
      if (line.startsWith("<div class=\"overflow-x-auto")) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(line);
        continue;
      }

      const trimmed = line.trim();

      // Horizontal rule
      if (/^([-*_])\1{2,}$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(`<hr class="my-2.5 border-dark-800/80" />`);
        continue;
      }

      // Headings
      if (/^#### (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^#### (.*)$/, `<h4 class="text-xs font-semibold text-slate-200 mt-2.5 mb-1">$1</h4>`));
        continue;
      }
      if (/^### (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^### (.*)$/, `<h3 class="text-xs font-bold text-cyan-300 mt-3 mb-1.5 flex items-center space-x-1.5"><span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span><span>$1</span></h3>`));
        continue;
      }
      if (/^## (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^## (.*)$/, `<h2 class="text-sm font-bold text-white mt-3.5 mb-2 pb-1 border-b border-dark-800 flex items-center space-x-2"><span class="w-2 h-2 rounded-full bg-brand-400"></span><span>$1</span></h2>`));
        continue;
      }
      if (/^# (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^# (.*)$/, `<h1 class="text-base font-bold text-white mt-4 mb-2 pb-1 border-b border-dark-800">$1</h1>`));
        continue;
      }

      // Blockquote
      if (/^> (.*)$/.test(trimmed)) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        parsedLines.push(trimmed.replace(/^> (.*)$/, `<blockquote class="border-l-2 border-brand-500 bg-brand-500/5 px-3 py-1.5 my-1.5 rounded-r text-slate-300 text-xs">$1</blockquote>`));
        continue;
      }

      // Ordered list: 1. Item
      const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (olMatch) {
        if (inUl) { parsedLines.push("</ul>"); inUl = false; }
        if (!inOl) { parsedLines.push(`<ol class="my-1.5 space-y-1 pl-1">`); inOl = true; }
        parsedLines.push(`<li class="flex items-start space-x-1.5 text-xs text-slate-200"><span class="text-brand-400 font-mono font-bold flex-shrink-0 text-[11px]">${olMatch[1]}.</span><span>${olMatch[2]}</span></li>`);
        continue;
      }

      // Unordered list: - Item or * Item
      const ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
      if (ulMatch) {
        if (inOl) { parsedLines.push("</ol>"); inOl = false; }
        if (!inUl) { parsedLines.push(`<ul class="my-1.5 space-y-1 pl-1">`); inUl = true; }
        parsedLines.push(`<li class="flex items-start space-x-2 text-xs text-slate-200"><span class="w-1.5 h-1.5 rounded-full bg-cyan-400 mt-1.5 flex-shrink-0"></span><span>${ulMatch[1]}</span></li>`);
        continue;
      }

      if (inUl) { parsedLines.push("</ul>"); inUl = false; }
      if (inOl) { parsedLines.push("</ol>"); inOl = false; }

      if (trimmed === "") {
        parsedLines.push(`<div class="h-1.5"></div>`);
      } else {
        parsedLines.push(`<p class="leading-relaxed my-0.5">${line}</p>`);
      }
    }
    if (inUl) parsedLines.push("</ul>");
    if (inOl) parsedLines.push("</ol>");

    text = parsedLines.join("\n");

    // 5. Inline bold / italic / links
    text = text.replace(/\*\*([^*]+)\*\*/g, `<strong class="font-bold text-white">$1</strong>`);
    text = text.replace(/\*([^*]+)\*/g, `<em class="italic text-slate-300">$1</em>`);
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, title, url) => {
      const safeUrl = escapeHtml(url);
      if (/^(https?:\/\/|\/|#|file:\/\/)/.test(url)) {
        return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-cyan-400 hover:text-cyan-300 underline font-mono text-[11px] break-all">${title}</a>`;
      }
      return title;
    });

    // 6. Restore inline code
    inlineCodes.forEach((code, idx) => {
      text = text.replace(new RegExp(`___INLINE_CODE_${idx}___`, "g"), `<code class="px-1.5 py-0.5 rounded bg-dark-950 text-cyan-300 font-mono text-[11px] border border-cyan-500/25">${escapeHtml(code)}</code>`);
    });

    // 7. Restore code blocks
    codeBlocks.forEach((block, idx) => {
      const langBadge = block.lang ? `<div class="text-[10px] text-slate-500 font-mono mb-1 uppercase font-semibold">${escapeHtml(block.lang)}</div>` : "";
      text = text.replace(new RegExp(`___CODE_BLOCK_${idx}___`, "g"), `<div class="my-2"><pre class="bg-dark-950 p-3 rounded-lg border border-dark-800 overflow-x-auto text-xs font-mono text-emerald-300 select-text leading-relaxed">${langBadge}<code>${escapeHtml(block.code)}</code></pre></div>`);
    });

    // 8. Highlight keywords safely outside tags
    if (searchStr && searchStr.trim()) {
      const words = searchStr.trim().toLowerCase().split(/\s+/).filter(Boolean);
      if (words.length > 0) {
        const parts = text.split(/(<[^>]+>)/g);
        for (let i = 0; i < parts.length; i++) {
          if (!parts[i].startsWith("<")) {
            words.forEach(w => {
              const safe = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
              const reg = new RegExp(`(${safe})`, "gi");
              parts[i] = parts[i].replace(reg, `<mark class="bg-amber-400/40 text-amber-200 px-0.5 rounded font-semibold">$1</mark>`);
            });
          }
        }
        text = parts.join("");
      }
    }

    return text;
  }

  let collapsibleUid = 0;
  function isContentLong(rawText) {
    if (!rawText) return false;
    const trimmed = String(rawText).trim();
    if (trimmed.length > 120) return true;
    const lines = trimmed.split(/\r?\n/).filter(Boolean);
    if (lines.length >= 3) return true;
    if (trimmed.includes("| ---") || trimmed.includes("```")) return true;
    return false;
  }

  function renderPreviewSnippet(rawText, renderedHtml, clampClass = "collapsible-3lines") {
    const trimmed = (rawText || "").trim();
    if (!trimmed) return "";
    if (!isContentLong(trimmed)) {
      return `<div class="formatted-markdown select-text leading-snug">${renderedHtml}</div>`;
    }
    return `
      <div class="${clampClass} formatted-markdown leading-snug">
        ${renderedHtml}
        <div class="fade-overlay"></div>
      </div>
    `;
  }

  function renderCollapsibleBox(rawText, renderedHtml, label = "完整内容", compact = false) {
    const rawLen = (rawText || "").trim().length;
    if (!isContentLong(rawText)) {
      return `<div class="formatted-markdown select-text leading-snug">${renderedHtml}</div>`;
    }

    collapsibleUid++;
    const containerId = `collapsible-cnt-${collapsibleUid}`;
    const btnId = `collapsible-btn-${collapsibleUid}`;
    const clampClass = compact ? "collapsible-4lines" : "collapsible-3lines";
    const btnCls = compact
      ? "inline-flex items-center space-x-1 px-2 py-0.5 rounded-md border text-[10px] font-mono transition opacity-85 hover:opacity-100 mt-1"
      : "w-full py-1.5 px-3 rounded-lg bg-dark-950/70 hover:bg-dark-850/90 border border-dark-800/80 hover:border-slate-700 text-slate-400 hover:text-white text-xs font-mono transition flex items-center justify-center space-x-1.5 mt-1 shadow-sm group";

    return `
      <div class="relative">
        <div id="${containerId}" data-oms-action="${registerAction('toggleContent', { containerId, btnId, totalLen: rawLen, label, expandOnly: true, clampClass })}" data-oms-stop="1" title="点击展开${label}" class="${clampClass} formatted-markdown select-text leading-snug cursor-pointer">
          ${renderedHtml}
          <div class="fade-overlay"></div>
        </div>
        <div class="${compact ? 'flex justify-end' : ''}">
          <button id="${btnId}" data-oms-action="${registerAction('toggleContent', { containerId, btnId, totalLen: rawLen, label, expandOnly: false, clampClass })}" data-oms-stop="1" class="${btnCls}" style="${compact ? 'background: var(--surface-subtle); border-color: var(--border-subtle); color: var(--ink-secondary);' : ''}">
            <span class="group-hover:text-cyan-300">${compact ? `展开${label} · ${rawLen}字` : `显示更多 (展开${label} · ${rawLen} 字)`}</span>
            <i data-lucide="chevron-down" class="w-3 h-3 text-slate-500 group-hover:text-cyan-300 transition-transform"></i>
          </button>
        </div>
      </div>
    `;
  }

  function toggleContentExpansion(containerId, btnId, totalLen, label = "完整内容", expandOnly = false, clampClass = "collapsible-3lines") {
    const container = document.getElementById(containerId);
    const btn = document.getElementById(btnId);
    if (!container || !btn) return;
    const activeClamp = container.classList.contains("collapsible-4lines")
      ? "collapsible-4lines"
      : (container.classList.contains("collapsible-3lines") ? "collapsible-3lines" : clampClass);
    const isCollapsed = container.classList.contains("collapsible-3lines") || container.classList.contains("collapsible-4lines");
    if (expandOnly && !isCollapsed) return;
    const isCompact = activeClamp === "collapsible-4lines";
    if (isCollapsed) {
      container.classList.remove("collapsible-3lines", "collapsible-4lines", "cursor-pointer");
      container.removeAttribute("title");
      const overlay = container.querySelector(".fade-overlay");
      if (overlay) overlay.classList.add("hidden");
      btn.innerHTML = `<span class="text-cyan-500 dark:text-cyan-300 font-semibold">${isCompact ? '收起' : '收起内容'}</span><i data-lucide="chevron-up" class="w-3 h-3 ml-0.5 text-cyan-500 dark:text-cyan-400"></i>`;
      btn.classList.add("border-cyan-500/40");
    } else {
      container.classList.add(activeClamp, "cursor-pointer");
      container.setAttribute("title", `点击展开${label}`);
      const overlay = container.querySelector(".fade-overlay");
      if (overlay) overlay.classList.remove("hidden");
      btn.innerHTML = `<span class="group-hover:text-cyan-300">${isCompact ? `展开${label} · ${totalLen}字` : `显示更多 (展开${label} · ${totalLen} 字)`}</span><i data-lucide="chevron-down" class="w-3 h-3 ml-0.5 text-slate-500 group-hover:text-cyan-300"></i>`;
      btn.classList.remove("border-cyan-500/40");
    }
    _getRefreshIcons(btn);
  }


  const api = {
    sanitizePromptText,
    escapeHtml,
    escapeQuotes,
    pathBasename,
    tokenizeSearchQuery,
    isFuzzySubsequence,
    scoreFieldTokens,
    highlightKeywords,
    highlightSearchMatch,
    renderMarkdown,
    isContentLong,
    renderPreviewSnippet,
    renderCollapsibleBox,
    toggleContentExpansion
  };

  if (root) {
    root.OmsMarkdown = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
