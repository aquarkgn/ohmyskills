window.__ModuleLoader__.load({
	id: "dsh-plugin-prompt-peek",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		const React = require("react");
		const h = React.createElement;

		// #region styles
		const STYLE_ID = "prompt-peek/style";
		const CSS = `
.pp-card{position:absolute;left:0;right:0;bottom:calc(100% + 8px);z-index:120;display:flex;flex-direction:column;max-height:420px;overflow:hidden;background:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1,#fff));border:1px solid var(--dsw-alias-border-l1,#e6e6e6);border-radius:14px;box-shadow:0 16px 40px rgba(0,0,0,.16),0 2px 8px rgba(0,0,0,.06);font-family:var(--dsw-font-family,system-ui,sans-serif);font-size:13px;color:var(--dsw-alias-label-primary,#111);box-sizing:border-box}
.pp-head{display:flex;align-items:center;gap:2px;padding:6px 8px;border-bottom:1px solid var(--dsw-alias-border-l1,#eee);flex:0 0 auto}
.pp-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#666);font:inherit;font-size:12.5px;line-height:1;padding:7px 10px;border-radius:8px;cursor:pointer;display:flex;align-items:center;gap:5px}
.pp-tab:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.04))}
.pp-tab[data-on="true"]{color:var(--dsw-alias-label-primary,#111);background:var(--dsw-alias-interactive-bg-active,rgba(0,0,0,.06));font-weight:600}
.pp-count{font-size:10.5px;min-width:15px;height:15px;padding:0 4px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-layer-3,#f0f0f0);color:var(--dsw-alias-label-tertiary,#999);font-weight:500}
.pp-spacer{flex:1}
.pp-close{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#999);cursor:pointer;font-size:16px;line-height:1;padding:6px 8px;border-radius:7px}
.pp-close:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.04));color:var(--dsw-alias-label-primary,#111)}
.pp-body{flex:1 1 auto;overflow-y:auto;padding:5px;min-height:64px;overscroll-behavior:contain}
.pp-row{display:flex;align-items:center;gap:10px;padding:7px 9px;border-radius:9px;cursor:pointer;border:0;background:transparent;width:100%;text-align:left;font:inherit;color:inherit}
.pp-row[data-active="true"]{background:var(--dsw-alias-interactive-bg-active,rgba(0,0,0,.06))}
.pp-ico{flex:0 0 28px;width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;background:var(--dsw-alias-bg-layer-3,#f1f1f1);color:var(--dsw-alias-label-secondary,#555);overflow:hidden}
.pp-ico img{width:100%;height:100%;object-fit:cover;display:block}
.pp-main{display:block;min-width:0;flex:1}
.pp-title{display:block;font-size:13px;line-height:1.35;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-desc{display:block;font-size:11.5px;line-height:1.35;color:var(--dsw-alias-label-tertiary,#999);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.pp-mono{font-family:var(--dsw-font-markdown-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px}
.pp-host{flex:0 0 auto;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#aaa);margin-left:8px;max-width:130px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:3px}
.pp-tile{position:relative;border:0;padding:0;background:var(--dsw-alias-bg-layer-3,#f2f2f2);border-radius:10px;overflow:hidden;cursor:pointer;aspect-ratio:16/10;display:block}
.pp-tile img{width:100%;height:100%;object-fit:cover;display:block}
.pp-tile[data-active="true"]{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.pp-tile span{position:absolute;left:0;right:0;bottom:0;padding:10px 7px 5px;font-size:10.5px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.55);background:linear-gradient(to top,rgba(0,0,0,.55),transparent);text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-skel{height:42px;border-radius:9px;margin:4px 2px;background:linear-gradient(90deg,var(--dsw-alias-bg-layer-3,#f2f2f2) 25%,var(--dsw-alias-bg-layer-4,#e9e9e9) 37%,var(--dsw-alias-bg-layer-3,#f2f2f2) 63%);background-size:400% 100%;animation:pp-shimmer 1.3s ease infinite}
@keyframes pp-shimmer{0%{background-position:100% 0}100%{background-position:0 0}}
.pp-empty{padding:18px 12px;text-align:center;color:var(--dsw-alias-label-tertiary,#999);font-size:12px}
.pp-foot{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:6px 11px;border-top:1px solid var(--dsw-alias-border-l1,#eee);font-size:10.5px;color:var(--dsw-alias-label-tertiary,#aaa)}
.pp-key{font-family:var(--dsw-font-markdown-code,ui-monospace,Menlo,monospace);border:1px solid var(--dsw-alias-border-l1,#e2e2e2);border-radius:4px;padding:0 4px;line-height:15px;background:var(--dsw-alias-bg-layer-2,#fafafa)}
.pp-src{margin-left:auto}
@media (prefers-reduced-motion:reduce){.pp-skel{animation:none}}
`;
		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css="' + STYLE_ID + '"]') === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-plugin-prompt-peek";
			tag.dataset.pluginCss = STYLE_ID;
			tag.textContent = CSS;
			document.head.appendChild(tag);
		}
		// #endregion

		// #region prompt library
		const PROMPT_LIB = [
			{
				kw: ["登录", "注册", "认证", "鉴权", "auth", "login"],
				items: [
					{ t: "实现登录页", d: "React + TS + Tailwind，校验 + 加载态", text: "用 React + TypeScript + Tailwind 实现一个登录页：邮箱/密码校验、记住我、错误提示、提交加载态，给出完整可运行代码。" },
					{ t: "加上邮箱验证码", d: "发送 / 倒计时 / 校验", text: "在现有登录流程里加上邮箱验证码登录：验证码发送、60 秒倒计时、错误重试与限流处理，说明后端接口约定。" },
					{ t: "排查登录态丢失", d: "Cookie / SameSite / 刷新令牌", text: "刷新页面后登录态丢失，帮我系统排查：Cookie 作用域与 SameSite、刷新令牌轮换、并发请求的令牌竞争，给出排查步骤和修复方案。" }
				]
			},
			{
				kw: ["页面", "前端", "ui", "react", "vue", "组件", "样式", "首页"],
				items: [
					{ t: "做一个页面", d: "先给结构再给代码", text: "帮我实现一个页面：先给出信息层级与组件拆分，再给 React + TypeScript 代码，样式用 Tailwind，适配移动端。" },
					{ t: "抽出组件库", d: "颜色 / 间距 / 圆角 token 化", text: "把当前页面里的样式抽成设计 token（颜色、间距、圆角、阴影），生成一份 CSS 变量与组件用法说明。" },
					{ t: "补齐无障碍", d: "键盘 / 焦点 / aria", text: "检查这个页面的无障碍问题：键盘可达性、焦点顺序、aria 标签、对比度，逐条给出修改。" }
				]
			},
			{
				kw: ["接口", "api", "后端", "服务", "数据库", "sql"],
				items: [
					{ t: "设计 REST 接口", d: "资源 / 错误码 / 分页", text: "为这个需求设计 REST 接口：资源划分、请求响应结构、错误码、分页与幂等约定，并给一份 OpenAPI 片段。" },
					{ t: "优化这条 SQL", d: "执行计划 / 索引 / 改写", text: "分析这条 SQL 的性能：读执行计划、指出缺失或冗余索引、给出等价的改写方案并比较代价。" },
					{ t: "补上事务边界", d: "并发 / 幂等 / 重试", text: "检查这段业务代码的事务边界与并发安全，指出幻读、丢失更新、重复提交的风险并给出修复。" }
				]
			},
			{
				kw: ["测试", "单测", "bug", "修复", "报错", "异常", "调试"],
				items: [
					{ t: "定位这个报错", d: "复现 → 假设 → 验证", text: "这个报错帮我定位：先列出最可能的三个原因和验证方式，再按证据排除，最后给出最小修复和回归用例。" },
					{ t: "补单元测试", d: "覆盖边界与失败路径", text: "为这段代码补单元测试，覆盖正常路径、边界值、异常分支和异步失败，说明每个用例防的是什么回归。" },
					{ t: "写回归清单", d: "改动影响面", text: "根据这次改动列出回归测试清单：受影响的入口、需要手工验证的路径、可自动化的断言。" }
				]
			},
			{
				kw: ["文档", "readme", "注释", "说明"],
				items: [
					{ t: "写 README", d: "安装 / 用法 / 示例", text: "为这个项目写 README：一句话定位、安装、最小可用示例、配置项表格、常见问题，面向第一次使用的开发者。" },
					{ t: "把注释写清楚", d: "只说为什么", text: "给这段代码补注释：解释为什么这样做而不是做了什么，标出隐含前提和容易踩坑的地方。" }
				]
			},
			{
				kw: ["重构", "优化", "性能", "慢", "内存"],
				items: [
					{ t: "重构这一段", d: "先定边界再动手", text: "重构这段代码：先指出职责混乱与重复的地方，给出目标结构与迁移步骤，保证每一步都能独立验证。" },
					{ t: "找性能瓶颈", d: "测量优先", text: "帮我找性能瓶颈：先给出可测量的指标和采集方式，再按影响排序优化项，避免凭感觉优化。" }
				]
			},
			{
				kw: ["部署", "ci", "docker", "发布", "上线"],
				items: [
					{ t: "写 Dockerfile", d: "多阶段 / 小体积", text: "为这个项目写多阶段 Dockerfile：构建缓存友好、镜像尽量小、非 root 运行，附 .dockerignore 与本地验证命令。" },
					{ t: "补 CI 流水线", d: "检查 / 测试 / 制品", text: "设计 CI 流水线：静态检查、单元测试、构建制品、缓存策略、失败时的排查输出，用 GitHub Actions 语法给出。" }
				]
			},
			{
				kw: ["总结", "翻译", "改写", "润色", "邮件"],
				items: [
					{ t: "总结成要点", d: "结论先行", text: "把下面的内容总结成要点：先给一句结论，再列不超过五条支撑事实，最后给需要决策的事项。" },
					{ t: "翻译并润色", d: "保留术语", text: "把下面这段翻译成英文并润色：保留专有名词与数字，语气专业克制，不要增删信息。" },
					{ t: "写一封邮件", d: "背景 / 诉求 / 下一步", text: "帮我写一封邮件：说明背景、明确诉求、给出时间点和下一步，语气礼貌但不卑微，控制在 150 字内。" }
				]
			},
			{
				kw: ["图片", "海报", "配图", "插画", "生成图"],
				items: [
					{ t: "写图片提示词", d: "主体 / 风格 / 构图 / 光线", text: "帮我写一段图片生成提示词：主体、风格、构图、光线、色调、负面词分层描述，中英双版。" }
				]
			},
			{
				kw: ["视频", "剪辑", "分镜", "短片"],
				items: [
					{ t: "拆分镜脚本", d: "镜号 / 画面 / 台词 / 时长", text: "把这个想法拆成分镜脚本：镜号、画面描述、台词或字幕、景别、时长，控制在 30 秒内。" }
				]
			},
			{
				kw: ["周报", "日报", "汇报", "复盘"],
				items: [
					{ t: "写周报", d: "结果 / 风险 / 下周", text: "根据下面的流水账写周报：本周结果（可量化）、遇到的问题与风险、下周计划，控制在 300 字。" }
				]
			}
		];
		// #endregion

		// #region apps
		const APPS = [
			{ kw: ["计划", "plan", "方案", "步骤"], name: "/plan", desc: "先出计划再执行", insert: "/plan ", icon: "计", color: "linear-gradient(135deg,#6d8bff,#4d6bfe)" },
			{ kw: ["目标", "goal", "长期"], name: "/goal", desc: "设定长跑目标并持续跟进", insert: "/goal ", icon: "标", color: "linear-gradient(135deg,#ffb457,#ff8a3d)" },
			{ kw: ["搜索", "查", "search", "资料", "调研"], name: "web_search", desc: "联网检索并给出处", insert: "用 web_search 查一下：", icon: "搜", color: "linear-gradient(135deg,#57c7ff,#2b8ef0)" },
			{ kw: ["子代理", "子智能体", "subagent", "并行"], name: "subagent", desc: "拆一个独立子任务去跑", insert: "用 subagent 并行处理：", icon: "子", color: "linear-gradient(135deg,#9b8bff,#6f5bff)" },
			{ kw: ["工作流", "workflow", "批量"], name: "workflow", desc: "多阶段批量编排", insert: "用 workflow 编排：", icon: "流", color: "linear-gradient(135deg,#5fd6b4,#22a67f)" },
			{ kw: ["定时", "提醒", "每天", "cron", "周期"], name: "schedule", desc: "定时提醒 / 周期任务", insert: "帮我建一个定时提醒：", icon: "时", color: "linear-gradient(135deg,#ff9a9e,#f45b69)" },
			{ kw: ["表格", "excel", "xlsx", "数据表"], name: "office-xlsx", desc: "电子表格技能", insert: "用 office-xlsx 处理这份表格：", icon: "表", color: "linear-gradient(135deg,#5fd07a,#1f9d55)" },
			{ kw: ["文档", "word", "docx", "报告"], name: "office-docx", desc: "Word 文档技能", insert: "用 office-docx 生成文档：", icon: "文", color: "linear-gradient(135deg,#6aa9ff,#2f6fe4)" },
			{ kw: ["幻灯", "ppt", "演示", "汇报"], name: "office-pptx", desc: "幻灯片技能", insert: "用 office-pptx 做一份演示：", icon: "演", color: "linear-gradient(135deg,#ffa45b,#e8571f)" },
			{ kw: ["技能", "skill", "能力"], name: "技能列表", desc: "查看当前可用技能", insert: "列出当前可用的技能并说明各自适用场景。", icon: "技", color: "linear-gradient(135deg,#b0b7c3,#7c8594)" }
		];
		// #endregion

		// #region helpers
		const NET = { failures: 0, blockedUntil: 0 };

		function hash(text) {
			let acc = 0;
			for (let i = 0; i < text.length; i += 1) acc = (acc * 31 + text.charCodeAt(i)) >>> 0;
			return acc;
		}

		function escapeXml(text) {
			return String(text).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]);
		}

		function placeholderImage(text, i) {
			const hue = (hash(text) + i * 29) % 360;
			const label = escapeXml(String(text).slice(0, 4));
			const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="125">' +
				'<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
				'<stop offset="0" stop-color="hsl(' + hue + ' 68% 62%)"/>' +
				'<stop offset="1" stop-color="hsl(' + ((hue + 46) % 360) + ' 64% 42%)"/>' +
				"</linearGradient></defs>" +
				'<rect width="200" height="125" fill="url(#g)"/>' +
				'<text x="100" y="68" font-size="20" fill="rgba(255,255,255,.92)" text-anchor="middle" font-family="sans-serif">' + label + "</text>" +
				"</svg>";
			return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
		}

		function truncate(text, max) {
			const clean = String(text || "").replace(/\s+/g, " ").trim();
			return clean.length > max ? clean.slice(0, max) + "…" : clean;
		}

		function hostOf(url) {
			try {
				return new URL(url).host.replace(/^www\./, "");
			} catch {
				return "";
			}
		}

		function promptsFor(query) {
			const lower = query.toLowerCase();
			let best = null;
			let bestScore = 0;
			for (const topic of PROMPT_LIB) {
				let score = 0;
				for (const kw of topic.kw) if (lower.includes(kw)) score += 1;
				if (score > bestScore) {
					bestScore = score;
					best = topic;
				}
			}
			const items = best
				? best.items.map((item) => ({ kind: "prompt", title: item.t, desc: item.d, text: item.text, icon: "✦" }))
				: [];
			items.push(
				{ kind: "prompt", title: "先给计划", desc: "拆步骤，不急着写", text: "把「" + query + "」拆成可执行步骤，先给计划再动手。" },
				{ kind: "prompt", title: "先问三个问题", desc: "补齐关键信息再开始", text: "在开始「" + query + "」之前，先问我 3 个关键澄清问题。" },
				{ kind: "prompt", title: "需求写具体", desc: "背景 / 约束 / 验收", text: "把「" + query + "」写清楚：背景、约束、验收标准，各一句话。" }
			);
			return items.slice(0, 5);
		}

		function appsFor(query) {
			const lower = query.toLowerCase();
			const hit = APPS.filter((app) => app.kw.some((kw) => lower.includes(kw)));
			return (hit.length > 0 ? hit : APPS.slice(0, 4)).map((app) => ({
				kind: "app",
				title: app.name,
				desc: app.desc,
				text: app.insert,
				icon: app.icon,
				color: app.color
			}));
		}

		async function fetchJson(url, signal) {
			const res = await fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
			if (!res.ok) throw new Error("HTTP " + res.status);
			return res.json();
		}

		function networkAllowed() {
			return Date.now() > NET.blockedUntil;
		}

		function noteNetworkFailure() {
			NET.failures += 1;
			if (NET.failures >= 2) {
				NET.blockedUntil = Date.now() + 60000;
				NET.failures = 0;
			}
		}

		function noteNetworkSuccess() {
			NET.failures = 0;
		}

		async function fetchWeb(query, signal) {
			const url = "https://zh.wikipedia.org/w/api.php?action=query&generator=search" +
				"&gsrsearch=" + encodeURIComponent(query) +
				"&gsrlimit=5&gsrnamespace=0&prop=extracts|pageimages&exintro=1&explaintext=1&exchars=90" +
				"&piprop=thumbnail&pithumbsize=96&format=json&origin=*";
			const json = await fetchJson(url, signal);
			const pages = json && json.query && json.query.pages ? Object.values(json.query.pages) : [];
			return pages
				.sort((a, b) => (a.index || 0) - (b.index || 0))
				.map((page) => ({
					kind: "web",
					title: page.title,
					desc: truncate(page.extract, 76) || "维基百科条目",
					url: "https://zh.wikipedia.org/wiki/" + encodeURIComponent(page.title),
					thumb: page.thumbnail && page.thumbnail.source ? page.thumbnail.source : null,
					icon: "网"
				}));
		}

		async function fetchImages(query, signal) {
			const url = "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
				"&gsrsearch=" + encodeURIComponent(query) +
				"&gsrnamespace=6&gsrlimit=9&prop=imageinfo&iiprop=url&iiurlwidth=200&format=json&origin=*";
			const json = await fetchJson(url, signal);
			const pages = json && json.query && json.query.pages ? Object.values(json.query.pages) : [];
			return pages
				.sort((a, b) => (a.index || 0) - (b.index || 0))
				.map((page) => {
					const info = page.imageinfo && page.imageinfo[0];
					const src = info && (info.thumburl || info.url);
					if (!src) return null;
					return {
						kind: "image",
						title: String(page.title || "").replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, ""),
						desc: "",
						url: info.descriptionurl || src,
						img: src
					};
				})
				.filter(Boolean);
		}

		function fallbackWeb(query) {
			const encoded = encodeURIComponent(query);
			return [
				{ kind: "web", title: "搜索「" + query + "」", desc: "在 Bing 上搜索这个关键词", url: "https://www.bing.com/search?q=" + encoded, icon: "搜" },
				{ kind: "web", title: "维基百科：" + query, desc: "直接打开对应条目", url: "https://zh.wikipedia.org/wiki/" + encoded, icon: "维" },
				{ kind: "web", title: "MDN：相关文档", desc: "以关键词检索 MDN", url: "https://developer.mozilla.org/zh-CN/search?q=" + encoded, icon: "M" }
			];
		}

		function placeholderImages(query) {
			return Array.from({ length: 6 }, (_, i) => ({
				kind: "image",
				title: query,
				desc: "",
				img: placeholderImage(query, i),
				url: ""
			}));
		}

		function findEditor() {
			return document.querySelector('[data-composer-card] [contenteditable="true"]');
		}

		function execInsert(text, replaceAll) {
			const editor = findEditor();
			if (!editor) return false;
			editor.focus();
			if (replaceAll) {
				const range = document.createRange();
				range.selectNodeContents(editor);
				const selection = window.getSelection();
				selection.removeAllRanges();
				selection.addRange(range);
			}
			return document.execCommand("insertText", false, text);
		}
		// #endregion

		// #region component
		const EMPTY_NET = { status: "idle", items: [] };

		function PromptPeek(props) {
			const inputActions = props ? props.inputActions : undefined;
			const actionsRef = React.useRef(inputActions);
			actionsRef.current = inputActions;

			const [draft, setDraft] = React.useState("");
			const [tab, setTab] = React.useState("prompt");
			const [active, setActive] = React.useState(0);
			const [engaged, setEngaged] = React.useState(false);
			const [closedFor, setClosedFor] = React.useState(null);
			const [web, setWeb] = React.useState(EMPTY_NET);
			const [images, setImages] = React.useState(EMPTY_NET);

			const query = draft.trim();
			const triggerOpen = /^[/@]/.test(query) || /[/@][^\s]*$/.test(query);
			const shortDraft = query.length >= 2 && query.length <= 30 && !triggerOpen;
			const open = shortDraft && closedFor !== query;

			// Track the composer draft without depending on internal input hooks.
			React.useEffect(() => {
				let frame = 0;
				const read = () => {
					const editor = findEditor();
					const text = editor ? editor.innerText.replace(/\u200b/g, "") : "";
					setDraft(text);
				};
				const schedule = () => {
					if (frame) cancelAnimationFrame(frame);
					frame = requestAnimationFrame(read);
				};
				read();
				document.addEventListener("input", schedule, true);
				document.addEventListener("keyup", schedule, true);
				const timer = window.setInterval(read, 700);
				return () => {
					if (frame) cancelAnimationFrame(frame);
					document.removeEventListener("input", schedule, true);
					document.removeEventListener("keyup", schedule, true);
					window.clearInterval(timer);
				};
			}, []);

			// Reset the closed marker once the draft changes.
			React.useEffect(() => {
				setClosedFor((prev) => (prev !== null && prev !== query ? null : prev));
			}, [query]);

			// Network-backed tabs: debounced, abortable, with a circuit breaker.
			React.useEffect(() => {
				if (!open || (tab !== "web" && tab !== "image")) return undefined;
				const controller = new AbortController();
				setWeb((s) => (s.status === "idle" ? { status: "loading", items: [] } : s));
				setImages((s) => (s.status === "idle" ? { status: "loading", items: [] } : s));
				const timer = window.setTimeout(() => {
					if (!networkAllowed()) {
						setWeb({ status: "error", items: [] });
						setImages({ status: "error", items: [] });
						return;
					}
					if (tab === "web") {
						fetchWeb(query, controller.signal)
							.then((items) => {
								noteNetworkSuccess();
								setWeb({ status: "done", items });
							})
							.catch((error) => {
								if (error && error.name === "AbortError") return;
								noteNetworkFailure();
								setWeb({ status: "error", items: [] });
							});
					} else {
						fetchImages(query, controller.signal)
							.then((items) => {
								noteNetworkSuccess();
								setImages({ status: "done", items });
							})
							.catch((error) => {
								if (error && error.name === "AbortError") return;
								noteNetworkFailure();
								setImages({ status: "error", items: [] });
							});
					}
				}, 280);
				return () => {
					window.clearTimeout(timer);
					controller.abort();
				};
			}, [open, tab, query]);

			const promptItems = React.useMemo(() => (open ? promptsFor(query) : []), [open, query]);
			const appItems = React.useMemo(() => (open ? appsFor(query) : []), [open, query]);
			const webItems = web.status === "done" && web.items.length > 0 ? web.items : fallbackWeb(query || "");
			const imageItems = images.status === "done" && images.items.length > 0 ? images.items : placeholderImages(query || "image");

			const rows = tab === "prompt" ? promptItems : tab === "web" ? webItems : tab === "image" ? imageItems : appItems;
			const counts = {
				prompt: promptItems.length,
				web: webItems.length,
				image: imageItems.length,
				app: appItems.length
			};

			React.useEffect(() => {
				setActive(0);
				setEngaged(false);
			}, [tab, query]);

			const pick = React.useCallback((item) => {
				if (!item) return;
				const replace = item.kind === "prompt";
				const text = item.text || "";
				if (item.kind === "web" || item.kind === "image") {
					const isRealImage = item.kind === "image" && /^https?:/i.test(item.img || "");
					const body = isRealImage
						? "![" + (item.title || "image") + "](" + item.img + ")"
						: item.kind === "image"
							? "[图片参考] " + (item.title || "")
							: (item.title || "") + " — " + (item.url || "");
					const actions = actionsRef.current;
					let done = false;
					if (actions && typeof actions.captureInsertion === "function" && typeof actions.insertText === "function") {
						const span = actions.captureInsertion();
						done = actions.insertText((draft && !draft.endsWith("\n") ? "\n" : "") + body, span);
					}
					if (!done && actions && typeof actions.setDraft === "function") {
						actions.setDraft(draft + (draft && !draft.endsWith("\n") ? "\n" : "") + body);
						done = true;
					}
					if (!done) execInsert(body, false);
				} else {
					const actions = actionsRef.current;
					let done = false;
					if (replace && actions && typeof actions.setDraft === "function") {
						actions.setDraft(text);
						done = true;
					}
					if (!done && actions && typeof actions.captureInsertion === "function" && typeof actions.insertText === "function") {
						const span = actions.captureInsertion();
						done = actions.insertText(text, span);
					}
					if (!done) execInsert(text, replace);
				}
				setClosedFor(query);
				setActive(0);
			}, [draft, query]);

			// Keyboard arbitration while the panel is open.
			React.useEffect(() => {
				if (!open) return undefined;
				const onKeyDown = (event) => {
					if (event.isComposing || event.keyCode === 229) return;
					const list = rows;
					if (event.key === "Escape") {
						event.preventDefault();
						event.stopPropagation();
						setClosedFor(query);
						return;
					}
					if (event.key === "ArrowDown" || event.key === "ArrowUp") {
						if (list.length === 0) return;
						event.preventDefault();
						event.stopPropagation();
						setEngaged(true);
						setActive((prev) => {
							const next = event.key === "ArrowDown" ? prev + 1 : prev - 1;
							if (next < 0) return list.length - 1;
							return next % list.length;
						});
						return;
					}
					if (event.key === "Enter" && engaged && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
						const item = list[active] || list[0];
						if (!item) return;
						event.preventDefault();
						event.stopPropagation();
						pick(item);
					}
				};
				document.addEventListener("keydown", onKeyDown, true);
				return () => document.removeEventListener("keydown", onKeyDown, true);
			}, [open, rows, active, engaged, pick, query]);

			// Pointer outside dismisses.
			React.useEffect(() => {
				if (!open) return undefined;
				const onPointerDown = (event) => {
					const target = event.target;
					if (!(target instanceof Node)) return;
					const card = document.querySelector("[data-prompt-peek]");
					if (card && card.contains(target)) return;
					if ((target.closest && target.closest("[data-composer-card]")) !== null) return;
					setClosedFor(query);
				};
				document.addEventListener("pointerdown", onPointerDown, true);
				return () => document.removeEventListener("pointerdown", onPointerDown, true);
			}, [open, query]);

			if (!open) return null;

			const tabs = [
				{ id: "prompt", label: "提示" },
				{ id: "web", label: "网页" },
				{ id: "image", label: "图片" },
				{ id: "app", label: "应用" }
			];

			const body = (() => {
				if (tab === "image") {
					return h(
						"div",
						{ className: "pp-grid" },
						imageItems.map((item, index) =>
							h(
								"button",
								{
									key: "img" + index,
									type: "button",
									className: "pp-tile",
									"data-active": String(index === active),
									title: item.title,
									onMouseDown: (event) => {
										event.preventDefault();
										setActive(index);
									},
									onClick: (event) => {
										event.preventDefault();
										pick(item);
									}
								},
								h("img", { src: item.img, alt: item.title, loading: "lazy" }),
								item.title ? h("span", null, item.title) : null
							)
						)
					);
				}
				if (tab === "web" && web.status === "loading" && web.items.length === 0) {
					return h("div", null, [0, 1, 2].map((i) => h("div", { key: i, className: "pp-skel" })));
				}
				return h(
					"div",
					null,
					rows.map((item, index) =>
						h(
							"button",
							{
								key: "row" + index,
								type: "button",
								className: "pp-row",
								"data-active": String(index === active),
								onMouseDown: (event) => {
									event.preventDefault();
									setActive(index);
								},
								onMouseEnter: () => setActive(index),
								onClick: (event) => {
									event.preventDefault();
									pick(item);
								}
							},
							h(
								"span",
								{
									className: "pp-ico",
									style: item.color ? { background: item.color, color: "#fff" } : undefined
								},
								item.thumb ? h("img", { src: item.thumb, alt: "", loading: "lazy" }) : item.icon || "·"
							),
							h(
								"span",
								{ className: "pp-main" },
								h("span", { className: "pp-title" + (item.kind === "app" ? " pp-mono" : "") }, item.title),
								item.desc ? h("span", { className: "pp-desc" }, item.desc) : null
							),
							item.kind === "web" && item.url ? h("span", { className: "pp-host" }, hostOf(item.url)) : null
						)
					)
				);
			})();

			return h(
				"div",
				{ className: "pp-card", "data-prompt-peek": "true", onMouseDown: (event) => event.preventDefault() },
				h(
					"div",
					{ className: "pp-head" },
					tabs.map((entry) =>
						h(
							"button",
							{
								key: entry.id,
								type: "button",
								className: "pp-tab",
								"data-on": String(tab === entry.id),
								onClick: (event) => {
									event.preventDefault();
									setTab(entry.id);
								}
							},
							entry.label,
							h("span", { className: "pp-count" }, String(counts[entry.id]))
						)
					),
					h("span", { className: "pp-spacer" }),
					h(
						"button",
						{
							type: "button",
							className: "pp-close",
							title: "关闭",
							onClick: (event) => {
								event.preventDefault();
								setClosedFor(query);
							}
						},
						"×"
					)
				),
				h("div", { className: "pp-body" }, body),
				h(
					"div",
					{ className: "pp-foot" },
					h("span", { className: "pp-key" }, "↑↓"),
					h("span", null, "选择"),
					h("span", { className: "pp-key" }, "Enter"),
					h("span", null, "填入"),
					h("span", { className: "pp-key" }, "Esc"),
					h("span", null, "关闭"),
					h(
						"span",
						{ className: "pp-src" },
						tab === "web" || tab === "image"
							? (web.status === "done" || images.status === "done" ? "维基 / Wikimedia" : "离线占位")
							: "本地联想"
					)
				)
			);
		}
		// #endregion

		// #region plugin
		function apply(ctx) {
			ctx.inject(["slots"], (scope) => {
				scope.slots.inject("conversation.input.overlay", () =>
					scope.slots.register({
						name: "conversation.input.overlay",
						id: "prompt-peek",
						order: 10
					}, PromptPeek)
				);
			});
		}
		exports.apply = apply;
		exports.inject = ["slots"];
		return module.exports;
	}
});
