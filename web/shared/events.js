(function () {
  'use strict';

  const IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*$/;
  const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const NUMBER_RE = /^-?(?:\d+\.?\d*|\.\d+)$/;
  const GET_VAL_OPT_RE = /^document\.getElementById\(\s*(['"])([^'"]+)\1\s*\)\??\.value(?:\s*\|\|\s*(['"])([^'"]*)\3)?$/;

  function splitArgs(raw) {
    const args = [];
    let cur = '';
    let quote = null;
    let depth = 0;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (quote) {
        cur += ch;
        if (ch === '\\' && i + 1 < raw.length) {
          cur += raw[++i];
        } else if (ch === quote) {
          quote = null;
        }
        continue;
      }
      if (ch === "'" || ch === '"') {
        quote = ch;
        cur += ch;
      } else if (ch === '(') {
        depth++;
        cur += ch;
      } else if (ch === ')') {
        depth = Math.max(0, depth - 1);
        cur += ch;
      } else if (ch === ',' && depth === 0) {
        if (cur.trim()) args.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) args.push(cur.trim());
    return args;
  }

  function unquote(token) {
    const inner = token.slice(1, -1);
    return inner.replace(/\\(['"\\ntr])/g, (_, ch) => {
      if (ch === 'n') return '\n';
      if (ch === 't') return '\t';
      if (ch === 'r') return '\r';
      return ch;
    });
  }

  function evalArg(token, el) {
    const t = token.trim();
    if (!t) return undefined;
    if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
      return unquote(t);
    }
    if (t === 'true') return true;
    if (t === 'false') return false;
    if (t === 'null') return null;
    if (t === 'undefined') return undefined;
    if (NUMBER_RE.test(t)) return Number(t);
    if (t === 'this') return el;
    if (t === 'this.value') return el ? el.value : undefined;
    if (t === 'this.checked') return el ? Boolean(el.checked) : false;
    const gv = GET_VAL_OPT_RE.exec(t);
    if (gv) {
      const node = typeof document !== 'undefined' ? document.getElementById(gv[2]) : null;
      const fallback = gv[4] !== undefined ? gv[4] : '';
      if (!node || node.value === undefined || node.value === null || node.value === '') {
        return fallback;
      }
      return node.value;
    }
    throw new Error(`Unsupported event arg: ${t}`);
  }

  function parseCall(expr) {
    const s = String(expr || '').trim();
    const openIdx = s.indexOf('(');
    if (openIdx <= 0 || !s.endsWith(')')) return null;
    const fnPath = s.slice(0, openIdx).trim();
    if (!IDENT_RE.test(fnPath)) return null;
    const parts = fnPath.split('.');
    if (parts.some((p) => FORBIDDEN_KEYS.has(p))) return null;
    const argsRaw = s.slice(openIdx + 1, -1);
    const argTokens = argsRaw.trim() ? splitArgs(argsRaw) : [];
    return { fnPath, parts, argTokens };
  }

  function parseActionSpec(raw) {
    let s = String(raw || '').trim();
    if (!s) return null;
    if (s === 'oms-logo-fallback') {
      return { builtin: 'oms-logo-fallback' };
    }
    if (s === 'reset-scans-page') {
      return { builtin: 'reset-scans-page' };
    }

    let stopProp = false;
    let selfOnly = false;
    let enterOnly = false;
    let preventDefault = false;
    let optionalFn = false;

    if (s.startsWith('event.stopPropagation();')) {
      stopProp = true;
      s = s.slice('event.stopPropagation();'.length).trim();
    }

    const selfMatch = /^if\s*\(\s*event\.target\s*===\s*this(?:\s*&&\s*typeof\s+[A-Za-z_$][\w$.]*\s*===\s*'function')?\s*\)\s*([\s\S]+)$/.exec(s);
    if (selfMatch) {
      selfOnly = true;
      if (s.includes('typeof ')) optionalFn = true;
      s = selfMatch[1].trim();
    }

    const enterBlockMatch = /^if\s*\(\s*event\.key\s*===\s*'Enter'\s*\)\s*\{\s*event\.preventDefault\(\);\s*([\s\S]+?)\s*;?\s*\}$/.exec(s);
    if (enterBlockMatch) {
      enterOnly = true;
      preventDefault = true;
      s = enterBlockMatch[1].trim();
    } else {
      const enterMatch = /^if\s*\(\s*event\.key\s*===\s*'Enter'\s*\)\s*([\s\S]+)$/.exec(s);
      if (enterMatch) {
        enterOnly = true;
        s = enterMatch[1].trim();
      }
    }

    const typeofMatch = /^if\s*\(\s*typeof\s+[A-Za-z_$][\w$.]*\s*===\s*'function'\s*\)\s*([\s\S]+)$/.exec(s);
    if (typeofMatch) {
      optionalFn = true;
      s = typeofMatch[1].trim();
    }

    if (s.endsWith(';')) s = s.slice(0, -1).trim();
    const call = parseCall(s);
    if (!call) return null;
    return {
      builtin: null,
      stopProp,
      selfOnly,
      enterOnly,
      preventDefault,
      optionalFn,
      call
    };
  }

  function resolveFunction(parts, rootObj) {
    let owner = rootObj;
    for (let i = 0; i < parts.length - 1; i++) {
      const key = parts[i];
      if (FORBIDDEN_KEYS.has(key) || owner == null) return { owner: null, fn: null };
      owner = owner[key];
    }
    const name = parts[parts.length - 1];
    if (FORBIDDEN_KEYS.has(name) || owner == null) return { owner: null, fn: null };
    return { owner, fn: owner[name] };
  }

  function runAction(rawSpec, el, event, rootObj) {
    const spec = parseActionSpec(rawSpec);
    if (!spec) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[events] ignored unsupported action spec:', rawSpec);
      }
      return false;
    }
    if (spec.builtin === 'oms-logo-fallback') {
      if (el && el.tagName === 'IMG') {
        const src = el.getAttribute('src') || el.src || '';
        if (src.indexOf('assets/') !== -1 && !el.dataset.omsLogoRetried) {
          el.dataset.omsLogoRetried = '1';
          el.src = 'favicon.svg';
        } else {
          el.style.display = 'none';
          if (el.nextElementSibling) el.nextElementSibling.style.display = 'block';
        }
      }
      return true;
    }
    if (spec.builtin === 'reset-scans-page') {
      rootObj._scansPage = 1;
      if (typeof rootObj.renderScanHistoryView === 'function') {
        rootObj.renderScanHistoryView();
      }
      return true;
    }

    if (spec.selfOnly && event && event.target !== el) return false;
    if (spec.enterOnly && (!event || event.key !== 'Enter')) return false;
    if (spec.stopProp && event && typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
    if (spec.preventDefault && event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    const { owner, fn } = resolveFunction(spec.call.parts, rootObj);
    if (typeof fn !== 'function') {
      if (!spec.optionalFn && typeof console !== 'undefined' && console.warn) {
        console.warn('[events] handler not found:', spec.call.fnPath);
      }
      return false;
    }

    const args = spec.call.argTokens.map((tok) => evalArg(tok, el));
    fn.apply(owner, args);
    return spec.stopProp;
  }

  function bindDelegatedEvents() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    if (window.__omsDelegatedEventsBound) return;
    window.__omsDelegatedEventsBound = true;

    const eventTypes = [
      { type: 'click', attr: 'data-oms-on-click', capture: false },
      { type: 'change', attr: 'data-oms-on-change', capture: false },
      { type: 'input', attr: 'data-oms-on-input', capture: false },
      { type: 'keydown', attr: 'data-oms-on-keydown', capture: false },
      { type: 'mouseenter', attr: 'data-oms-on-mouseenter', capture: true },
      { type: 'error', attr: 'data-oms-on-error', capture: true }
    ];

    for (const cfg of eventTypes) {
      document.addEventListener(cfg.type, (event) => {
        const target = event.target;
        if (!target || typeof target.closest !== 'function') return;
        let el = target.closest(`[${cfg.attr}]`);
        while (el) {
          const rawSpec = el.getAttribute(cfg.attr);
          const stopped = runAction(rawSpec, el, event, window);
          if (stopped || cfg.capture || event.cancelBubble) break;
          const parent = el.parentElement;
          el = parent && typeof parent.closest === 'function' ? parent.closest(`[${cfg.attr}]`) : null;
        }
      }, cfg.capture);
    }
  }

  const api = { parseActionSpec, evalArg, runAction, bindDelegatedEvents };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.OmsEvents = api;
    bindDelegatedEvents();
  }
})();
