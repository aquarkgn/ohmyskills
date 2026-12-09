use crate::catalog::get_ohmyskills_dir;
use crate::models::{HistoryStore, Registry};
use std::fs;
use std::path::PathBuf;

pub fn get_html_path() -> PathBuf {
    get_ohmyskills_dir().join("index.html")
}

pub fn generate_html(registry: &Registry, history: &HistoryStore) -> std::io::Result<PathBuf> {
    let html_path = get_html_path();

    // 统计数据
    let total_skills = registry.total;
    let total_invocations: u64 = history.records.values().map(|r| r.count).sum();

    // 构建各技能卡片数据 (JSON 嵌入页面方便前端纯 JS 实时交互)
    let registry_json = serde_json::to_string(registry).unwrap_or_else(|_| "{}".to_string());
    let history_json = serde_json::to_string(history).unwrap_or_else(|_| "{}".to_string());
    let analytics_path = crate::scanner::get_analytics_path();
    let analytics_json = if analytics_path.exists() {
        fs::read_to_string(&analytics_path).unwrap_or_else(|_| "{}".to_string())
    } else {
        "{}".to_string()
    };

    let template = format!(
        r#"<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>OhMySkills 场景与会话调用分析看板</title>
  <style>
    :root {{
      --bg: #0d1117;
      --card-bg: #161b22;
      --card-hover: #1f242c;
      --border: #30363d;
      --text: #c9d1d9;
      --text-muted: #8b949e;
      --text-bright: #f0f6fc;
      --accent: #58a6ff;
      --accent-bg: rgba(56, 139, 253, 0.15);
      --green: #3fb950;
      --purple: #bc8cff;
      --orange: #d29922;
      --guide-bg: rgba(22, 27, 34, 0.85);
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 24px;
    }}
    .header {{
      max-width: 1200px;
      margin: 0 auto 20px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }}
    .header-title h1 {{
      font-size: 24px;
      color: var(--text-bright);
      margin-bottom: 6px;
    }}
    .header-title p {{
      color: var(--text-muted);
      font-size: 14px;
    }}
    .stats-badges {{
      display: flex;
      gap: 12px;
    }}
    .badge {{
      background: var(--card-bg);
      border: 1px solid var(--border);
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 13px;
    }}
    .badge b {{ color: var(--accent); }}

    /* 常用使用提示词指南区块 */
    .guide-section {{
      max-width: 1200px;
      margin: 0 auto 28px;
      background: var(--guide-bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px 24px;
    }}
    .guide-header {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }}
    .guide-header h2 {{
      font-size: 16px;
      color: var(--text-bright);
      display: flex;
      align-items: center;
      gap: 8px;
    }}
    .guide-header .tag-badge {{
      background: var(--accent-bg);
      color: var(--accent);
      font-size: 12px;
      padding: 2px 8px;
      border-radius: 10px;
    }}
    .guide-grid {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px;
    }}
    .guide-card {{
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }}
    .guide-card h3 {{
      font-size: 14px;
      color: var(--text-bright);
      margin-bottom: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }}
    .guide-card .cat-label {{
      font-size: 11px;
      padding: 2px 6px;
      border-radius: 4px;
      background: var(--card-hover);
      color: var(--text-muted);
    }}
    .guide-card p {{
      font-size: 12px;
      color: var(--text-muted);
      margin-bottom: 12px;
      line-height: 1.4;
    }}
    .prompt-snippet-list {{
      display: flex;
      flex-direction: column;
      gap: 8px;
    }}
    .prompt-item {{
      background: var(--card-bg);
      border: 1px dashed var(--border);
      border-radius: 6px;
      padding: 8px 10px;
      font-size: 12px;
      color: var(--text-bright);
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
    }}
    .prompt-item:hover {{
      border-color: var(--accent);
      background: var(--accent-bg);
    }}
    .prompt-item span {{
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin-right: 8px;
    }}
    .quick-copy-pill {{
      background: rgba(88, 166, 255, 0.2);
      color: var(--accent);
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 11px;
      white-space: nowrap;
    }}

    .container {{
      max-width: 1200px;
      margin: 0 auto;
    }}
    .filter-bar {{
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 24px;
      align-items: center;
    }}
    .search-box {{
      flex: 1;
      min-width: 260px;
      position: relative;
    }}
    .search-box input {{
      width: 100%;
      background: var(--card-bg);
      border: 1px solid var(--border);
      padding: 10px 16px;
      border-radius: 8px;
      color: var(--text-bright);
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s;
    }}
    .search-box input:focus {{
      border-color: var(--accent);
    }}
    .domain-tabs {{
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }}
    .tab-btn {{
      background: var(--card-bg);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 8px 14px;
      border-radius: 6px;
      font-size: 13px;
      cursor: pointer;
      transition: all 0.2s;
    }}
    .tab-btn:hover, .tab-btn.active {{
      background: var(--accent-bg);
      border-color: var(--accent);
      color: var(--accent);
    }}
    .grid {{
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 16px;
    }}
    .card {{
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-height: 140px;
      cursor: pointer;
      position: relative;
      transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
    }}
    .card:hover {{
      border-color: var(--accent);
      transform: translateY(-2px);
      background: var(--card-hover);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
    }}
    .card-top {{
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 8px;
    }}
    .card-title {{
      font-size: 16px;
      font-weight: 600;
      color: var(--text-bright);
      word-break: break-all;
    }}
    .domain-tag {{
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 12px;
      border: 1px solid var(--border);
      white-space: nowrap;
      margin-left: 8px;
    }}
    .card-desc {{
      font-size: 13px;
      color: var(--text-muted);
      margin-bottom: 12px;
      line-height: 1.5;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }}
    .card-footer {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: auto;
      padding-top: 10px;
      border-top: 1px solid rgba(48, 54, 61, 0.4);
      font-size: 12px;
      color: var(--text-muted);
    }}
    .prompt-count-tag {{
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: rgba(56, 139, 253, 0.1);
      color: var(--accent);
      padding: 2px 8px;
      border-radius: 10px;
      font-size: 11px;
    }}
    .hover-tip {{
      color: var(--text-muted);
      font-size: 11px;
    }}

    .card.active-inspect {{
      border-color: var(--accent);
      background: var(--card-hover);
      box-shadow: 0 0 0 1px var(--accent);
    }}

    /* 桌面级固定悬浮检查面板 (Inspector Panel) - 彻底消灭网格遮挡，中间卡片永远 100% 畅通无阻 */
    .skill-popover {{
      position: fixed;
      top: 24px;
      right: 24px;
      bottom: 24px;
      width: 440px;
      max-width: calc(100vw - 48px);
      background: rgba(22, 27, 34, 0.96);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border: 1px solid var(--accent);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(88, 166, 255, 0.25);
      border-radius: 14px;
      padding: 20px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      opacity: 0;
      visibility: hidden;
      transform: translateX(40px);
      transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1),
                  transform 0.2s cubic-bezier(0.16, 1, 0.3, 1),
                  visibility 0.2s;
      pointer-events: none;
    }}
    .skill-popover.active {{
      opacity: 1;
      visibility: visible;
      transform: translateX(0);
      pointer-events: auto;
    }}
    .skill-popover.pinned {{
      border-color: var(--orange);
      box-shadow: 0 28px 64px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(210, 153, 34, 0.5);
    }}
    .popover-header {{
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }}
    .popover-title {{
      font-size: 17px;
      font-weight: 700;
      color: var(--text-bright);
    }}
    .popover-body {{
      display: flex;
      flex-direction: column;
      flex: 1;
      overflow: hidden;
      gap: 12px;
    }}
    .popover-desc {{
      font-size: 13px;
      color: var(--text);
      line-height: 1.5;
      flex-shrink: 0;
      max-height: 120px;
      overflow-y: auto;
    }}
    .popover-meta {{
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      flex-shrink: 0;
    }}
    .trigger-tag {{
      background: rgba(110, 118, 129, 0.15);
      border: 1px solid var(--border);
      color: var(--text-muted);
      font-size: 11px;
      padding: 2px 7px;
      border-radius: 4px;
    }}
    .popover-prompts-section {{
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      flex: 1;
      overflow: hidden;
    }}
    .popover-prompts-title {{
      font-size: 12px;
      font-weight: 600;
      color: var(--text-bright);
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-shrink: 0;
    }}
    .prompts-list {{
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-right: 2px;
    }}
    .prompt-history-item {{
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 8px 10px;
      cursor: pointer;
      transition: all 0.15s ease;
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex-shrink: 0;
    }}
    .prompt-history-item:hover {{
      border-color: var(--accent);
      background: var(--accent-bg);
    }}
    .prompt-history-header {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
    }}
    .prompt-count-pill {{
      background: rgba(210, 153, 34, 0.2);
      color: var(--orange);
      border: 1px solid rgba(210, 153, 34, 0.4);
      padding: 1px 6px;
      border-radius: 10px;
      font-weight: 600;
    }}
    .prompt-copy-tag {{
      color: var(--accent);
      font-size: 11px;
      font-weight: 500;
    }}
    .prompt-content {{
      font-size: 12px;
      color: var(--text-bright);
      line-height: 1.4;
      word-break: break-all;
    }}
    .popover-close-btn {{
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--border);
      color: var(--text-muted);
      cursor: pointer;
      font-size: 13px;
      line-height: 1;
      padding: 4px 8px;
      border-radius: 4px;
      transition: all 0.15s ease;
    }}
    .popover-close-btn:hover {{
      background: rgba(248, 81, 73, 0.2);
      border-color: rgba(248, 81, 73, 0.4);
      color: #ff7b72;
    }}
    .cat-history {{
      background: rgba(210, 153, 34, 0.2) !important;
      color: var(--orange) !important;
      border: 1px solid rgba(210, 153, 34, 0.4) !important;
    }}
    .prompt-src-pill {{
      font-size: 11px;
      color: var(--orange);
      opacity: 0.9;
      margin-top: 2px;
    }}
    .pin-badge {{
      display: inline-block;
      font-size: 11px;
      padding: 1px 7px;
      border-radius: 10px;
      background: rgba(210, 153, 34, 0.2);
      color: var(--orange);
      border: 1px solid rgba(210, 153, 34, 0.4);
      margin-left: 6px;
      font-weight: 500;
    }}
    .popover-header {{
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--border);
    }}
    .popover-title {{
      font-size: 16px;
      font-weight: 700;
      color: var(--text-bright);
    }}
    .popover-desc {{
      font-size: 13px;
      color: var(--text);
      line-height: 1.5;
      margin-bottom: 12px;
      max-height: 110px;
      overflow-y: auto;
    }}
    .popover-meta {{
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 12px;
    }}
    .trigger-tag {{
      background: rgba(110, 118, 129, 0.15);
      border: 1px solid var(--border);
      color: var(--text-muted);
      font-size: 11px;
      padding: 2px 7px;
      border-radius: 4px;
    }}
    .popover-prompts-section {{
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px;
    }}
    .popover-prompts-title {{
      font-size: 12px;
      font-weight: 600;
      color: var(--text-bright);
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }}
    .prompts-list {{
      max-height: 220px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }}
    .prompt-history-item {{
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 8px 10px;
      cursor: pointer;
      transition: all 0.15s ease;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }}
    .prompt-history-item:hover {{
      border-color: var(--accent);
      background: var(--accent-bg);
    }}
    .prompt-history-header {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
    }}
    .prompt-count-pill {{
      background: rgba(210, 153, 34, 0.2);
      color: var(--orange);
      border: 1px solid rgba(210, 153, 34, 0.4);
      padding: 1px 6px;
      border-radius: 10px;
      font-weight: 600;
    }}
    .prompt-copy-tag {{
      color: var(--accent);
      font-size: 11px;
      font-weight: 500;
    }}
    .prompt-content {{
      font-size: 12px;
      color: var(--text-bright);
      line-height: 1.4;
      word-break: break-all;
    }}
    .copy-btn {{
      background: var(--accent-bg);
      border: 1px solid var(--accent);
      color: var(--accent);
      padding: 3px 8px;
      border-radius: 4px;
      font-size: 11px;
      cursor: pointer;
      transition: background 0.2s;
    }}
    .copy-btn:hover {{
      background: var(--accent);
      color: #fff;
    }}
    .toast {{
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: var(--green);
      color: #fff;
      padding: 10px 18px;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0,0,0,0.4);
      opacity: 0;
      transform: translateY(10px);
      transition: all 0.25s ease;
      pointer-events: none;
    }}
    .toast.show {{
      opacity: 1;
      transform: translateY(0);
    }}
  </style>
