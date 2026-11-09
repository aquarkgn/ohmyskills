// The registered factory id MUST equal the package name: the harness resolves
// /plugins/<package>/client.js and requires that exact id to register.
window.__ModuleLoader__.load({
	id: "dsh-plugin-ohmyskills-peek",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		const React = require("react");
		const h = React.createElement;

		// #region styles
		const STYLE_ID = "ohmyskills-peek/style";
		const CSS = `
.oms-root{position:absolute;left:0;right:0;bottom:calc(100% + 8px);z-index:125;--oms-bg:var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1,#ffffff));--oms-fg:var(--dsw-alias-label-primary,#1a1a1a);--oms-fg2:var(--dsw-alias-label-secondary,#555);--oms-fg3:var(--dsw-alias-label-tertiary,#8a8a8a);--oms-line:var(--dsw-alias-border-l1,#e4e4e4);--oms-hover:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.045));--oms-active:var(--dsw-alias-interactive-bg-active,rgba(0,0,0,.07));--oms-chip:var(--dsw-alias-bg-layer-3,#f2f3f5);--oms-brand:var(--dsw-alias-brand-primary,#4d6bfe);--oms-mono:var(--dsw-font-markdown-code,ui-monospace,SFMono-Regular,Menlo,monospace);font-family:var(--dsw-font-family,system-ui,-apple-system,sans-serif);font-size:13px;color:var(--oms-fg);box-sizing:border-box}
.oms-root *{box-sizing:border-box}
.oms-card{display:flex;flex-direction:column;max-height:460px;overflow:hidden;background:var(--oms-bg);border:1px solid var(--oms-line);border-radius:14px;box-shadow:0 18px 44px rgba(0,0,0,.20),0 2px 8px rgba(0,0,0,.08);isolation:isolate;backdrop-filter:none}
.oms-bar{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:12px;background:var(--oms-bg);border:1px solid var(--oms-line);box-shadow:0 8px 24px rgba(0,0,0,.14);cursor:pointer;width:100%;text-align:left;font:inherit;color:inherit}
.oms-bar:hover{background:var(--oms-active)}
.oms-bar-mark{flex:0 0 22px;width:22px;height:22px;border-radius:7px;background:linear-gradient(135deg,#7c8cff,#4d6bfe);color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700}
.oms-bar-text{min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;overflow:hidden}
.oms-bar-row{display:flex;align-items:center;gap:7px;min-width:0;overflow:hidden}
.oms-bar-why{font-size:11px;line-height:1.3;color:var(--oms-fg3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oms-bar-tag{font-size:10.5px;color:var(--oms-fg3);background:var(--oms-chip);padding:1px 6px;border-radius:6px;white-space:nowrap;flex:0 0 auto}
.oms-bar-name{font-weight:600;white-space:nowrap}
.oms-bar-dom{font-size:11.5px;color:var(--oms-fg3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oms-bar-score{font-family:var(--oms-mono);font-size:11px;color:var(--oms-fg2);padding:1px 6px;border-radius:6px;background:var(--oms-chip)}
.oms-bar-more{font-size:11px;color:var(--oms-fg3);white-space:nowrap}
.oms-bar-hint{margin-left:auto;font-size:10.5px;color:var(--oms-fg3);white-space:nowrap}
.oms-head{display:flex;align-items:center;gap:2px;padding:6px 8px;border-bottom:1px solid var(--oms-line);flex:0 0 auto;flex-wrap:nowrap;overflow:hidden}
.oms-tab{appearance:none;border:0;background:transparent;color:var(--oms-fg2);font:inherit;font-size:12.5px;line-height:1;padding:7px 10px;border-radius:8px;cursor:pointer;display:flex;align-items:center;gap:5px;white-space:nowrap}
.oms-tab:hover{background:var(--oms-hover)}
.oms-tab[data-on="true"]{color:var(--oms-fg);background:var(--oms-active);font-weight:600}
.oms-count{font-size:10.5px;min-width:15px;height:15px;padding:0 4px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;background:var(--oms-chip);color:var(--oms-fg3);font-weight:500}
.oms-head-grow{flex:1 1 auto;display:flex;align-items:center;gap:2px;overflow:hidden}
.oms-q{display:flex;align-items:center;gap:6px;padding:6px 11px;border-bottom:1px solid var(--oms-line);font-size:12px;color:var(--oms-fg2);flex:0 0 auto}
.oms-q b{font-weight:600;color:var(--oms-fg);max-width:60%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oms-close{appearance:none;border:0;background:transparent;color:var(--oms-fg3);cursor:pointer;font-size:16px;line-height:1;padding:6px 8px;border-radius:7px;flex:0 0 auto}
.oms-close:hover{background:var(--oms-hover);color:var(--oms-fg)}
.oms-body{flex:1 1 auto;overflow-y:auto;padding:5px;min-height:64px;overscroll-behavior:contain}
.oms-row{display:flex;align-items:flex-start;gap:10px;padding:8px 9px;border-radius:9px;cursor:pointer;border:0;background:transparent;width:100%;text-align:left;font:inherit;color:inherit}
.oms-row[data-active="true"]{background:var(--oms-active)}
.oms-row:hover{background:var(--oms-hover)}
.oms-ico{flex:0 0 26px;width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;background:var(--oms-chip);color:var(--oms-fg2);margin-top:1px}
.oms-main{display:flex;flex-direction:column;min-width:0;flex:1;gap:2px}
.oms-line1{display:flex;align-items:center;gap:7px;min-width:0}
.oms-name{font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oms-mono{font-family:var(--oms-mono);font-size:12px}
.oms-tag{font-size:10.5px;color:var(--oms-fg3);background:var(--oms-chip);padding:1px 6px;border-radius:6px;white-space:nowrap;flex:0 0 auto}
.oms-score{margin-left:auto;font-family:var(--oms-mono);font-size:11px;color:var(--oms-fg2);flex:0 0 auto}
.oms-line2{font-size:11.5px;color:var(--oms-fg3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oms-line3{font-size:11.5px;color:var(--oms-fg2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oms-desc{font-size:11.5px;color:var(--oms-fg3);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.45}
.oms-quote{padding:6px 9px;border-left:2px solid var(--oms-line);margin-left:1px;font-size:12px;color:var(--oms-fg2);white-space:pre-wrap;word-break:break-word;line-height:1.45}
.oms-acts{display:flex;gap:5px;margin-top:3px;flex-wrap:wrap}
.oms-act{appearance:none;border:1px solid var(--oms-line);background:transparent;color:var(--oms-fg2);font:inherit;font-size:11px;line-height:1;padding:4px 8px;border-radius:6px;cursor:pointer}
.oms-act:hover{background:var(--oms-hover);color:var(--oms-fg)}
.oms-act[data-primary="true"]{border-color:transparent;background:var(--oms-brand);color:#fff}
.oms-act[data-primary="true"]:hover{filter:brightness(1.06)}
.oms-section{padding:4px 8px 5px;font-size:10.5px;font-weight:600;letter-spacing:.02em;color:var(--oms-fg3)}
.oms-doc{margin:2px 6px 8px;padding:10px 12px;border-radius:10px;background:var(--oms-chip);max-height:260px;overflow:auto}
.oms-doc pre{margin:0;font-family:var(--oms-mono);font-size:11.5px;line-height:1.55;white-space:pre-wrap;word-break:break-word;color:var(--oms-fg2)}
.oms-doc-head{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:11px;color:var(--oms-fg3)}
.oms-path{font-family:var(--oms-mono);font-size:10.5px;color:var(--oms-fg3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oms-foot{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:6px 11px;border-top:1px solid var(--oms-line);font-size:10.5px;color:var(--oms-fg3);flex-wrap:wrap}
.oms-key{font-family:var(--oms-mono);border:1px solid var(--oms-line);border-radius:4px;padding:0 4px;line-height:15px;background:var(--oms-chip)}
.oms-src{margin-left:auto;display:flex;align-items:center;gap:6px}
.oms-dot{width:6px;height:6px;border-radius:50%;background:#9aa0a6;display:inline-block}
.oms-dot[data-on="true"]{background:#22c55e}
.oms-empty{padding:22px 12px;text-align:center;color:var(--oms-fg3);font-size:12px;line-height:1.7}
@media (prefers-reduced-motion:reduce){.oms-card,.oms-bar{transition:none}}
`;

		if (typeof document !== "undefined" && document.querySelector('style[data-plugin-css="' + STYLE_ID + '"]') === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "ohmyskills-peek";
			tag.dataset.pluginCss = STYLE_ID;
			tag.textContent = CSS;
			document.head.appendChild(tag);
		}
		// #endregion

		// #region dataset
		const D = ((typeof window !== "undefined" && window.__OHMYSKILLS_DATA__) || {
			generated_at: "",
			total_skills: 0,
			tok: [],
			skills: [],
			sessions: [],
			editor: {}
		});
		const TOK = D.tok || [];
		function tokify(value) {
			const n = typeof value === "number" ? value : parseInt(String(value), 10);
			return Number.isFinite(n) && TOK[n] !== undefined ? TOK[n] : "";
		}
		const SKILLS = (D.skills || []).map((s) => ({
			name: s.n,
			desc: s.s,
			domain: s.d,
			domainName: tokify(s.dn) || s.d,
			triggers: s.t || [],
			prompts: (s.p || []).map((p) => ({ title: p.t, prompt: p.q, scenario: p.c })),
			history: s.h || 0
		}));
		const BY_NAME = Object.create(null);
		SKILLS.forEach((s) => {
			BY_NAME[s.name] = s;
		});
		const SESSIONS = (D.sessions || []).map((s) => ({
			editor: tokify(s.e),
			sessionId: s.sid,
			ts: s.ts || 0,
			prompt: s.q || "",
			skill: s.m ? tokify(s.m) : ""
		}));
		const EDITOR_COUNTS = Object.keys(D.editor || {}).reduce((acc, k) => {
			acc[tokify(k) || k] = D.editor[k];
			return acc;
		}, {});
		const GENERATED_AT = D.generated_at || "";
		const SNAPSHOT_STALE_MS = 7 * 24 * 3600 * 1000;
		const DRAFT_MIN = 2;
		const DRAFT_MAX = 80;
		const DEBOUNCE_MS = 400;
		const API_DEFAULT = "http://127.0.0.1:39091";
		// #endregion

		// #region ranking (mirrors `ohmyskills route` scoring)
		function lower(value) {
			return String(value || "").toLowerCase();
		}

		function maxHistory() {
			let max = 1;
			SKILLS.forEach((s) => {
				if (s.history > max) max = s.history;
			});
			Object.keys(EDITOR_COUNTS).forEach((k) => {
				if (EDITOR_COUNTS[k] > max) max = EDITOR_COUNTS[k];
			});
			return max;
		}
		const MAX_HISTORY = maxHistory();

		// Scoring mirrors `ohmyskills route` (ohmyskills-core/src/ranking.rs):
		// triggers, then the request's content words hit against the description's
		// scope statement, damped by description length.
		const FILLER = ["帮我", "帮忙", "麻烦", "请", "一下", "这个", "那个", "怎样", "怎么", "如何", "可以", "能否", "我想", "我要", "给我", "需要", "帮我做", "用于", "关于", "以及", "然后", "并且", "还有", "处理"];
		const NAME_FRAGMENT_WEIGHT = 0.2;
		const KEY_TRIGGER_WEIGHT = 1.6;
		const TRIGGER_WEIGHT = 1;
		const DESC_COVERAGE_WEIGHT = 2.4;

		function round2(v) {
			return Math.round(v * 100) / 100;
		}

		function stripFiller(text) {
			let out = text;
			for (const word of FILLER) out = out.split(word).join("");
			return out.replace(/[^\p{L}\p{N}]/gu, "");
		}

		function runs(text, min) {
			const list = [];
			let current = "";
			for (const ch of text) {
				if (/[\p{L}\p{N}]/u.test(ch)) current += ch;
				else {
					if (Array.from(current).length >= min) list.push(current);
					current = "";
				}
			}
			if (Array.from(current).length >= min) list.push(current);
			return list;
		}

		function commonRun(a, b) {
			const x = Array.from(a);
			const y = Array.from(b);
			let best = 0;
			let prev = new Array(y.length + 1).fill(0);
			for (let i = 1; i <= x.length; i += 1) {
				const cur = new Array(y.length + 1).fill(0);
				for (let j = 1; j <= y.length; j += 1) {
					if (x[i - 1] === y[j - 1]) {
						cur[j] = prev[j - 1] + 1;
						if (cur[j] > best) best = cur[j];
					}
				}
				prev = cur;
			}
			return best;
		}

		function scoreSkill(skill, q) {
			if (!q) return { points: 0, reason: "" };
			const name = lower(skill.name);
			const desc = lower(skill.desc || "");
			const reasons = [];
			let points = 0;
			if (name === q) {
				points += 1.5;
				reasons.push("名称完全匹配");
			} else if (q.indexOf(name) !== -1) {
				points += 1;
				reasons.push("名称包含匹配");
			}
			// Longest first so overlapping phrases do not double count; the first
			// surviving phrase is the skill's key trigger.
			const phrases = skill.triggers
				.map((t) => lower(t).trim())
				.filter((t) => Array.from(t).length >= 2 && t !== name)
				.sort((a, b) => Array.from(b).length - Array.from(a).length);
			const key = phrases[0];
			const hits = [];
			for (const phrase of phrases) {
				if (q.indexOf(phrase) === -1) continue;
				let weight = TRIGGER_WEIGHT;
				if (phrase === key) weight = KEY_TRIGGER_WEIGHT;
				else if (/^[\x00-\x7f]+$/.test(phrase) && (name.indexOf(phrase) !== -1 || phrase.indexOf(name) !== -1)) weight = NAME_FRAGMENT_WEIGHT;
				points += weight * Array.from(phrase).length;
				hits.push(phrase);
			}
			if (hits.length > 0) reasons.push("命中触发词 [" + hits.slice(0, 5).join(" / ") + "]");
			// Content-word hit rate against the scope statement (text before "不做…");
			// the same runs elsewhere in the description count at half weight.
			const stripped = stripFiller(q);
			const probe = Array.from(stripped).length >= 2 ? stripped : q;
			const probeRuns = runs(probe, 2);
			const probeLen = probeRuns.reduce((n, r) => n + Array.from(r).length, 0) || 1;
			for (const [scope, penalty] of [[(desc.split(/[不做不用不适用⚠]/)[0] || "").trim(), 1], [desc, 0.5]]) {
				if (!scope) continue;
				const scopeRuns = runs(scope, 2);
				const matched = probeRuns.filter((r) => scopeRuns.some((c) => c.indexOf(r) !== -1 || r.indexOf(c) !== -1 || commonRun(r, c) >= 2));
				if (matched.length === 0) continue;
				const covered = matched.reduce((n, r) => n + Array.from(r).length, 0);
				const focus = Math.min(Math.max(Math.sqrt(75 / Math.max(Array.from(scope).length, 60)), 0.35), 1);
				points += DESC_COVERAGE_WEIGHT * matched.length * focus * Math.pow(covered / probeLen, 2) * penalty;
				reasons.push("描述共享词 " + matched.slice(0, 3).join("/") + (penalty < 1 ? "（仅出现在排除条款中）" : ""));
				break;
			}
			return { points, reason: reasons.join(" · ") };
		}

		function routeSkills(query, limit) {
			const q = lower(query).trim();
			const cap = limit || 5;
			if (q.length === 0) {
				return SKILLS.slice()
					.sort((a, b) => b.history - a.history || a.name.localeCompare(b.name))
					.slice(0, cap)
					.map((s) => ({ skill: s, score: s.history > 0 ? 1 + s.history / MAX_HISTORY : 0.2, reason: s.history > 0 ? "最近最常用（已调度 " + s.history + " 次）" : "高频日常场景精选", history: s.history }));
			}
			const out = [];
			for (const skill of SKILLS) {
				const { points, reason } = scoreSkill(skill, q);
				if (points <= 0) continue;
				const histWeight = Math.min(skill.history / MAX_HISTORY, 1);
				out.push({ skill, score: round2(points * (1 + 0.25 * histWeight)), reason: reason || "描述相关", history: skill.history });
			}
			out.sort((a, b) => b.score - a.score || a.skill.name.localeCompare(b.skill.name));
			return out.slice(0, cap);
		}

		function searchSessions(query, limit) {
			const q = lower(query).trim();
			const cap = limit || 6;
			const scored = [];
			for (const item of SESSIONS) {
				if (!item.prompt) continue;
				const text = lower(item.prompt);
				let score = 0;
				let idx = text.indexOf(q);
				if (q && idx !== -1) score += 1.6;
				if (q && !score) {
					const chars = Array.from(q);
					const longest = Math.min(6, chars.length);
					let best = 0;
					for (let size = longest; size >= 2; size -= 1) {
						for (let i = 0; i <= chars.length - size; i += 1) {
							const piece = chars.slice(i, i + size).join("");
							if (piece.trim() && text.indexOf(piece) !== -1) {
								best = Math.max(best, size);
								break;
							}
						}
						if (best > 0) break;
					}
					// A 2–3 char coincidence is weak: it should add confidence to a history
					// row, never surface one on its own (that is what the min-score cut does).
					if (best >= 4) score += 1.4;
					else if (best === 3) score += 0.55;
					else if (best === 2) score += 0.2;
				}
				if (item.skill) {
					const linked = BY_NAME[item.skill];
					if (linked) {
						for (const trigger of linked.triggers) {
							if (q && q.indexOf(lower(trigger)) !== -1) {
								score += 0.45;
								break;
							}
						}
						if (lower(item.skill) === q) score += 0.6;
					}
				}
				if (score < 0.95) continue;
				const age = Math.max(0, Date.now() / 1000 - item.ts);
				score += Math.max(0, 0.3 - (age / (90 * 86400)) * 0.3);
				scored.push({ item, score });
			}
			scored.sort((a, b) => b.score - a.score || b.item.ts - a.item.ts);
			const seen = new Set();
			return scored
				.filter((x) => {
					const key = x.item.prompt.slice(0, 80);
					if (seen.has(key)) return false;
					seen.add(key);
					return true;
				})
				.slice(0, cap)
				.map((x) => x.item);
		}

		const COPY_INTENT = /整理|文档|保存|记录|写|总结|归档|笔记/;
		const REPORT_INTENT = /周报|日报|月报|汇报|总结/;

		function searchPrompts(query, limit) {
			const q = lower(query).trim();
			const cap = limit || 6;
			const copyIntent = COPY_INTENT.test(q);
			const reportIntent = REPORT_INTENT.test(q);
			const domainBoost = (skill) => {
				if (copyIntent && skill.name === "notes") return 1.2;
				if (reportIntent && skill.name === "work-report") return 1.2;
				return 0;
			};
			const routed = routeSkills(query, 10);
			const order = new Map();
			routed.forEach((r, i) => order.set(r.skill.name, i));
			const out = [];
			for (const skill of SKILLS) {
				for (const prompt of skill.prompts) {
					if (!prompt.prompt) continue;
					let bonus = domainBoost(skill);
					if (order.has(skill.name)) bonus += 1.4 - order.get(skill.name) * 0.12;
					const text = lower(prompt.prompt + " " + prompt.title + " " + prompt.scenario);
					let score = bonus;
					if (q && text.indexOf(q) !== -1) score += 1.2;
					if (score <= 0) continue;
					out.push({ skill, prompt, score });
				}
			}
			out.sort((a, b) => b.score - a.score);
			const seen = new Set();
			return out.filter((x) => {
				const key = x.prompt.prompt;
				if (seen.has(key)) return false;
				seen.add(key);
				return true;
			}).slice(0, cap);
		}
		// #endregion

		// #region api client
		const API = { base: API_DEFAULT, online: null, checkedAt: 0 };

		function apiBase() {
			try {
				const saved = window.localStorage && window.localStorage.getItem("ohmyskills-peek/api");
				if (saved) return saved;
			} catch (error) {
				/* storage unavailable */
			}
			return API_DEFAULT;
		}

		async function apiGet(path, signal, timeoutMs) {
			const controller = new AbortController();
			const timer = window.setTimeout(() => controller.abort(), timeoutMs || 1200);
			const relay = () => controller.abort();
			if (signal) signal.addEventListener("abort", relay);
			try {
				const res = await fetch(apiBase() + path, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
				if (!res.ok) throw new Error("HTTP " + res.status);
				API.online = true;
				API.checkedAt = Date.now();
				return await res.json();
			} finally {
				window.clearTimeout(timer);
				if (signal) signal.removeEventListener("abort", relay);
			}
		}

		async function probeApi() {
			try {
				await apiGet("/health", null, 900);
				return true;
			} catch (error) {
				API.online = false;
				API.checkedAt = Date.now();
				return false;
			}
		}

		async function remoteRoute(query, limit, signal) {
			const data = await apiGet("/route?q=" + encodeURIComponent(query) + "&limit=" + limit, signal);
			const list = (data && data.candidates) || [];
			return list
				.map((c) => {
					const skill = BY_NAME[c.name];
					if (!skill) return null;
					const prompts = (c.prompts || []).map((p) => ({ title: p.title, prompt: p.prompt, scenario: p.scenario }));
					const merged = prompts.length > 0 ? Object.assign({}, skill, { prompts }) : skill;
					return { skill: merged, score: Number(c.score) || 0, reason: c.reason || "", history: Number(c.history_count) || skill.history };
				})
				.filter(Boolean);
		}

		async function remoteSearch(query, kind, limit, signal) {
			const data = await apiGet("/search?q=" + encodeURIComponent(query) + "&kind=" + kind + "&limit=" + limit, signal);
			const items = (data && data.items) || [];
			if (kind === "session") {
				return items
					.map((x) => ({ editor: x.editor, sessionId: String(x.session_id || "").slice(0, 8), ts: x.timestamp, prompt: x.snippet || x.user_input || "", skill: x.matched_skill || "" }))
					.filter((x) => x.prompt);
			}
			return items
				.map((x) => {
					const skill = BY_NAME[x.skill];
					if (!skill) return null;
					return { skill, prompt: { title: x.title || "", prompt: x.prompt || "", scenario: x.scenario || "" }, score: Number(x.score) || 0 };
				})
				.filter(Boolean);
		}

		async function fetchDoc(name, lines) {
			const data = await apiGet("/skill/" + encodeURIComponent(name) + "/doc?lines=" + (lines || 40), null, 1500);
			return { head: String(data.head || ""), path: String(data.path || ""), total: Number(data.lines_total) || 0, remote: true };
		}

		function recordUsage(skillName, prompt, outcome) {
			if (API.online === true) {
				try {
					fetch(apiBase() + "/record", {
						method: "POST",
						mode: "cors",
						headers: { "content-type": "application/json" },
						credentials: "omit",
						referrerPolicy: "no-referrer",
						keepalive: true,
						body: JSON.stringify({ skill: skillName, prompt: prompt, source: "dsh", outcome: outcome || "fill" })
					}).catch(() => {});
					return;
				} catch (error) {
					/* fall through to the local buffer */
				}
			}
			// Without the service the panel still keeps its own adoption trail so
			// that `npx`-less installs are not silently unmeasured.
			try {
				const KEY = "ohmyskills-peek/events";
				const list = JSON.parse(window.localStorage.getItem(KEY) || "[]");
				list.push({ ts: Math.floor(Date.now() / 1000), skill: skillName, prompt: String(prompt || "").slice(0, 200), outcome: outcome || "fill" });
				window.localStorage.setItem(KEY, JSON.stringify(list.slice(-200)));
			} catch (error) {
				/* storage unavailable */
			}
		}
		// #endregion

		// #region composer bridge
		function findEditor() {
			return document.querySelector("[data-composer-card] [contenteditable='true']");
		}

		function readDraft() {
			const editor = findEditor();
			return editor ? editor.innerText.replace(/\u200b/g, "") : "";
		}

		function execInsert(text, replaceAll) {
			const editor = findEditor();
			if (!editor) return false;
			editor.focus();
			if (replaceAll) {
				const range = document.createRange();
				range.selectNodeContents(editor);
				const selection = window.getSelection();
				if (selection) {
					selection.removeAllRanges();
					selection.addRange(range);
				}
			}
			return document.execCommand("insertText", false, text);
		}

		function writeDraft(actions, text, append) {
			const current = readDraft();
			const next = append && current && !current.endsWith("\n") ? current + "\n" + text : append ? current + text : text;
			if (actions && typeof actions.setDraft === "function") {
				actions.setDraft(next);
				return true;
			}
			if (actions && typeof actions.captureInsertion === "function" && typeof actions.insertText === "function") {
				const span = actions.captureInsertion();
				if (actions.insertText(text, span)) return true;
			}
			return execInsert(next, true);
		}

		function timeAgo(ts) {
			if (!ts) return "";
			const delta = Math.max(0, Date.now() / 1000 - ts);
			if (delta < 60) return "刚刚";
			if (delta < 3600) return Math.floor(delta / 60) + " 分钟前";
			if (delta < 86400) return Math.floor(delta / 3600) + " 小时前";
			if (delta < 86400 * 30) return Math.floor(delta / 86400) + " 天前";
			const d = new Date(ts * 1000);
			return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
		}

		/** Composer chips serialize as `@[label](...)`; only the label matters for routing. */
		function stripChipSyntax(text) {
			return String(text || "")
				.replace(/@\[[^\]]*\]\([^)]*\)/g, " ")
				.replace(/@\[([^\]]*)\](?![(])/g, "$1")
				.replace(/\s+/g, " ")
				.trim();
		}

		function truncate(text, size) {
			const value = String(text || "").replace(/\s+/g, " ").trim();
			return value.length > size ? value.slice(0, size - 1) + "…" : value;
		}
		// #endregion

		// #region launcher
		/** The always-visible entry point. Lives in the composer's leading accessory
		 *  slot (next to the "+" button), so it needs no draft and no overlay anchor:
		 *  if the overlay slot itself is broken, the button still opens the panel. */
		function OmsLauncher(props) {
			const [draft, setDraft] = React.useState("");
			const [open, setOpen] = React.useState(false);
			const [query, setQuery] = React.useState("");
			const actionsRef = React.useRef(props ? props.inputActions : undefined);
			actionsRef.current = props ? props.inputActions : undefined;

			React.useEffect(() => {
				let frame = 0;
				const read = () => {
					frame = 0;
					const text = readDraft();
					setDraft(text);
					setQuery((prev) => (prev === "" ? text.trim().slice(0, 160) : prev));
				};
				const run = () => {
					if (typeof requestAnimationFrame === "function" && typeof cancelAnimationFrame === "function") {
						if (frame) cancelAnimationFrame(frame);
						frame = requestAnimationFrame(read);
					} else {
						read();
					}
				};
				read();
				document.addEventListener("input", run, true);
				document.addEventListener("keyup", run, true);
				return () => {
					if (frame) cancelAnimationFrame(frame);
					document.removeEventListener("input", run, true);
					document.removeEventListener("keyup", run, true);
				};
			}, []);

			const toggle = React.useCallback(
				(event) => {
					if (event) {
						event.preventDefault();
						event.stopPropagation();
					}
					const typed = readDraft().trim().slice(0, 160);
					setQuery(typed || query);
					setDraft(typed);
					setOpen((prev) => !prev);
				},
				[query]
			);

			const rows = React.useMemo(() => routeSkills(query, 5), [query]);
			const onPick = React.useCallback(
				(item) => {
					if (!item) return;
					const example = item.skill.prompts && item.skill.prompts[0] ? item.skill.prompts[0].prompt : "";
					writeDraft(actionsRef.current, (query || example || "/" + item.skill.name) + "\n用 " + item.skill.name + " 技能处理。", false);
					recordUsage(item.skill.name, query || example, "fill");
					setOpen(false);
				},
				[query]
			);

			const style = {
				appearance: "none",
				border: "1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.12))",
				background: "var(--dsw-alias-bg-layer-2,transparent)",
				color: "var(--dsw-alias-label-secondary,#555)",
				font: "inherit",
				fontSize: "12px",
				lineHeight: "1",
				padding: "6px 8px",
				borderRadius: "8px",
				cursor: "pointer",
				display: "flex",
				alignItems: "center",
				gap: "5px",
				whiteSpace: "nowrap"
			};

			if (!open) {
				return h(
					"button",
					{ type: "button", title: "OhMySkills：查看当前草稿匹配的技能", style, onMouseDown: (e) => e.preventDefault(), onClick: toggle },
					"技",
					draft.trim() ? h("span", { style: { opacity: 0.7 } }, String(draft.trim().length)) : null
				);
			}

			return h(
				"div",
				{
					"data-ohmyskills-launcher": "true",
					style: {
						position: "absolute",
						left: 0,
						bottom: "calc(100% + 8px)",
						zIndex: 130,
						width: "360px",
						maxWidth: "80vw",
						background: "var(--dsw-specific-menu,var(--dsw-alias-bg-layer-1,#fff))",
						color: "var(--dsw-alias-label-primary,#111)",
						border: "1px solid var(--dsw-alias-border-l1,#e4e4e4)",
						borderRadius: "12px",
						boxShadow: "0 16px 40px rgba(0,0,0,.22)",
						padding: "6px",
						fontSize: "13px"
					},
					onMouseDown: (e) => e.preventDefault()
				},
				h(
					"div",
					{ style: { padding: "4px 6px 6px", fontSize: "11px", color: "var(--dsw-alias-label-tertiary,#888)" } },
					query ? "草稿：" + truncate(query, 34) : "草稿为空，下面是常用技能"
				),
				rows.length === 0
					? h("div", { style: { padding: "14px 8px", color: "var(--dsw-alias-label-tertiary,#888)" } }, "没有命中技能，换个说法试试")
					: rows.map((row) =>
							h(
								"button",
								{
									key: row.skill.name,
									type: "button",
									style: {
										appearance: "none",
										border: 0,
										background: "transparent",
										color: "inherit",
										font: "inherit",
										textAlign: "left",
										width: "100%",
										padding: "7px 8px",
										borderRadius: "8px",
										cursor: "pointer"
									},
									onClick: () => onPick(row)
								},
								h("div", { style: { fontWeight: 600, fontFamily: "var(--dsw-font-markdown-code,Menlo,monospace)" } }, row.skill.name),
								h("div", { style: { fontSize: "11px", color: "var(--dsw-alias-label-tertiary,#888)" } }, truncate(row.reason || row.skill.desc, 46))
							)
						),
				h(
					"button",
					{
						type: "button",
						style: { appearance: "none", border: 0, background: "transparent", color: "var(--dsw-alias-label-tertiary,#888)", font: "inherit", fontSize: "11px", padding: "6px 8px", cursor: "pointer" },
						onClick: toggle
					},
					"关闭"
				)
			);
		}
		// #endregion

		// #region token highlight
		function highlight(text, query) {
			const q = String(query || "").trim();
			const value = String(text || "");
			if (!q) return value;
			const idx = value.toLowerCase().indexOf(q.toLowerCase());
			if (idx === -1) return value;
			return value.slice(0, idx) + "\u2038" + value.slice(idx, idx + q.length) + "\u2039" + value.slice(idx + q.length);
		}
		// #endregion

		function OmsPeek(props) {
			const inputActions = props ? props.inputActions : undefined;
			const actionsRef = React.useRef(inputActions);
			actionsRef.current = inputActions;

			const [draft, setDraft] = React.useState("");
			const [settled, setSettled] = React.useState("");
			const [mode, setMode] = React.useState("idle");
			const [tab, setTab] = React.useState("suggest");
			const [active, setActive] = React.useState(0);
			const [engaged, setEngaged] = React.useState(false);
			const [closedFor, setClosedFor] = React.useState(null);
			const [doc, setDoc] = React.useState(null);
			const [online, setOnline] = React.useState(null);
			const [remote, setRemote] = React.useState(null);

			const fullQuery = settled.trim();
			// The wide panel is capped at DRAFT_MAX; the hint bar uses a head slice so a
			// long pasted draft still surfaces the best skill instead of nothing.
			const query = fullQuery.slice(0, 160);

			// Observe the draft through DOM events, independent of internal input hooks.
			React.useEffect(() => {
				let frame = 0;
				const read = () => {
					frame = 0;
					setDraft(readDraft());
				};
				const run = () => {
					if (typeof requestAnimationFrame === "function" && typeof cancelAnimationFrame === "function") {
						if (frame) cancelAnimationFrame(frame);
						frame = requestAnimationFrame(read);
					} else {
						read();
					}
				};
				read();
				const observer = typeof MutationObserver === "function" ? new MutationObserver(() => read()) : null;
				const editor = findEditor();
				if (observer && editor) observer.observe(editor, { childList: true, characterData: true, subtree: true });
				document.addEventListener("input", run, true);
				document.addEventListener("keyup", run, true);
				document.addEventListener("paste", run, true);
				document.addEventListener("compositionend", run, true);
				const timer = window.setInterval(read, 800);
				return () => {
					if (frame) cancelAnimationFrame(frame);
					if (observer) observer.disconnect();
					document.removeEventListener("input", run, true);
					document.removeEventListener("keyup", run, true);
					document.removeEventListener("paste", run, true);
					document.removeEventListener("compositionend", run, true);
					window.clearInterval(timer);
				};
			}, []);

			// Debounce the settled query the ranking operates on.
			React.useEffect(() => {
				const value = draft.trim();
				if (value.length < DRAFT_MIN) {
					setSettled("");
					return undefined;
				}
				// Long pasted drafts still get the one-line hint; only the wide panel
				// is length-capped anyway (DRAFT_MAX), so never blank it out here.
				const timer = window.setTimeout(() => setSettled(value), DEBOUNCE_MS);
				return () => window.clearTimeout(timer);
			}, [draft]);

			// Normalize a chip turn into its plain text once the user edits around it.
			React.useEffect(() => {
				if (!/@\[[^\]]+\]\s*/.test(draft)) return;
				const plain = stripChipSyntax(draft);
				if (plain !== draft) setSettled(plain.trim().slice(0, 120));
			}, [draft]);

			// Probe the local API once per mount; the snapshot stays the fallback.
			React.useEffect(() => {
				let alive = true;
				probeApi().then((ok) => {
					if (alive) setOnline(ok);
				});
				return () => {
					alive = false;
				};
			}, []);

			// Pull the remote route when the API answered and the query settled.
			React.useEffect(() => {
				if (online !== true || !settled.trim()) {
					setRemote(null);
					return undefined;
				}
				const controller = new AbortController();
				let alive = true;
				remoteRoute(settled, 5, controller.signal)
					.then((list) => {
						if (!alive) return;
						setRemote({ query: settled, routing: list, sessions: null, prompts: null });
					})
					.catch(() => {
						if (!alive) return;
						setOnline(false);
					});
				return () => {
					alive = false;
					controller.abort();
				};
			}, [online, settled]);

			const slimQuery = query.length >= DRAFT_MIN;
			// While a `/` command or an `@` reference is being typed the native menus own
			// the space above the composer; the panel steps aside.
			const nativeMenu = /(^|\n)\//.test(draft) || /@[^\s]*$/.test(query);
			const suppressed = nativeMenu || /\/[^\s]*$/.test(query);
			const slimOpen = slimQuery && !suppressed && closedFor !== settled;
			const pinned = mode === "wide" && fullQuery.length <= DRAFT_MAX;
			const hidden = !pinned && !slimOpen;
			const renderMode = pinned ? "wide" : "compact";

			// Reopen on a changed query.
			React.useEffect(() => {
				setClosedFor((prev) => (prev !== null && prev !== settled ? null : prev));
			}, [settled]);

			const useRemote = online === true && remote !== null && remote.query === settled;
			// A short draft matches many skills through a single shared trigger; only
	// the head of the list is worth showing.
	const suggestionsRaw = React.useMemo(() => (useRemote ? remote.routing : routeSkills(query || draft, 5)), [useRemote, remote, query, draft]);
	const suggestions = suggestionsRaw.length > 1 ? [suggestionsRaw[0]] : suggestionsRaw;
			const sessions = React.useMemo(() => {
				if (useRemote && remote.sessions) return remote.sessions;
				return query ? searchSessions(query, 6) : [];
			}, [useRemote, remote, query]);
			const prompts = React.useMemo(() => {
				if (useRemote && remote.prompts) return remote.prompts;
				return query ? searchPrompts(query, 6) : [];
			}, [useRemote, remote, query]);

			// Lazy-load the remote halves once the wide panel needs them.
			React.useEffect(() => {
				if (!useRemote || !remote || !query) return undefined;
				const wanted = tab === "history" ? "session" : tab === "prompt" ? "prompt" : null;
				if (!wanted || remote[wanted]) return undefined;
				const controller = new AbortController();
				let alive = true;
				remoteSearch(query, wanted, wanted === "session" ? 6 : 8, controller.signal)
					.then((items) => {
						if (!alive) return;
						setRemote((prev) => (prev && prev.query === query ? Object.assign({}, prev, { [wanted]: items }) : prev));
					})
					.catch(() => {});
				return () => {
					alive = false;
					controller.abort();
				};
			}, [useRemote, remote, tab, query]);

			const rows = tab === "suggest" ? suggestions : tab === "history" ? sessions : prompts;

			React.useEffect(() => {
				setActive(0);
				setEngaged(false);
				setDoc(null);
			}, [tab, query, mode]);

			const fill = React.useCallback(
				(kind, payload, run) => {
					const actions = actionsRef.current;
					if (kind === "skill") {
						const skill = payload.skill || payload;
						const examples = skill.prompts && skill.prompts.length > 0 ? skill.prompts[0].prompt : "";
						const text = run ? "/" + skill.name + " " : (query || examples ? (query || examples) + "\n用 " + skill.name + " 技能处理。" : "/" + skill.name + " ");
						writeDraft(actions, text, false);
						recordUsage(skill.name, query || examples, run ? "run" : "fill");
					} else if (kind === "session") {
						writeDraft(actions, payload.prompt, false);
						if (payload.skill) recordUsage(payload.skill, payload.prompt, "session");
					} else if (kind === "prompt") {
						writeDraft(actions, payload.prompt.prompt, false);
						recordUsage(payload.skill.name, payload.prompt.prompt, "prompt");
					}
					setClosedFor(settled);
				},
				[query, settled]
			);

			const openDoc = React.useCallback(
				(name) => {
					const skill = BY_NAME[name];
					if (!skill) return;
					setDoc({ name, head: "加载中…", path: "", total: 0, loading: true });
					if (online === true) {
						fetchDoc(name, 60)
							.then((data) => setDoc(Object.assign({ name }, data, { loading: false })))
							.catch(() => {
								const fallback = "（本地接口不可用）\n\n" + skill.desc + "\n\n路径: 由 ohmyskills serve 提供完整正文";
								setDoc({ name, head: fallback, path: "", total: 0, loading: false });
							});
					} else {
						const fallback = skill.desc + "\n\n触发词: " + (skill.triggers || []).join(" / ") + "\n\n启动 `ohmyskills serve` 后可在此预览 SKILL.md 正文。";
						setDoc({ name, head: fallback, path: "", total: 0, loading: false });
					}
				},
				[online]
			);

			// Keyboard arbitration while any part of the panel is visible.
			// Both shapes own the same keys: the compact bar expands on ↓/↑ and
			// Enter fills the highlighted row, instead of the keystroke landing in
			// the composer and inserting a newline or submitting the draft.
			const panelOpen = !hidden;
			React.useEffect(() => {
				const onKeyDown = (event) => {
					if (event.isComposing || event.keyCode === 229) return;
					const wide = mode === "wide";
					const inComposer = event.target && event.target.closest && event.target.closest("[data-composer-card]");
					const meta = event.metaKey || event.ctrlKey;
					if (meta && !event.shiftKey && (event.key === "k" || event.key === "K")) {
						if (!inComposer || !slimQuery) return;
						event.preventDefault();
						event.stopPropagation();
						setMode(wide ? "idle" : "wide");
						return;
					}
					if (!panelOpen) return;
					if (event.key === "Escape") {
						event.preventDefault();
						event.stopPropagation();
						if (wide) {
							if (doc) {
								setDoc(null);
								return;
							}
							setMode("idle");
							return;
						}
						setClosedFor(settled);
						return;
					}
					if (!wide) {
						// Compact bar: expand into the wide panel, pick the skill that was
						// showing, and for ↓ move on to the next candidate. Only inside the
						// composer, so a page-level arrow key keeps its native behaviour.
						if (!inComposer || !top) return;
						if (event.key === "ArrowDown" || event.key === "ArrowUp" || (event.key === "Enter" && !event.shiftKey)) {
							event.preventDefault();
							event.stopPropagation();
							setMode("wide");
							setTab("suggest");
							setEngaged(true);
							setActive(event.key === "ArrowDown" && rows.length > 1 ? 1 : 0);
						}
						return;
					}
					if (event.key === "Tab") {
						event.preventDefault();
						event.stopPropagation();
						const order = ["suggest", "history", "prompt"];
						const index = order.indexOf(tab);
						setTab(order[(index + (event.shiftKey ? order.length - 1 : 1)) % order.length]);
						return;
					}
					if (event.key === "ArrowDown" || event.key === "ArrowUp") {
						if (rows.length === 0) return;
						event.preventDefault();
						event.stopPropagation();
						setEngaged(true);
						setActive((prev) => {
							const next = event.key === "ArrowDown" ? prev + 1 : prev - 1;
							return next < 0 ? rows.length - 1 : next % rows.length;
						});
						return;
					}
					if (event.key === "Enter" && !event.shiftKey) {
						const item = rows[active] || rows[0];
						if (!item) return;
						event.preventDefault();
						event.stopPropagation();
						if (tab === "suggest") fill("skill", item, meta);
						else if (tab === "history") fill("session", item, false);
						else fill("prompt", item, false);
					}
				};
				document.addEventListener("keydown", onKeyDown, true);
				return () => document.removeEventListener("keydown", onKeyDown, true);
			}, [panelOpen, mode, doc, rows, active, tab, slimQuery, settled, fill, top]);

			// Clicks inside the composer keep the pinned panel; elsewhere it collapses.
			React.useEffect(() => {
				if (mode !== "wide") return undefined;
				const onPointerDown = (event) => {
					const target = event.target;
					if (!(target instanceof Node)) return;
					const card = document.querySelector('[data-ohmyskills-peek="panel"]');
					if (card && card.contains(target)) return;
					if (target.closest && target.closest("[data-composer-card],[data-ohmyskills-peek]") !== null) return;
					setMode("idle");
				};
				document.addEventListener("pointerdown", onPointerDown, true);
				return () => document.removeEventListener("pointerdown", onPointerDown, true);
			}, [mode]);

			if (hidden) return null;

			const top = suggestions[0];
			if (renderMode === "compact" && !top) return null;
			const sourceLabel = online === true ? "本地接口" : online === false ? "内置快照" : "探测中";
			const snapshotAge = GENERATED_AT ? timeAgo(Number(/^\d+$/.test(GENERATED_AT) ? GENERATED_AT : Date.parse(GENERATED_AT) / 1000)) : "";
			const generatedTs = GENERATED_AT ? (Number.isFinite(Number(GENERATED_AT)) && /^\d+$/.test(GENERATED_AT) ? Number(GENERATED_AT) : Date.parse(GENERATED_AT) / 1000) : 0;
			const stale = generatedTs > 0 && Date.now() - generatedTs * 1000 > SNAPSHOT_STALE_MS;

			if (renderMode === "compact") {
				const alt = suggestions[1];
				const reason = String(top.reason || "")
					.replace(/^命中关键触发词:\s*/, "命中 ")
					.replace(/^命中触发词\s*/, "命中 ");
				return h(
					"div",
					{ className: "oms-root", "data-ohmyskills-peek": "bar" },
					h(
						"button",
						{
							type: "button",
							className: "oms-bar",
							title: "点击、按 ↓ 或 ⌘K 展开 OhMySkills 面板",
							onMouseDown: (event) => {
								event.preventDefault();
								event.stopPropagation();
								setMode("wide");
								setTab("suggest");
							}
						},
						h("span", { className: "oms-bar-mark" }, "技"),
						h(
							"span",
							{ className: "oms-bar-text" },
							h(
								"span",
								{ className: "oms-bar-row" },
								h("span", { className: "oms-bar-name oms-mono" }, top.skill.name),
								alt ? h("span", { className: "oms-bar-more" }, "+" + (suggestions.length - 1)) : null,
								h("span", { className: "oms-bar-tag" }, truncate(top.skill.domainName || top.skill.domain, 10)),
								h("span", { className: "oms-bar-score" }, top.score.toFixed(2)),
								h("span", { className: "oms-bar-tag" }, (sessions.length ? sessions.length + " 条历史 · " : "") + prompts.length + " 个场景")
							),
							reason ? h("span", { className: "oms-bar-why" }, truncate(reason, 46)) : null
						),
						h("span", { className: "oms-bar-hint" }, "⌘K")
					)
				);
			}

			const tabs = [
				{ id: "suggest", label: "建议", count: suggestions.length },
				{ id: "history", label: "历史会话", count: sessions.length },
				{ id: "prompt", label: "场景提示词", count: prompts.length }
			];

			const body = (() => {
				if (rows.length === 0) {
					return h(
						"div",
						{ className: "oms-empty" },
						tab === "history" ? "没有找到你以前问过类似的问题。" : tab === "prompt" ? "这个说法还没有对应的预置场景。" : "没有命中技能，试试换个说法。"
					);
				}
				return rows.map((row, index) => {
					const isActive = index === active;
					if (tab === "suggest") {
						const skill = row.skill;
						const example = skill.prompts && skill.prompts[0] ? skill.prompts[0].prompt : "";
						return h(
							"div",
							{
								key: "s" + skill.name,
								className: "oms-row",
								role: "button",
								tabIndex: -1,
								"data-active": String(isActive),
								onMouseDown: (event) => {
									event.preventDefault();
									setActive(index);
									setEngaged(true);
								},
								onMouseEnter: () => setActive(index),
								onClick: () => fill("skill", row, false)
							},
							h("span", { className: "oms-ico oms-mono" }, skill.name.slice(0, 2)),
							h(
								"span",
								{ className: "oms-main" },
								h(
									"span",
									{ className: "oms-line1" },
									h("span", { className: "oms-name oms-mono" }, skill.name),
									h("span", { className: "oms-tag" }, skill.domainName || skill.domain),
									h("span", { className: "oms-score" }, row.score.toFixed(2))
								),
								h("span", { className: "oms-line2" }, row.reason || ""),
								example ? h("span", { className: "oms-line3" }, "示例：" + truncate(example, 60)) : null,
								doc && doc.name === skill.name
									? h(
											"div",
											{ className: "oms-doc" },
											h(
												"div",
												{ className: "oms-doc-head" },
												h("span", null, doc.loading ? "加载中" : "SKILL.md 前 " + Math.min(60, (doc.head || "").split("\n").length) + " 行"),
												doc.path ? h("span", { className: "oms-path" }, doc.path) : null
											),
											h("pre", null, doc.head || "")
										)
									: null,
								h(
									"span",
									{ className: "oms-acts" },
									h(
										"button",
										{
											type: "button",
											className: "oms-act",
											"data-primary": "true",
											onMouseDown: (event) => event.preventDefault(),
											onClick: (event) => {
												event.stopPropagation();
												fill("skill", row, false);
											}
										},
										"填入"
									),
									h(
										"button",
										{
											type: "button",
											className: "oms-act",
											onMouseDown: (event) => event.preventDefault(),
											onClick: (event) => {
												event.stopPropagation();
												fill("skill", row, true);
											}
										},
										"填入并发起"
									),
									h(
										"button",
										{
											type: "button",
											className: "oms-act",
											onMouseDown: (event) => event.preventDefault(),
											onClick: (event) => {
												event.stopPropagation();
												if (doc && doc.name === skill.name) setDoc(null);
												else openDoc(skill.name);
											}
										},
										doc && doc.name === skill.name ? "收起说明" : "看说明"
									)
								)
							)
						);
					}
					if (tab === "history") {
						const linked = row.skill ? BY_NAME[row.skill] : null;
						return h(
							"div",
							{
								key: "h" + row.sessionId + index,
								className: "oms-row",
								role: "button",
								tabIndex: -1,
								"data-active": String(isActive),
								onMouseDown: (event) => {
									event.preventDefault();
									setActive(index);
									setEngaged(true);
								},
								onMouseEnter: () => setActive(index),
								onClick: () => fill("session", row, false)
							},
							h("span", { className: "oms-ico" }, (row.editor || "?").slice(0, 1).toUpperCase()),
							h(
								"span",
								{ className: "oms-main" },
								h(
									"span",
									{ className: "oms-line1" },
									h("span", { className: "oms-tag" }, row.editor || "未知端"),
									h("span", { className: "oms-line2" }, timeAgo(row.ts)),
									linked ? h("span", { className: "oms-name oms-mono", style: { marginLeft: "auto", fontWeight: 500 } }, linked.name) : null
								),
								h("span", { className: "oms-quote" }, truncate(row.prompt, 160))
							)
						);
					}
					const skill = row.skill;
					return h(
						"div",
						{
							key: "p" + skill.name + index,
							className: "oms-row",
							role: "button",
							tabIndex: -1,
							"data-active": String(isActive),
							onMouseDown: (event) => {
								event.preventDefault();
								setActive(index);
								setEngaged(true);
							},
							onMouseEnter: () => setActive(index),
							onClick: () => fill("prompt", row, false)
						},
						h("span", { className: "oms-ico" }, "✦"),
						h(
							"span",
							{ className: "oms-main" },
							h(
								"span",
								{ className: "oms-line1" },
								h("span", { className: "oms-name" }, row.prompt.title || truncate(row.prompt.prompt, 24)),
								h("span", { className: "oms-tag oms-mono" }, skill.name),
								row.prompt.scenario ? h("span", { className: "oms-tag" }, row.prompt.scenario) : null
							),
							h("span", { className: "oms-quote" }, truncate(row.prompt.prompt, 160))
						)
					);
				});
			})();

			return h(
				"div",
				{ className: "oms-root", "data-ohmyskills-peek": "panel" },
				h(
					"div",
					{ className: "oms-card", onMouseDown: (event) => event.preventDefault() },
					h(
						"div",
						{ className: "oms-head" },
						h(
							"span",
							{ className: "oms-head-grow" },
							tabs.map((entry) =>
								h(
									"button",
									{
										key: entry.id,
										type: "button",
										className: "oms-tab",
										"data-on": String(tab === entry.id),
										onClick: (event) => {
											event.preventDefault();
											setTab(entry.id);
										}
									},
									entry.label,
									h("span", { className: "oms-count" }, String(entry.count))
								)
							)
						),
						h(
							"button",
							{
								type: "button",
								className: "oms-close",
								title: "收起（Esc）",
								onClick: (event) => {
									event.preventDefault();
									setMode("idle");
								}
							},
							"×"
						)
					),
					h("div", { className: "oms-q" }, h("span", null, "当前草稿"), h("b", null, truncate(query, 60))),
					h("div", { className: "oms-body" }, body),
					h(
						"div",
						{ className: "oms-foot" },
						h("span", { className: "oms-key" }, "↑↓"),
						h("span", null, "选择"),
						h("span", { className: "oms-key" }, "⏎"),
						h("span", null, "填入"),
						h("span", { className: "oms-key" }, "⌘⏎"),
						h("span", null, "填入并提示发起"),
						h("span", { className: "oms-key" }, "Tab"),
						h("span", null, "切换"),
						h("span", { className: "oms-key" }, "Esc"),
						h("span", null, "收起"),
						h("span", { className: "oms-key" }, "⌘K"),
						h("span", null, "收起/展开"),
						h(
							"span",
							{ className: "oms-src" },
							h("span", { className: "oms-dot", "data-on": String(online === true) }),
							h("span", null, sourceLabel + (online === true ? "" : snapshotAge ? " · " + snapshotAge : "")),
							stale ? h("span", { title: "快照可能过期，运行 ohmyskills scan 刷新" }, " · 可能过期") : null
						)
					)
				)
			);
		}

		function apply(ctx) {
			// A missing or failing slots service must never take the whole plugin (and the
			// web boot) down: log it and stay inert.
			if (!ctx || typeof ctx.inject !== "function") {
				console.warn("[ohmyskills-peek] host context has no inject(); plugin stays inert");
				return;
			}
			try {
				ctx.inject(["slots"], (scope) => {
				// Every slot is mounted independently and failures are contained: one
				// unavailable slot must never abort the plugin (it took web boot down once).
				const mount = (slotName, id, order, component) => {
					try {
						scope.slots.inject(slotName, () => {
							try {
								return scope.slots.register({ name: slotName, id, order }, component);
							} catch (error) {
								console.warn("[ohmyskills-peek] slot registration failed:", slotName, error);
								return undefined;
							}
						});
					} catch (error) {
						console.warn("[ohmyskills-peek] slot unavailable:", slotName, error);
					}
				};
				mount("conversation.input.accessory", "ohmyskills-launcher", -10, OmsLauncher);
				mount("conversation.input.overlay", "ohmyskills-peek", 10, OmsPeek);
				});
			} catch (error) {
				console.warn("[ohmyskills-peek] failed to mount:", error);
			}
		}
		exports.apply = apply;
		exports.inject = ["slots"];
		return module.exports;
	}
});
