// CSP 加固与委托事件分发器 (web/shared/events.js) 单测
// 运行方式: node --test tests/web/csp-and-events.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const require = createRequire(import.meta.url);
const eventsMod = require(path.join(root, "web/shared/events.js"));

const targetFiles = [
  "web/app/app.html",
  "web/landing/index.html",
  "web/landing/changelog.html",
  "web/shared/audit.js",
  "web/shared/analytics.js",
  "web/shared/editors.js",
  "web/shared/views/updater.js",
  "web/shared/views/spotlight.js",
  "web/shared/views/guide.js",
  "web/shared/views/inspectors.js",
  "web/shared/views/scans.js",
  "web/shared/views/registry.js",
  "web/shared/views/navigation.js",
  "web/shared/views/analytics-dashboard.js",
  "web/shared/views/analytics-filters.js",
  "web/shared/views/analytics-jump.js",
  "web/shared/views/startup.js",
  "web/shared/views/shell.js"
];

const inlineAttrRe = /\bon(click|change|input|keydown|keyup|keypress|submit|focus|blur|mouseenter|mouseleave|mouseover|mouseout|error|load|dblclick|contextmenu|scroll)\s*=\s*["']/g;
const delegatedAttrRe = /\bdata-oms-on-(click|change|input|keydown|mouseenter|error)="([^"]*)"/g;

let totalSpecs = 0;
for (const rel of targetFiles) {
  const src = fs.readFileSync(path.join(root, rel), "utf8");
  const inlineMatches = src.match(inlineAttrRe) || [];
  assert.equal(inlineMatches.length, 0, `${rel} 不应再包含内联事件属性: ${inlineMatches.slice(0, 3).join(", ")}`);

  let m;
  while ((m = delegatedAttrRe.exec(src)) !== null) {
    totalSpecs++;
    const raw = m[2]
      .replace(/\$\{[^}]*\}/g, "0")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&");
    const spec = eventsMod.parseActionSpec(raw);
    assert.ok(spec, `${rel} 中的 data-oms-on-${m[1]} 无法解析: ${m[2]}`);
  }
}
assert.ok(totalSpecs >= 185, `预期至少校验 185 个委托事件声明，实际 ${totalSpecs}`);

// app.html 零内联 <script> 断言（为后续移除 CSP script-src 'unsafe-inline' 铺路）
const appHtmlSrc = fs.readFileSync(path.join(root, "web/app/app.html"), "utf8");
const inlineScriptTags = appHtmlSrc.match(/<script(?![^>]*\bsrc=)[^>]*>/gi) || [];
assert.equal(inlineScriptTags.length, 0, `web/app/app.html 不应包含内联 <script>: ${inlineScriptTags.join(", ")}`);
assert.ok(appHtmlSrc.includes('<script src="views/startup.js"></script>'), "app.html 应加载 views/startup.js");
assert.ok(appHtmlSrc.includes('<script src="views/shell.js"></script>'), "app.html 应加载 views/shell.js");

// CSP 收紧校验
const tauriConf = JSON.parse(fs.readFileSync(path.join(root, "src/desktop/tauri/tauri.conf.json"), "utf8"));
const csp = String(tauriConf.app?.security?.csp || "");
assert.ok(csp.includes("script-src-attr 'none'"), "CSP 应设置 script-src-attr 'none'");
assert.equal(csp.includes("script-src-attr 'unsafe-inline'"), false, "CSP 不应包含 script-src-attr 'unsafe-inline'");
const scriptSrcDirective = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src ")) || "";
assert.ok(scriptSrcDirective.length > 0, "CSP 应显式声明 script-src 指令");
assert.equal(scriptSrcDirective.includes("'unsafe-inline'"), false, "CSP script-src 不应包含 'unsafe-inline'");
assert.equal(scriptSrcDirective.includes("'unsafe-eval'"), false, "CSP script-src 不应包含 'unsafe-eval'");