</head>
<body>
  <div class="header">
    <div class="header-title">
      <h1>OhMySkills 场景与提示词看板</h1>
      <p>用户只需复制提示词或输入意图，AI 自动完成路由与装载</p>
    </div>
    <div class="stats-badges">
      <div class="badge">纳管技能: <b id="stat-total">{total_skills}</b> 个</div>
      <div class="badge">累计调度: <b id="stat-usage">{total_invocations}</b> 次</div>
    </div>
  </div>

  <!-- 常用提示词使用方式指南 (优先动态展示全系统真实调用历史) -->
  <div class="guide-section">
    <div class="guide-header">
      <h2>/ohmyskills 常用提问与交互提示词指南</h2>
      <span class="tag-badge">历史调用提示词优先 · 点击任意条目一键复制</span>
    </div>
    <div class="guide-grid" id="guideGrid"></div>
  </div>

  <div class="container">
    <div class="filter-bar">
      <div class="search-box">
        <input type="text" id="searchInput" placeholder="搜索技能、触发词、业务场景 (如: 投屏, 钉钉, 周报, 测试)..." autofocus>
      </div>
      <div class="domain-tabs" id="domainTabs">
        <button class="tab-btn active" data-domain="all">全部技能</button>
        <button class="tab-btn" data-domain="dingtalk">钉钉企业协同</button>
        <button class="tab-btn" data-domain="gstack">研发质量工作流</button>
        <button class="tab-btn" data-domain="platform">企业平台与服务</button>
        <button class="tab-btn" data-domain="hardware">AI与设备外设</button>
        <button class="tab-btn" data-domain="efficiency">办公效能与图表</button>
        <button class="tab-btn" data-domain="governance">治理与开发底座</button>
      </div>
    </div>

    <div class="grid" id="skillsGrid"></div>
  </div>

  <div id="skillPopover" class="skill-popover"></div>
  <div class="toast" id="toast">已复制提示词！可直接在对话框粘贴使用</div>

  <script>
    const registry = {registry_json};
    const history = {history_json};
    const analytics = {analytics_json};
    let currentDomain = "all";
    let searchQuery = "";

    const grid = document.getElementById("skillsGrid");
    const searchInput = document.getElementById("searchInput");
    const domainTabs = document.getElementById("domainTabs");
    const toast = document.getElementById("toast");
    const popover = document.getElementById("skillPopover");

    let popoverHideTimer = null;
    let hoverIntentTimer = null;
    let isPopoverPinned = false;
    let activeSkillName = null;

    popover.addEventListener("mouseenter", () => {{
      clearTimeout(hoverIntentTimer);
      clearTimeout(popoverHideTimer);
    }});
    popover.addEventListener("mouseleave", () => {{
      scheduleHidePopover();
    }});

    function hidePopover(force = false) {{
      if (isPopoverPinned && !force) return;
      clearTimeout(hoverIntentTimer);
      clearTimeout(popoverHideTimer);
      isPopoverPinned = false;
      activeSkillName = null;
      document.querySelectorAll(".card.active-inspect").forEach(c => c.classList.remove("active-inspect"));
      popover.classList.remove("active", "pinned");
    }}

    function scheduleHidePopover() {{
      if (isPopoverPinned) return;
      clearTimeout(hoverIntentTimer);
      clearTimeout(popoverHideTimer);
      popoverHideTimer = setTimeout(() => {{
        hidePopover();
      }}, 300);
    }}

    function showToast(msg) {{
      toast.innerText = msg;
      toast.classList.add("show");
      setTimeout(() => toast.classList.remove("show"), 2200);
    }}

    function copyToClipboard(text) {{
      navigator.clipboard.writeText(text).then(() => {{
        showToast("已复制提示词: " + text);
      }}).catch(() => {{
        const input = document.createElement("input");
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
        showToast("已复制提示词: " + text);
      }});
    }}

    function formatTime(timestamp) {{
      if (!timestamp) return "";
      const d = new Date(timestamp * 1000);
      const m = (d.getMonth() + 1).toString().padStart(2, '0');
      const day = d.getDate().toString().padStart(2, '0');
      const h = d.getHours().toString().padStart(2, '0');
      const min = d.getMinutes().toString().padStart(2, '0');
      return `${{m}}-${{day}} ${{h}}:${{min}}`;
    }}

    function escapeHtml(str) {{
      return (str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }}

    // 图 2：优先动态渲染全系统真实历史调用提示词，历史不足时展示推荐
    function renderGuideSection() {{
      const guideGrid = document.getElementById("guideGrid");
      if (!guideGrid) return;
      guideGrid.innerHTML = "";

      // 聚合所有已调用技能的提示词历史
      const allHistoryPrompts = [];
      if (history.records) {{
        for (const [skillName, record] of Object.entries(history.records)) {{
          const skill = (registry.skills || {{}})[skillName];
          const displayName = skill ? skill.name : skillName;
          if (record.prompts && record.prompts.length > 0) {{
            for (const p of record.prompts) {{
              allHistoryPrompts.push({{
                skillName: displayName,
                prompt: p.prompt,
                count: p.count || 1,
                last_used: p.last_used || p.created_at || 0,
                created_at: p.created_at || 0
              }});
            }}
          }}
        }}
      }}

      // 按照使用频率倒序 + 创建时间倒序
      allHistoryPrompts.sort((a, b) => (b.count - a.count) || (b.last_used - a.last_used) || (b.created_at - a.created_at));

      const cardsData = [];

      if (allHistoryPrompts.length > 0) {{
        // 第一卡片：优先高频真实历史
        const top3 = allHistoryPrompts.slice(0, 3);
        cardsData.push({{
          title: "常用会话提示词历史",
          badge: "真实调用沉淀",
          badgeType: "history",
          desc: "基于本机实际调用频次与最近使用自动排序，点击即可一键复用。",
          items: top3.map(item => ({{
            text: item.prompt,
            label: `${{item.skillName}} · 已用${{item.count}}次`,
            raw: item.prompt
          }}))
        }});

        // 第二卡片：若历史充足则继续展示第 4~6 条，否则推荐系统核心知识库
        if (allHistoryPrompts.length > 3) {{
          const next3 = allHistoryPrompts.slice(3, 6);
          cardsData.push({{
            title: "近期调度提示词列表",
            badge: "历史记录",
            badgeType: "history",
            desc: "近期会话中触发过的有效场景提示词，点击可直接发送。",
            items: next3.map(item => ({{
              text: item.prompt,
              label: `${{item.skillName}} · 已用${{item.count}}次`,
              raw: item.prompt
            }}))
          }});
        }} else {{
          cardsData.push({{
            title: "系统环境与知识中枢",
            badge: "notes 技能",
            badgeType: "default",
            desc: "管理 notes 知识库文档、全量系统默认环境变量与跨端 Prompt 规范分发。",
            items: [
              {{ text: "自检 notes/.mac 中的系统默认环境变量与 SSH 别名", raw: "帮我自检 notes/.mac 中的系统默认环境变量与 SSH 别名配置" }},
              {{ text: "把讨论方案整理成说明文档，保存到 notes 知识库", raw: "帮我把刚才讨论的技术方案整理一份说明文档，保存到 notes 知识库中" }},
              {{ text: "同步多端提示词规则到全端编辑器助手", raw: "同步多端提示词规则到 Codex、Claude、Gemini 和 Qoder CN" }}
            ]
          }});
        }}
      }} else {{
        // 冷启动无历史时的推荐
        cardsData.push({{
          title: "大白话需求直达",
          badge: "无需记技能",
          badgeType: "default",
          desc: "直接描述您想要完成的工作，AI 依据语义与历史加权自动调度冷库工具。",
          items: [
            {{ text: "帮我把红米手机无线投屏到 Mac 电脑并开启控制", raw: "帮我把红米手机无线投屏到 Mac 电脑并开启控制" }},
            {{ text: "帮我查看今天和明天的日程安排并在下午约会", raw: "帮我查看今天和明天的日程安排，并在下午找一个1小时空闲约会" }},
            {{ text: "整理本周的代码改动和提交记录，生成精简周报", raw: "整理本周的代码改动和提交记录，生成一份精简格式的周报" }}
          ]
        }});
        cardsData.push({{
          title: "系统环境与知识中枢",
          badge: "notes 技能",
          badgeType: "default",
          desc: "管理 notes 知识库文档、全量系统默认环境变量与跨端 Prompt 规范分发。",
          items: [
            {{ text: "自检 notes/.mac 中的系统默认环境变量与 SSH 别名", raw: "帮我自检 notes/.mac 中的系统默认环境变量与 SSH 别名配置" }},
            {{ text: "把讨论方案整理成说明文档，保存到 notes 知识库", raw: "帮我把刚才讨论的技术方案整理一份说明文档，保存到 notes 知识库中" }},
            {{ text: "同步多端提示词规则到全端编辑器助手", raw: "同步多端提示词规则到 Codex、Claude、Gemini 和 Qoder CN" }}
          ]
        }});
      }}

      // 固定第三与第四推荐卡片
      cardsData.push({{
        title: "主动唤醒与向导交互",
        badge: "无明确需求时",
        badgeType: "default",
        desc: "不知道当前有哪些能力可用时，让 AI 主动询问并输出历史最常用任务引导。",
        items: [
          {{ text: "/ohmyskills （唤出管家引导与历史最高频推荐）", raw: "/ohmyskills" }},
          {{ text: "我不确定需要哪个工具，请启动向导引导我一下", raw: "我不确定需要哪个工具，请启动向导引导我一下" }},
          {{ text: "画一个微服务请求流转 Mermaid 流程图并导出图片", raw: "画一个清晰的微服务请求流转 Mermaid 流程图并导出为图片" }}
        ]
      }});

      cardsData.push({{
        title: "终端维护与自省命令",
        badge: "CLI 工具链",
        badgeType: "default",
        desc: "在任意终端中直接调用的高性能命令，无需经过 AI 会话即可本地运行。",
        items: [
          {{ text: "ohmyskills open （随时在浏览器中打开本看板）", raw: "ohmyskills open" }},
          {{ text: "ohmyskills scan （扫描冷库并刷新本静态网页）", raw: "ohmyskills scan" }},
          {{ text: "ohmyskills doctor （健康体检与死链诊断）", raw: "ohmyskills doctor" }}
        ]
      }});

      cardsData.forEach(cd => {{
        const cardEl = document.createElement("div");
        cardEl.className = "guide-card";
        const badgeClass = cd.badgeType === "history" ? "cat-label cat-history" : "cat-label";
        const itemsHtml = cd.items.map(it => {{
          const rawEsc = it.raw.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
          const extraLabel = it.label ? `<span class="prompt-src-pill">${{escapeHtml(it.label)}}</span>` : "";
          return `
            <div class="prompt-item" onclick="copyToClipboard('${{rawEsc}}')">
              <div style="display:flex; flex-direction:column; gap:2px; overflow:hidden;">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${{escapeHtml(it.text)}}</span>
                ${{extraLabel}}
              </div>
              <span class="quick-copy-pill">复制</span>
            </div>
          `;
        }}).join("");

        cardEl.innerHTML = `
          <div>
            <h3>${{escapeHtml(cd.title)}} <span class="${{badgeClass}}">${{escapeHtml(cd.badge)}}</span></h3>
            <p>${{escapeHtml(cd.desc)}}</p>
          </div>
          <div class="prompt-snippet-list">
            ${{itemsHtml}}
          </div>
        `;
        guideGrid.appendChild(cardEl);
      }});
    }}

    function showPopover(skillName, cardElement, isPinned = false) {{
      clearTimeout(popoverHideTimer);
      clearTimeout(hoverIntentTimer);

      const item = (registry.skills || {{}})[skillName];
      if (!item) return;

      const record = (history.records && history.records[skillName]) ? history.records[skillName] : {{ count: 0, prompts: [] }};
      const usageCount = record.count || 0;
      const historyPrompts = record.prompts || [];

      // 构建 triggers 标签
      const triggersHtml = (item.triggers || []).slice(0, 10).map(t => `<span class="trigger-tag">${{escapeHtml(t)}}</span>`).join("");

      // 构建提示词列表（支持上限 15 条，优先展示真实历史）
      let promptsHtml = "";
      let promptsTitle = "";

      if (historyPrompts.length > 0) {{
        promptsTitle = `<span>会话提示词历史 (${{historyPrompts.length}} 条)</span><span style="font-size:11px;color:var(--text-muted);">按频次与时间倒序 · 点击复制</span>`;
        promptsHtml = historyPrompts.slice(0, 15).map(p => {{
          const escPrompt = escapeHtml(p.prompt);
          const rawEscaped = p.prompt.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
          const timeStr = formatTime(p.last_used || p.created_at);
          return `
            <div class="prompt-history-item" onclick="copyToClipboard('${{rawEscaped}}')">
              <div class="prompt-history-header">
                <span class="prompt-count-pill">调度 ${{p.count}} 次</span>
                <span style="color:var(--text-muted);font-size:11px;">${{timeStr}}</span>
                <span class="prompt-copy-tag">点击复制</span>
              </div>
              <div class="prompt-content">${{escPrompt}}</div>
            </div>
          `;
        }}).join("");
      }} else {{
        promptsTitle = `<span>典型场景提示词 (推荐示例)</span><span style="font-size:11px;color:var(--orange);">冷启动 · 点击复制</span>`;
        const defaultPrompts = (item.prompts && item.prompts.length > 0) 
          ? item.prompts 
          : [{{ title: "快速调用", prompt: `请帮我使用技能 ${{item.name}} 执行任务` }}];
        promptsHtml = defaultPrompts.map(p => {{
          const escPrompt = escapeHtml(p.prompt);
          const rawEscaped = p.prompt.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
          return `
            <div class="prompt-history-item" onclick="copyToClipboard('${{rawEscaped}}')">
              <div class="prompt-history-header">
                <span class="prompt-count-pill" style="color:var(--accent);border-color:var(--accent);background:rgba(56,139,253,0.15);">推荐示例</span>
                <span style="color:var(--text-muted);font-size:11px;">${{escapeHtml(p.title || p.scenario || "常用")}}</span>
                <span class="prompt-copy-tag">点击复制</span>
              </div>
              <div class="prompt-content">${{escPrompt}}</div>
            </div>
          `;
        }}).join("");
      }}

      const pinBadge = isPinned ? `<span class="pin-badge">已固定</span>` : "";

      popover.innerHTML = `
        <div class="popover-header">
          <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
            <span class="popover-title">${{escapeHtml(item.name)}}</span>
            <span style="color:var(--orange); font-size:12px; font-weight:600;">(已调度 ${{usageCount}} 次)</span>
            ${{pinBadge}}
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="domain-tag">${{escapeHtml(item.domain_name)}}</span>
            <button class="popover-close-btn" onclick="hidePopover(true)" title="关闭 (ESC)">✕</button>
          </div>
        </div>
        <div class="popover-body">
          <div class="popover-desc">${{escapeHtml(item.description || "暂无描述")}}</div>
          ${{triggersHtml ? `<div class="popover-meta">${{triggersHtml}}</div>` : ""}}
          <div class="popover-prompts-section">
            <div class="popover-prompts-title">${{promptsTitle}}</div>
            <div class="prompts-list">${{promptsHtml}}</div>
          </div>
        </div>
      `;

      // 切换卡片高亮指示器
      document.querySelectorAll(".card.active-inspect").forEach(c => c.classList.remove("active-inspect"));
      if (cardElement) {{
        cardElement.classList.add("active-inspect");
      }}

      if (isPinned) {{
        isPopoverPinned = true;
        popover.classList.add("pinned");
      }} else {{
        popover.classList.remove("pinned");
      }}

      popover.classList.add("active");
      activeSkillName = skillName;
    }}

    function renderCards() {{
      const skills = Object.values(registry.skills || {{}});
      grid.innerHTML = "";

      const filtered = skills.filter(item => {{
        const matchDomain = currentDomain === "all" || item.domain === currentDomain;
        if (!matchDomain) return false;
        if (!searchQuery) return true;
        
        const q = searchQuery.toLowerCase();
        const inName = item.name.toLowerCase().includes(q);
        const inDesc = item.description.toLowerCase().includes(q);
        const inTriggers = (item.triggers || []).some(t => t.toLowerCase().includes(q));
        const inPrompts = (item.prompts || []).some(p => p.prompt.toLowerCase().includes(q) || p.title.toLowerCase().includes(q));
        return inName || inDesc || inTriggers || inPrompts;
      }});

      // 结合使用频次排序
      filtered.sort((a, b) => {{
        const countA = (history.records && history.records[a.name]) ? history.records[a.name].count : 0;
        const countB = (history.records && history.records[b.name]) ? history.records[b.name].count : 0;
        return countB - countA;
      }});

      if (filtered.length === 0) {{
        grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 48px; color: var(--text-muted);">
          未找到匹配技能或场景，您可以直接在对话中描述您的原始业务需求。
        </div>`;
        return;
      }}

      filtered.forEach(item => {{
        const card = document.createElement("div");
        card.className = "card";

        const record = (history.records && history.records[item.name]) ? history.records[item.name] : {{ count: 0, prompts: [] }};
        const usageCount = record.count || 0;
        const promptCount = (record.prompts && record.prompts.length > 0) ? record.prompts.length : 0;
        const usageBadge = usageCount > 0 ? `<span style="color:var(--orange); font-size:11px; margin-left:6px;">(已用${{usageCount}}次)</span>` : "";

        const promptStatText = promptCount > 0 
          ? `已沉淀 ${{promptCount}} 条历史提示词`
          : `预设推荐场景提示词`;

        card.innerHTML = `
          <div>
            <div class="card-top">
              <span class="card-title">${{item.name}}${{usageBadge}}</span>
              <span class="domain-tag">${{item.domain_name}}</span>
            </div>
            <div class="card-desc">${{item.description || "暂无描述"}}</div>
          </div>
          <div class="card-footer">
            <span class="prompt-count-tag">${{promptStatText}}</span>
            <span class="hover-tip">悬停浮动 · 点击固定 ↗</span>
          </div>
        `;

        // 鼠标移入卡片：80ms 防抖瞬时联动右侧面板，中间及所有卡片 100% 畅通无阻
        card.addEventListener("mouseenter", () => {{
          clearTimeout(popoverHideTimer);
          clearTimeout(hoverIntentTimer);
          if (isPopoverPinned) return;
          hoverIntentTimer = setTimeout(() => {{
            showPopover(item.name, card, false);
          }}, 80);
        }});

        // 离开卡片：延时 300ms 宽容度，允许移入右侧面板复制
        card.addEventListener("mouseleave", () => {{
          clearTimeout(hoverIntentTimer);
          scheduleHidePopover();
        }});

        // 点击卡片：固定锁定右侧面板
        card.addEventListener("click", () => {{
          showPopover(item.name, card, true);
        }});

        grid.appendChild(card);
      }});
    }}

    searchInput.addEventListener("input", (e) => {{
      searchQuery = e.target.value.trim();
      renderCards();
    }});

    domainTabs.addEventListener("click", (e) => {{
      if (e.target.classList.contains("tab-btn")) {{
        document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.remove("active"));
        e.target.classList.add("active");
        currentDomain = e.target.getAttribute("data-domain");
        renderCards();
      }}
    }});

    // 全局 ESC 键与点击外部解除锁定
    document.addEventListener("keydown", (e) => {{
      if (e.key === "Escape") {{
        hidePopover(true);
      }}
    }});

    document.addEventListener("click", (e) => {{
      if (isPopoverPinned) {{
        if (!popover.contains(e.target) && !e.target.closest(".card")) {{
          hidePopover(true);
        }}
      }}
    }});

    renderGuideSection();
    renderCards();
  </script>
</body>
</html>
"#
    );

    fs::write(&html_path, template)?;
    Ok(html_path)
}