const i18nSrc = fs.readFileSync(path.join(root, "web/shared/i18n.js"), "utf8");
assert.ok(i18nSrc.includes("window.I18n = I18n;"), "i18n.js 应显式挂载 window.I18n 供 audit.js / editors.js 使用");
const analyticsSrc = fs.readFileSync(path.join(root, "web/shared/analytics.js"), "utf8");
assert.ok(analyticsSrc.includes("window.AnalyticsEngine = AnalyticsEngine;"), "analytics.js 应显式挂载 window.AnalyticsEngine 供 events.js 委托事件解析");
const navSrc = fs.readFileSync(path.join(root, "web/shared/views/navigation.js"), "utf8");
assert.ok(navSrc.includes("window.AppNav = AppNav;"), "navigation.js 应显式挂载 window.AppNav 供 events.js 委托事件解析");

// 运行时派发与安全防护测试（零 eval / 禁止原型链访问）
const calls = [];
const mockWin = {
  _scansPage: 5,
  renderScanHistoryView() {
    calls.push(["renderScanHistoryView", mockWin._scansPage]);
  },
  openDemo(a, b, c) {
    calls.push(["openDemo", a, b, c]);
  },
  closeModal() {
    calls.push(["closeModal"]);
  },
  toggleFaq(btn) {
    calls.push(["toggleFaq", btn.tagName]);
  },
  I18n: {
    setLanguage(lang) {
      calls.push(["I18n.setLanguage", lang]);
    }
  },
  AnalyticsEngine: {
    closeSessionPage() {
      calls.push(["AnalyticsEngine.closeSessionPage"]);
    }
  }
};
const el = { value: "hello", checked: true, tagName: "INPUT" };
let stopped = false;
let prevented = false;
const ev = {
  target: el,
  key: "Enter",
  stopPropagation() { stopped = true; },
  preventDefault() { prevented = true; }
};

assert.equal(eventsMod.runAction("event.stopPropagation();openDemo('x', this.value, this.checked)", el, ev, mockWin), true);
assert.equal(stopped, true);
assert.deepEqual(calls.pop(), ["openDemo", "x", "hello", true]);

assert.equal(eventsMod.runAction("if (event.key === 'Enter') { event.preventDefault(); closeModal(); }", el, ev, mockWin), false);
assert.equal(prevented, true);
assert.deepEqual(calls.pop(), ["closeModal"]);

assert.equal(eventsMod.runAction("if (event.target === this) closeModal()", el, { target: {} }, mockWin), false);
assert.equal(calls.length, 0);

assert.equal(eventsMod.runAction("reset-scans-page", el, ev, mockWin), true);
assert.equal(mockWin._scansPage, 1);
assert.deepEqual(calls.pop(), ["renderScanHistoryView", 1]);

assert.equal(eventsMod.runAction("toggleFaq(this)", el, ev, mockWin), false);
assert.deepEqual(calls.pop(), ["toggleFaq", "INPUT"]);

assert.equal(eventsMod.runAction("I18n.setLanguage('en')", el, ev, mockWin), false);
assert.deepEqual(calls.pop(), ["I18n.setLanguage", "en"]);
assert.equal(eventsMod.runAction("AnalyticsEngine.closeSessionPage()", el, ev, mockWin), false);
assert.deepEqual(calls.pop(), ["AnalyticsEngine.closeSessionPage"]);

mockWin.registrySyncSource = (target, dryRun) => calls.push(["registrySyncSource", target.dataset.omsSourceName, dryRun]);
mockWin.registryRemoveSource = (target) => calls.push(["registryRemoveSource", target.dataset.omsSourceName]);
const regBtn = { dataset: { omsSourceName: "team-git" } };
assert.equal(eventsMod.runAction("registrySyncSource(this, true)", regBtn, ev, mockWin), false);
assert.deepEqual(calls.pop(), ["registrySyncSource", "team-git", true]);
assert.equal(eventsMod.runAction("registryRemoveSource(this)", regBtn, ev, mockWin), false);
assert.deepEqual(calls.pop(), ["registryRemoveSource", "team-git"]);

assert.equal(eventsMod.parseActionSpec("constructor.constructor('return 1')()"), null);
assert.equal(eventsMod.parseActionSpec("__proto__.pollute()"), null);

console.log(`web/csp-and-events: ${totalSpecs} delegated specs verified, CSP strict, runtime checks passed`);
