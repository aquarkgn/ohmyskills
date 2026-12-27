// Web UI 核心辅助函数与跨平台行为单测
// 运行方式: node tests/web/analytics-helpers.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const analyticsPath = path.resolve(here, "../../web/shared/analytics.js");
const markdownViewPath = path.resolve(here, "../../web/shared/views/markdown.js");
const analyticsViewRelPaths = [
  "../../web/shared/views/markdown.js",
  "../../web/shared/views/analytics-dashboard.js",
  "../../web/shared/views/analytics-filters.js",
  "../../web/shared/views/analytics-jump.js",
  "../../web/shared/views/guide.js",
  "../../web/shared/views/inspectors.js",
  "../../web/shared/views/updater.js",
  "../../web/shared/views/scans.js",
  "../../web/shared/views/spotlight.js"
];
const analyticsViewPaths = analyticsViewRelPaths.map((p) => path.resolve(here, p));
const readAnalyticsBundle = () =>
  [analyticsPath, ...analyticsViewPaths].map((p) => fs.readFileSync(p, "utf8")).join("\n");
const readTauriBundle = () => {
  const tauriSrcDir = path.resolve(here, "../../src/desktop/tauri/src");
  const cmdDir = path.join(tauriSrcDir, "commands");
  const collectRs = (dir) => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...collectRs(full));
      else if (ent.name.endsWith(".rs")) out.push(full);
    }
    return out;
  };
  const files = [
    path.join(tauriSrcDir, "lib.rs"),
    ...collectRs(cmdDir)
  ];
  return files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
};
const require = createRequire(import.meta.url);
const mod = require(analyticsPath);

// 1. escapeQuotes 对 Windows 反斜杠、单双引号与 HTML 元字符的转义安全性
{
  const raw = "C:\\Users\\Alice's\\dir\"x\"<script>&\r\n";
  const escaped = mod.escapeQuotes(raw);
  assert.equal(/[\\'"<>&\r\n]/.test(escaped.replace(/\\x[0-9a-f]{2}/g, "")), false);
  // 模拟嵌在 onclick="fn('<escaped>')" 后由 JS 引擎解析
  const evaluated = vm.runInNewContext(`'${escaped}'`);
  assert.equal(evaluated, "C:\\Users\\Alice's\\dir\"x\"<script>&  ");
}

// 2. pathBasename 兼容 Windows 反斜杠、POSIX 正斜杠与尾部斜杠
{
  assert.equal(mod.pathBasename("C:\\Users\\mac\\Pictures\\shot.png"), "shot.png");
  assert.equal(mod.pathBasename("C:\\Users\\mac\\my-skills\\"), "my-skills");
  assert.equal(mod.pathBasename("/Users/mac/.codex/skills/"), "skills");
  assert.equal(mod.pathBasename("", "fallback"), "fallback");
}

// 3. getCliUpgradeCommand 按操作系统切换 Windows PowerShell / Unix Shell 命令
{
  const winCmd = mod.getCliUpgradeCommand({ os: "windows" }, "aquarkgn/ohmyskills");
  assert.match(winCmd, /^irm https:\/\/raw\.githubusercontent\.com\/aquarkgn\/ohmyskills\/main\/install\.ps1 \| iex$/);

  const macCmd = mod.getCliUpgradeCommand({ os: "macos" }, "aquarkgn/ohmyskills");
  const linuxCmd = mod.getCliUpgradeCommand({ os: "linux" }, "aquarkgn/ohmyskills");
  assert.match(macCmd, /^curl -fsSL https:\/\/raw\.githubusercontent\.com\/aquarkgn\/ohmyskills\/main\/install\.sh \| bash$/);
  assert.equal(macCmd, linuxCmd);
}

// 4. 源码契约：Scan History 读取 matched_skills、Escape 弹窗 ID 与 app.html 一致、且无重复 Cmd/Ctrl+K 监听
{
  const src = readAnalyticsBundle();
  const appHtml = fs.readFileSync(path.resolve(here, "../../web/app/app.html"), "utf8");

  assert.ok(src.includes("d.matched_skills !== undefined ? d.matched_skills : d.skills_found"), "应优先读取 Rust CustomDirScanDetail.matched_skills 字段");
  assert.ok(src.includes('"scanRuleAddDirModal"'), "ESC 处理器应使用真实的模态框 ID scanRuleAddDirModal");
  assert.ok(appHtml.includes('id="scanRuleAddDirModal"'), "app.html 应包含 scanRuleAddDirModal");
  assert.equal(src.includes('["scanRuleAddModal"'), false, "不应保留失效的 scanRuleAddModal 拼写错误");

  const keydownListeners = src.match(/window\.addEventListener\(\s*["']keydown["']/g) || [];
  assert.equal(keydownListeners.length, 1, "全局 window keydown 快捷键监听器应只注册一处，避免冲突");
}

// 5. 源码契约：Tailwind 产物覆盖所有 z-[*] 与 Spotlight/高亮关键类、无非法 v3 类、且无页内搜索框点击劫持
{
  const src = readAnalyticsBundle();
  const appHtml = fs.readFileSync(path.resolve(here, "../../web/app/app.html"), "utf8");
  const tailwindCssPath = path.resolve(here, "../../web/assets/app.tailwind.css");
  const distTailwindCssPath = path.resolve(here, "../../dist-app/assets/app.tailwind.css");
  const tailwindCss = fs.readFileSync(tailwindCssPath, "utf8");

  const escapeTailwindSelector = (cls) => "." + cls.replace(/([:\[\]\/\.%\(\)#!])/g, "\\$1");

  const zClasses = new Set(appHtml.match(/\bz-\[\d+\]/g) || []);
  const requiredClasses = [
    ...zClasses,
    "z-[140]",
    "pt-[10vh]",
    "bg-slate-950/65",
    "max-h-[78dvh]",
    "focus:ring-emerald-500/50",
    "border-emerald-500/60",
    "border-emerald-500/70",
    "bg-amber-400/45",
    "text-amber-950",
    "dark:text-amber-100",
    "pr-24",
    "py-10",
    "hover:bg-emerald-500/15"
  ];
  for (const cls of new Set(requiredClasses)) {
    assert.ok(tailwindCss.includes(escapeTailwindSelector(cls)), `app.tailwind.css 应包含类: ${cls}`);
  }

  const invalidClassRe = /\b(?:py-0\.2|w-4\.5|h-4\.5|p-4\.5)\b|\bbg-(?:amber|emerald|indigo|rose|sky|purple)-500\/12\b/;
  assert.equal(invalidClassRe.test(appHtml), false, "app.html 不应包含非法 Tailwind v3 类");
  assert.equal(invalidClassRe.test(src), false, "analytics.js 不应包含非法 Tailwind v3 类");

  assert.equal(
    /skillInp\.addEventListener\(\s*['"]click['"]/.test(src),
    false,
    "不应劫持 skillSearchInput 的 click 事件打开 Spotlight"
  );
  assert.equal(
    /sessInp\.addEventListener\(\s*['"]click['"]/.test(src),
    false,
    "不应劫持 sessionPromptSearchInput 的 click 事件打开 Spotlight"
  );

  if (fs.existsSync(distTailwindCssPath)) {
    const distTailwindCss = fs.readFileSync(distTailwindCssPath, "utf8");
    assert.equal(distTailwindCss, tailwindCss, "dist-app/assets/app.tailwind.css 应与 web/assets/app.tailwind.css 保持一致");
  }
}

// 6. 自动更新检测与强制弹窗决策单测及源码契约
{
  const compareSemver = (a, b) => {
    const pa = String(a || "").replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "").replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) > (pb[i] || 0)) return 1;
      if ((pa[i] || 0) < (pb[i] || 0)) return -1;
    }
    return 0;
  };

  assert.equal(
    mod.shouldAutoPromptUpdate({ releaseVersion: "0.4.4", currentVersion: "0.4.3", compareSemver }),
    true,
    "远端版本高于本地时应自动弹窗"
  );
  assert.equal(
    mod.shouldAutoPromptUpdate({ releaseVersion: "0.4.3", currentVersion: "0.4.3", compareSemver }),
    false,
    "同版本不应弹窗"
  );
  assert.equal(
    mod.shouldAutoPromptUpdate({ releaseVersion: "0.4.2", currentVersion: "0.4.3", compareSemver }),
    false,
    "低于本地版本不应弹窗"
  );
  assert.equal(
    mod.shouldAutoPromptUpdate({ releaseVersion: "0.4.4", currentVersion: "0.4.3", promptedVersion: "0.4.4", compareSemver }),
    false,
    "当前会话已对同一版本弹窗后不应重复打断"
  );
  assert.equal(
    mod.shouldAutoPromptUpdate({ releaseVersion: "0.4.5", currentVersion: "0.4.3", promptedVersion: "0.4.4", compareSemver }),
    true,
    "远端继续发布更高版本时应再次强制弹窗"
  );
  assert.equal(
    mod.shouldAutoPromptUpdate({ releaseVersion: "0.4.5", currentVersion: "0.4.3", skippedVersion: "0.4.4", compareSemver }),
    true,
    "跳过旧版本后远端发布更高版本时应再次强制弹窗"
  );
  assert.equal(
    mod.shouldAutoPromptUpdate({ releaseVersion: "0.4.4", currentVersion: "0.4.3", skippedVersion: "0.4.4", compareSemver }),
    false,
    "跳过当前远端版本后不应再次自动弹窗"
  );

  const src = readAnalyticsBundle();
  const bridgeSrc = fs.readFileSync(path.resolve(here, "../../web/shared/bridge.js"), "utf8");
  assert.ok(src.includes("triggerAutoUpdatePrompt(release)"), "analytics.js 应调用 triggerAutoUpdatePrompt(release)");
  assert.ok(src.includes("UPDATE_INTERACTION_COOLDOWN_SEC"), "analytics.js 应定义交互节流冷却常量");
  assert.ok(src.includes("triggerInteractionUpdateCheck"), "analytics.js 应定义交互触发检测函数");
  assert.ok(src.includes("'mouseenter'"), "analytics.js 应监听 mouseenter 自动复检");
  assert.ok(src.includes("'pointerdown'"), "analytics.js 应监听 pointerdown 自动复检");
  assert.ok(src.includes("'keydown'"), "analytics.js 应监听 keydown 自动复检");
  assert.ok(src.includes("'visibilitychange'"), "analytics.js 应监听 visibilitychange 自动复检");
  assert.ok(src.includes("window.addEventListener('focus'"), "analytics.js 应监听 focus 自动复检");
  assert.equal(src.includes("UPDATE_POLL_INTERVAL_MS"), false, "不应保留后台轮询间隔常量");
  assert.equal(src.includes("startUpdatePolling"), false, "不应保留后台定时轮询函数");
  assert.equal(src.includes("_updatePollTimer"), false, "不应保留后台轮询定时器");
  assert.equal(src.includes("4 * 60 * 60"), false, "不应保留 4 小时启动冷却常量");
  assert.equal(src.includes("setTimeout(() => {\n        if (typeof window.initUpdateChecker === 'function')"), false, "不应延迟 1500ms 才启动版本检测");
  assert.ok(src.includes("if (updateModal && !updateModal.classList.contains(\"hidden\"))"), "Escape 处理器应在更新弹窗显示时拦截按键而不是关闭弹窗");
  assert.equal(src.includes('["updatePromptModal", "closeUpdatePromptModal"]'), false, "不应通过 Escape 自动关闭更新弹窗");
  const appHtml = fs.readFileSync(path.resolve(here, "../../web/app/app.html"), "utf8");
  assert.ok(appHtml.includes("#updatePromptModal {\n      z-index: 160;\n    }"), "updatePromptModal 应置于 spotlight/lightbox 之上 (z-index: 160)");
  assert.equal(
    appHtml.includes('id="updatePromptModal" class="fixed inset-0 z-[125] hidden items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md" data-oms-on-click='),
    false,
    "updatePromptModal 不应通过点击遮罩层关闭"
  );
  assert.ok(bridgeSrc.includes("cache: 'no-store'"), "bridge.js 请求远端版本时应禁用缓存");
  assert.ok(bridgeSrc.includes("focusUpdateWindow("), "bridge.js 应提供 focusUpdateWindow 原生置前调用");
}

// 7. 真实运行态 DOM 交互事件链路仿真（无轮询、自动弹窗、节流、排队冲刷与失败退避）
{
  const makeClassList = (initial = []) => {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach((c) => set.add(c)),
      remove: (...cls) => cls.forEach((c) => set.delete(c)),
      contains: (c) => set.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (set.has(c)) { set.delete(c); return false; }
          set.add(c); return true;
        }
        if (force) set.add(c); else set.delete(c);
        return !!force;
      }
    };
  };

  const makeEl = (id, classes = []) => ({
    id,
    textContent: "",
    innerHTML: "",
    href: "",
    checked: false,
    disabled: false,
    style: {},
    dataset: {},
    classList: makeClassList(classes),
    listeners: new Map(),
    addEventListener(type, fn) {
      const list = this.listeners.get(type) || [];
      list.push(fn);
      this.listeners.set(type, list);
    },
    dispatch(type) {
      for (const fn of this.listeners.get(type) || []) fn({ type, target: this });
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    setAttribute() {},
    getAttribute: () => null
  });

  const els = new Map([
    ["updatePromptModal", makeEl("updatePromptModal", ["hidden"])],
    ["updatePromptTargetVer", makeEl("updatePromptTargetVer")],
    ["updatePromptCurrentVer", makeEl("updatePromptCurrentVer")],
    ["updatePromptDate", makeEl("updatePromptDate")],
    ["updatePromptNotes", makeEl("updatePromptNotes")],
    ["updatePromptManualLink", makeEl("updatePromptManualLink")],
    ["updatePromptArchBadge", makeEl("updatePromptArchBadge")],
    ["updatePromptProgressBox", makeEl("updatePromptProgressBox", ["hidden"])],
    ["updatePromptDownloadBtn", makeEl("updatePromptDownloadBtn")],
    ["updatePromptDownloadBtnText", makeEl("updatePromptDownloadBtnText")],
    ["updatePromptSkipBtn", makeEl("updatePromptSkipBtn")],
    ["updatePromptCancelBtn", makeEl("updatePromptCancelBtn")],
    ["spotlightSearchModal", makeEl("spotlightSearchModal", ["hidden"])],
    ["imageLightboxModal", makeEl("imageLightboxModal", ["hidden"])],
    ["sidebarUpdateBadge", makeEl("sidebarUpdateBadge", ["hidden"])],
    ["sidebarUpdateBadgeText", makeEl("sidebarUpdateBadgeText")],
    ["aboutAutoCheckToggle", makeEl("aboutAutoCheckToggle")]
  ]);

  let fakeNowMs = 1797750000000;
  let intervalCalls = 0;
  let fetchCalls = 0;
  let nextRelease = {
    version: "0.4.4",
    tag_name: "v0.4.4",
    body: "- test note",
    published_at: "2026-12-20T12:00:00Z",
    html_url: "https://github.com/aquarkgn/ohmyskills/releases/tag/v0.4.4",
    assets: []
  };
  let shouldFailFetch = false;
  let savedLastCheckedAt = null;
  let autoCheckEnabled = true;
  let skippedVersion = null;
  let focusWindowCalls = 0;

  const docEl = makeEl("html");
  const documentMock = {
    documentElement: docEl,
    visibilityState: "visible",
    listeners: new Map(),
    getElementById: (id) => els.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(type, fn) {
      const list = this.listeners.get(type) || [];
      list.push(fn);
      this.listeners.set(type, list);
    },
    dispatch(type) {
      for (const fn of this.listeners.get(type) || []) fn({ type, target: this });
    }
  };

  const windowMock = {
    listeners: new Map(),
    OMS_RELEASE_FALLBACK: { version: "0.4.3", releases: [] },
    addEventListener(type, fn) {
      const list = this.listeners.get(type) || [];
      list.push(fn);
      this.listeners.set(type, list);
    },
    dispatch(type) {
      for (const fn of this.listeners.get(type) || []) fn({ type, target: this });
    }
  };
  windowMock.window = windowMock;

  const compareSemver = (a, b) => {
    const pa = String(a || "").replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "").replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) > (pb[i] || 0)) return 1;
      if ((pa[i] || 0) < (pb[i] || 0)) return -1;
    }
    return 0;
  };

  const bridgeMock = {
    normalizeVersion: (v) => String(v || "").trim().replace(/^v/, ""),
    compareSemver,
    isNative: () => false,
    getUpdateState: async () => ({
      current_version: "0.4.3",
      repo: "aquarkgn/ohmyskills",
      skipped_version: skippedVersion,
      last_checked_at: savedLastCheckedAt,
      auto_check_enabled: autoCheckEnabled
    }),
    setSkippedVersion: async (ver) => {
      skippedVersion = ver || null;
      return {
        current_version: "0.4.3",
        repo: "aquarkgn/ohmyskills",
        skipped_version: skippedVersion,
        last_checked_at: savedLastCheckedAt,
        auto_check_enabled: autoCheckEnabled
      };
    },
    saveUpdateCheckState: async (ts, enabled) => {
      if (typeof ts === "number") savedLastCheckedAt = ts;
      if (typeof enabled === "boolean") autoCheckEnabled = enabled;
      return {
        current_version: "0.4.3",
        repo: "aquarkgn/ohmyskills",
        skipped_version: skippedVersion,
        last_checked_at: savedLastCheckedAt,
        auto_check_enabled: autoCheckEnabled
      };
    },
    focusUpdateWindow: async () => {
      focusWindowCalls++;
      return true;
    },
    fetchLatestRelease: async () => {
      fetchCalls++;
      if (shouldFailFetch) throw new Error("network down");
      return { ...nextRelease };
    },
    getPlatformInfo: async () => ({ os: "macos", arch: "aarch64" })
  };

  const sandbox = {
    window: windowMock,
    document: documentMock,
    navigator: { userAgent: "Mozilla/5.0 Macintosh arm64" },
    EngineBridge: bridgeMock,
    Date: Object.assign(function (...args) { return new Date(...args); }, Date, { now: () => fakeNowMs }),
    setTimeout: (fn) => { return 0; },
    clearTimeout: () => {},
    setInterval: () => { intervalCalls++; return 1; },
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    console: { log() {}, warn() {}, error() {} }
  };
  sandbox.globalThis = sandbox;

  const flushPromises = () => new Promise((resolve) => setImmediate(resolve));
  const preAnalytics = (p) => p === markdownViewPath || path.basename(p).startsWith("analytics-");
  const orderedPaths = [...analyticsViewPaths.filter(preAnalytics), analyticsPath, ...analyticsViewPaths.filter((p) => !preAnalytics(p))];
  for (const fp of orderedPaths) {
    vm.runInNewContext(fs.readFileSync(fp, "utf8"), sandbox, { filename: path.basename(fp) });
  }

  // 7.1 启动即检测并强制弹出，且零 setInterval
  await windowMock.initUpdateChecker();
  await flushPromises();
  const modal = els.get("updatePromptModal");
  const targetVer = els.get("updatePromptTargetVer");
  assert.equal(intervalCalls, 0, "启动后不应注册任何 setInterval 后台轮询");
  assert.equal(fetchCalls, 1, "启动时应立即发起 1 次远端检测");
  assert.equal(modal.classList.contains("hidden"), false, "检测到新版后应自动移除 hidden");
  assert.equal(modal.classList.contains("flex"), true, "检测到新版后应添加 flex 显示弹窗");
  assert.equal(targetVer.textContent, "v0.4.4", "弹窗应显示远端目标版本 v0.4.4");
  assert.equal(focusWindowCalls, 1, "启动检测到新版本后应触发原生窗口置前");

  // 7.2 60 秒内连续触发 mouseenter / pointerdown / keydown 均被节流拦截
  windowMock.closeUpdatePromptModal();
  assert.equal(modal.classList.contains("hidden"), true);
  docEl.dispatch("mouseenter");
  documentMock.dispatch("pointerdown");
  documentMock.dispatch("keydown");
  await flushPromises();
  assert.equal(fetchCalls, 1, "60 秒节流窗口内交互不应发出冗余请求");

  // 7.3 推进 61 秒后远端发新版 v0.4.5，且 Spotlight 打开 -> 先排队暂缓弹出
  fakeNowMs += 61 * 1000;
  nextRelease = { ...nextRelease, version: "0.4.5", tag_name: "v0.4.5" };
  const spotlight = els.get("spotlightSearchModal");
  spotlight.classList.remove("hidden");
  spotlight.classList.add("flex");
  documentMock.dispatch("pointerdown");
  await flushPromises();
  assert.equal(fetchCalls, 2, "超过 60 秒后操作页面应立即发起检测");
  assert.equal(modal.classList.contains("hidden"), true, "Spotlight 打开时应暂缓弹出避免遮挡");

  // 7.4 关闭 Spotlight 后应立即冲刷队列弹出 v0.4.5
  windowMock.closeSpotlightSearch();
  await flushPromises();
  assert.equal(modal.classList.contains("hidden"), false, "关闭 Spotlight 后应立即弹出待展示的升级弹窗");
  assert.equal(targetVer.textContent, "v0.4.5", "待展示队列应弹出最新检测到的 v0.4.5");

  // 7.5 离线/网络失败同样受 60 秒节流保护，不形成请求风暴
  windowMock.closeUpdatePromptModal();
  fakeNowMs += 61 * 1000;
  shouldFailFetch = true;
  docEl.dispatch("mouseenter");
  await flushPromises();
  documentMock.dispatch("pointerdown");
  documentMock.dispatch("pointerdown");
  documentMock.dispatch("keydown");
  await flushPromises();
  assert.equal(fetchCalls, 3, "网络失败后 60 秒内重复交互只应发起 1 次请求而非请求风暴");

  // 7.6 关闭 autoCheckEnabled 后，再次启动检测应直接跳过（不绕过开关）
  shouldFailFetch = false;
  autoCheckEnabled = false;
  fakeNowMs += 61 * 1000;
  await windowMock.initUpdateChecker();
  await flushPromises();
  assert.equal(fetchCalls, 3, "关闭自动检测开关后启动首检不应发起网络请求");

  // 7.7 聚焦桌面版必须立即重新弹出已检测到的未跳过新版（不等待 60s 或网络请求），且可压过 Spotlight
  autoCheckEnabled = true;
  await windowMock.toggleAutoUpdateCheck(true);
  await flushPromises();
  windowMock.closeUpdatePromptModal();
  assert.equal(modal.classList.contains("hidden"), true);
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  spotlight.classList.remove("hidden");
  spotlight.classList.add("flex");
  const beforeRefocusFetches = fetchCalls;
  const beforeFocusWindowCalls = focusWindowCalls;
  windowMock.dispatch("blur");
  windowMock.dispatch("focus");
  await flushPromises();
  assert.equal(modal.classList.contains("hidden"), false, "失焦后重新聚焦桌面版必须立即弹出未跳过新版本");
  assert.equal(targetVer.textContent, "v0.4.5", "重新聚焦应立即展示已缓存的最新版本 v0.4.5");
  assert.equal(fetchCalls, beforeRefocusFetches, "60s 内重新聚焦应零延迟直接弹窗而不必等待网络");
  assert.equal(focusWindowCalls, beforeFocusWindowCalls + 1, "重新聚焦弹窗应调用窗口置前逻辑");

  // 7.8 跳过此版本后，再次失焦并聚焦不再重复弹出该版本
  await windowMock.skipDetectedVersion();
  assert.equal(modal.classList.contains("hidden"), true);
  documentMock.visibilityState = "hidden";
  documentMock.dispatch("visibilitychange");
  documentMock.visibilityState = "visible";
  documentMock.dispatch("visibilitychange");
  await flushPromises();
  assert.equal(modal.classList.contains("hidden"), true, "已跳过的版本在重新聚焦时不应再次自动弹出");
}

// 8. 浏览器全局 <script> 模式 DOMContentLoaded 全链路回归（防 window.getCliUpgradeCommand 同名自递归阻塞 init）
{
  const appHtml = fs.readFileSync(path.resolve(here, "../../web/app/app.html"), "utf8");
  const ids = new Set([...appHtml.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...cls) => cls.forEach((c) => set.add(c)),
      remove: (...cls) => cls.forEach((c) => set.delete(c)),
      contains: (c) => set.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (set.has(c)) { set.delete(c); return false; }
          set.add(c); return true;
        }
        if (force) set.add(c); else set.delete(c);
        return !!force;
      }
    };
  };
  const makeEl = (id) => ({
    id,
    textContent: "",
    innerHTML: "",
    value: "",
    href: "",
    checked: false,
    disabled: false,
    style: {},
    dataset: {},
    children: [],
    classList: makeClassList(),
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    setAttribute() {},
    getAttribute: () => null
  });
  const elMap = new Map([...ids].map((id) => [id, makeEl(id)]));
  const dclHandlers = [];
  const ctx = {
    console,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    localStorage: { getItem: () => null, setItem: () => {} },
    navigator: { language: "zh-CN", userAgent: "Macintosh arm64" },
    location: { hash: "" },
    history: { replaceState: () => {} },
    document: {
      documentElement: makeEl("html"),
      title: "",
      visibilityState: "visible",
      getElementById: (id) => elMap.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: (tag) => makeEl(tag),
      addEventListener(ev, fn) {
        if (ev === "DOMContentLoaded") dclHandlers.push(fn);
      }
    },
    window: null,
    fetch: async () => ({ ok: false, status: 404 })
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.window.addEventListener = () => {};

  const scripts = [
    "../../web/shared/i18n/en.js",
    "../../web/shared/i18n/zh.js",
    "../../web/shared/i18n/skills.js",
    "../../web/shared/i18n.js",
    "../../web/shared/editors.js",
    "../../web/shared/bridge.js",
    "../../web/shared/release-fallback.js",
    "../../web/shared/views/markdown.js",
    "../../web/shared/views/analytics-dashboard.js",
    "../../web/shared/views/analytics-filters.js",
    "../../web/shared/views/analytics-jump.js",
    "../../web/shared/analytics.js",
    ...analyticsViewRelPaths.filter((p) => !p.endsWith("/markdown.js") && !p.includes("/analytics-"))
  ];
  for (const rel of scripts) {
    vm.runInNewContext(fs.readFileSync(path.resolve(here, rel), "utf8"), ctx, { filename: rel });
  }

  // 验证 window.getCliUpgradeCommand 不发生同名自递归栈溢出
  assert.match(ctx.window.getCliUpgradeCommand(), /^curl -fsSL https:\/\/raw\.githubusercontent\.com\/aquarkgn\/ohmyskills\/main\/install\.sh \| bash$/);
  assert.match(ctx.window.getCliUpgradeCommand({ os: "windows" }, "aquarkgn/ohmyskills"), /^irm /);

  let workbenchCalled = 0;
  // 注入模拟工作台数据（含已安装助手与技能），触发全部 DOMContentLoaded
  ctx.EngineBridge.getWorkbenchData = async () => {
    workbenchCalled++;
    return {
      detected_editors: [
        { id: "claude", name: "Claude", installed: true, default_enabled: true },
        { id: "antigravity", name: "Antigravity", installed: true, default_enabled: true },
        { id: "workbuddy", name: "WorkBuddy", installed: true, default_enabled: false },
        { id: "doubao", name: "Doubao", installed: true, default_enabled: false }
      ],
      registry: {
        total: 1,
        skills: {
          ohmyskills: {
            name: "ohmyskills",
            domain: "governance",
            domain_name: "治理与开发底座",
            description: "Global skill router",
            triggers: ["ohmyskills"],
            prompts: [],
            installed_editors: ["claude", "antigravity", "workbuddy", "doubao"]
          }
        }
      },
      analytics: {
        updated_at: "2026-12-20 21:20:00",
        total_invocations: 12,
        skills_summary: {},
        editor_stats: { claude: { total_calls: 12, sessions_count: 2 } },
        sessions_tree: []
      },
      history: { records: [] },
      scan_history: [],
      auto_scan_config: { enabled: false, scan_on_startup: false, interval_minutes: 0 },
      scan_rules_config: { directories: [] }
    };
  };

  const flush = () => new Promise((resolve) => setImmediate(resolve));
  for (const fn of dclHandlers) {
    await fn();
  }
  await flush();
  await flush();

  assert.equal(workbenchCalled, 1, "DOMContentLoaded 应成功执行 AnalyticsEngine.init() 并拉取工作台数据");
  assert.equal(elMap.get("stat-analytics-total").textContent, "12", "全局总调用数应正常更新");

  // 切换到技能库 Tab 并验证渲染
  elMap.set("aiAssistantDropdownTabs", makeEl("aiAssistantDropdownTabs"));
  elMap.set("aiAssistantDropdownList", makeEl("aiAssistantDropdownList"));
  ctx.switchMainTab("skills");
  const skillsCountText = elMap.get("filtered-skills-count").textContent;
  assert.match(skillsCountText, /(?:共 [1-9]\d* 项|[1-9]\d* items)/, `技能库应正常渲染技能数，实际: ${skillsCountText}`);
  const gridEl = elMap.get("skillsCatalogGrid");
  assert.equal(gridEl.innerHTML.includes("未找到匹配的技能"), false, "技能库不应处于未找到匹配的技能空态");
  assert.equal(gridEl.innerHTML.includes("No matching skills found"), false, "技能库不应处于 No matching skills found 空态");
  assert.ok(gridEl.children.length > 0, `技能库应渲染至少 1 张技能卡片，实际: ${gridEl.children.length}`);
  assert.match(elMap.get("skillEditorFilterBar").innerHTML, /(?:全部 AI 助手|All Assistants)/, "AI 助手筛选栏应正常渲染");
  assert.equal(elMap.get("cold-start-editors-list").innerHTML.includes("WorkBuddy"), false, "hasData 为真时冷启动列表不应渲染");
}

// 9. AI 助手频次与主推融合排序 + 对话历史 2 层卡片顶部合并行源码契约
{
  const cmp = mod.compareAssistantsByUsageAndPriority;
  assert.equal(typeof cmp, "function", "应导出 compareAssistantsByUsageAndPriority");

  // 9a. 真实频次场景：高频非主推助手排在低频/零使用主推助手前面
  const realLike = [
    { id: "workbuddy", calls: 0, sessions: 0, detected: false, langPriority: 1000, en: "WorkBuddy" },
    { id: "qoder", calls: 2, sessions: 2, detected: true, langPriority: 700, en: "Qoder" },
    { id: "codex", calls: 3, sessions: 2, detected: true, langPriority: 0, en: "Codex" },
    { id: "claude", calls: 1125, sessions: 220, detected: true, langPriority: 0, en: "Claude" },
    { id: "antigravity", calls: 1164, sessions: 245, detected: true, langPriority: 0, en: "Antigravity" }
  ];
  realLike.sort((a, b) => cmp(a, b, "calls", "sessions"));
  assert.deepEqual(
    realLike.map(i => i.id),
    ["antigravity", "claude", "codex", "qoder", "workbuddy"],
    "有实际使用记录的助手应按频次降序排在零使用主推助手之前"
  );

  // 9b. 同频平局：calls/sessions 相同时，按 langPriority 默认主推顺序排序
  const tied = [
    { id: "alpha", calls: 5, sessions: 2, detected: true, langPriority: 0, en: "Alpha" },
    { id: "qoder", calls: 5, sessions: 2, detected: true, langPriority: 700, en: "Qoder" }
  ];
  tied.sort((a, b) => cmp(a, b, "calls", "sessions"));
  assert.deepEqual(tied.map(i => i.id), ["qoder", "alpha"], "同频时主推助手应优先");

  // 9c. 冷启动场景：全 0 使用记录时，按已安装 -> 主推默认顺序 -> 英文名排序
  const cold = [
    { id: "zed", calls: 0, sessions: 0, detected: false, langPriority: 0, en: "Zed" },
    { id: "workbuddy", calls: 0, sessions: 0, detected: false, langPriority: 1000, en: "WorkBuddy" },
    { id: "doubao", calls: 0, sessions: 0, detected: false, langPriority: 900, en: "Doubao" },
    { id: "cursor", calls: 0, sessions: 0, detected: true, langPriority: 0, en: "Cursor" }
  ];
  cold.sort((a, b) => cmp(a, b, "calls", "sessions"));
  assert.deepEqual(
    cold.map(i => i.id),
    ["cursor", "workbuddy", "doubao", "zed"],
    "冷启动全 0 时应回退为已安装优先 + 语言主推默认顺序"
  );

  // 9d. 双维度切换：对话历史下拉传入 sessions 主指标时优先按会话数排序
  const bySessions = [
    { id: "high-calls-low-sess", calls: 500, sessions: 2, detected: true, langPriority: 0, en: "A" },
    { id: "low-calls-high-sess", calls: 20, sessions: 30, detected: true, langPriority: 0, en: "B" }
  ];
  bySessions.sort((a, b) => cmp(a, b, "sessions", "calls"));
  assert.deepEqual(
    bySessions.map(i => i.id),
    ["low-calls-high-sess", "high-calls-low-sess"],
    "主指标为 sessions 时应优先按会话数降序"
  );

  // 9e. 源码契约：renderSessionsTree 采用无裁切 2 层结构（Row 1: 徽章+标题|时间+轮次+操作；Row 2: 摘要+技能）
  const src = readAnalyticsBundle();
  const treeStart = src.indexOf("function renderSessionsTree(");
  const treeEnd = src.indexOf("function initSessionSkillOptions(");
  assert.ok(treeStart > 0 && treeEnd > treeStart, "应能定位 renderSessionsTree 函数范围");
  const treeFn = src.slice(treeStart, treeEnd);

  const row1Marker = treeFn.indexOf("<!-- Row 1: Assistant Badge + Title");
  const row2Marker = treeFn.indexOf("<!-- Row 2: First Prompt Preview + Skills Badges");
  assert.ok(row1Marker > 0 && row2Marker > row1Marker, "renderSessionsTree 应显式包含无裁切 Row 1 与 Row 2");
  const row1Block = treeFn.slice(row1Marker, row2Marker);
  for (const token of ["editorLabel", "sessionTitle", "fullTime", "compactTime", "message_count", "copyIdAct"]) {
    assert.ok(row1Block.includes(token), `第 1 行应包含 ${token}`);
  }
  assert.equal(row1Block.includes("skillsBadges"), false, "技能胶囊应移至第 2 行防止窄视口下被挤成单字符");
  const row2Block = treeFn.slice(row2Marker);
  assert.ok(row2Block.includes("firstPromptPreview") && row2Block.includes("skillsBadges"), "第 2 行应包含摘要与技能胶囊");
  assert.equal(treeFn.includes("hidden xl:inline max-w-[120px] truncate"), false, "不应再常驻渲染独立长 session_id 文本挤占第 1 行宽度");
  assert.ok(src.includes("sm:w-[560px]"), "AI 助手下拉浮层应放宽至 sm:w-[560px] 避免助手名截断");

  // 9f. 源码契约：仪表盘最近会话活动同步采用 2 层结构并复用 getSessionCardMeta 展示 session_title
  const dashStart = src.indexOf("function renderDashboardView(");
  const dashEnd = src.indexOf("function renderGuideCards(");
  assert.ok(dashStart > 0 && dashEnd > dashStart, "应能定位 renderDashboardView 函数范围");
  const dashFn = src.slice(dashStart, dashEnd);
  assert.ok(dashFn.includes("getSessionCardMeta(g)"), "仪表盘最近会话应复用 getSessionCardMeta 展示 session_title 与去重摘要");
  const dashRow1 = dashFn.indexOf("<!-- Row 1 (2-Layer aligned):");
  const dashRow2 = dashFn.indexOf("<!-- Row 2: First Prompt Preview");
  assert.ok(dashRow1 > 0 && dashRow2 > dashRow1, "仪表盘最近会话应显式采用 2 层结构");
  const dashRow1Block = dashFn.slice(dashRow1, dashRow2);
  for (const token of ["logo", "sessionTitle", "compactTime", "message_count"]) {
    assert.ok(dashRow1Block.includes(token), `仪表盘最近会话第 1 行应包含 ${token}`);
  }
}

// 10. 多平台分级会话跳转契约与豆包跨平台兜底（bridge.js + analytics.js + Tauri lib.rs）
{
  const bridgePath = path.resolve(here, "../../web/shared/bridge.js");
  const bridgeSrc = fs.readFileSync(bridgePath, "utf8");
  const { EngineBridge } = require(bridgePath);
  const analyticsSrc = readAnalyticsBundle();
  const tauriLibSrc = readTauriBundle();
  const uuid = "01a13a8d-a366-7573-8870-16d15aee3377";

  assert.ok(bridgeSrc.includes("buildSessionDeepLink("), "bridge.js 应提供 buildSessionDeepLink");
  assert.ok(bridgeSrc.includes("openSessionInApp("), "bridge.js 应提供 openSessionInApp");
  assert.ok(bridgeSrc.includes("SESSION_JUMP_SPECS"), "bridge.js 应提供声明式 SESSION_JUMP_SPECS");
  assert.ok(bridgeSrc.includes("getJumpCapabilities("), "bridge.js 应提供 getJumpCapabilities");
  assert.ok(bridgeSrc.includes("doubao://doubao-chat/chat/"), "bridge.js 应使用实测有效的 doubao:// 路由");
  assert.ok(bridgeSrc.includes("doubaowork://doubaowork-chat/chat/"), "bridge.js 应使用实测有效的 doubaowork:// 路由");
  assert.ok(bridgeSrc.includes("codex://threads/"), "bridge.js 应支持 Codex 会话深链");
  assert.ok(bridgeSrc.includes("workbuddy://chat/"), "bridge.js 应支持 WorkBuddy 会话深链");
  assert.ok(bridgeSrc.includes("qwenwork-cn://notification-click?chatId="), "bridge.js 应支持千问办公会话深链");

  // 深链与命令构建校验
  assert.equal(EngineBridge.buildSessionDeepLink("doubao", "38461323188531714", "", "doubaowork"), "doubaowork://doubaowork-chat/chat/38461323188531714");
  assert.equal(EngineBridge.buildSessionDeepLink("doubao", "38461323188531714", "web"), "https://www.doubao.com/chat/38461323188531714");
  assert.equal(EngineBridge.buildSessionDeepLink("doubao", "38461323188531714-report", "doubao"), null);
  assert.equal(EngineBridge.buildSessionDeepLink("codex", uuid, "codex_app"), `codex://threads/${uuid}`);
  assert.equal(EngineBridge.buildSessionDeepLink("workbuddy", uuid, "workbuddy"), `workbuddy://chat/${uuid}`);
  assert.equal(EngineBridge.buildSessionDeepLink("qwenworkcn", "mw2wna6tn75zarps", "qwenworkcn"), "qwenwork-cn://notification-click?chatId=mw2wna6tn75zarps");
  assert.equal(EngineBridge.buildSessionDeepLink("qwenworkcn", "bad&x=1", "qwenworkcn"), null);
  assert.equal(EngineBridge.buildSessionDeepLink("claude", uuid, "claude"), null);
  assert.equal(EngineBridge.getSessionJumpCommand("claude", uuid), `claude --resume ${uuid}`);
  assert.equal(EngineBridge.getSessionJumpCommand("antigravity", uuid), `agy --resume ${uuid}`);
  assert.equal(EngineBridge.getSessionJumpCommand("opencode", "--bad-flag"), null);

  // 分级显隐校验
  const fullCaps = { os: "macos", doubao: true, doubaowork: true, codex_app: true, codex_cli: true, claude_cli: true, agy_cli: true, opencode_cli: false, workbuddy: true, qwenworkcn: true };
  const noDoubaoCaps = { ...fullCaps, doubao: false, doubaowork: false };
  assert.equal(mod.getSessionJumpMeta({ editor: "doubao", session_id: "38461323188531714", source_app: "doubaowork" }, fullCaps).defaultTarget, "doubaowork");
  assert.equal(mod.getSessionJumpMeta({ editor: "doubao", session_id: "38461323188531714" }, noDoubaoCaps).defaultTarget, "web");
  assert.equal(mod.getSessionJumpMeta({ editor: "doubao", session_id: "38461323188531714-doc" }, fullCaps).eligible, false);
  assert.equal(mod.getSessionJumpMeta({ editor: "codex", session_id: uuid }, { ...fullCaps, codex_app: false }).defaultTarget, "cli");
  assert.equal(mod.getSessionJumpMeta({ editor: "claude", session_id: uuid }, fullCaps).defaultTarget, "cli");
  assert.equal(mod.getSessionJumpMeta({ editor: "antigravity", session_id: uuid }, fullCaps).defaultTarget, "cli");
  assert.equal(mod.getSessionJumpMeta({ editor: "opencode", session_id: "sess_1" }, fullCaps).eligible, false);
  assert.equal(mod.getSessionJumpMeta({ editor: "opencode", session_id: "sess_1" }, { ...fullCaps, opencode_cli: true }).showInCard, true);
  assert.equal(mod.getSessionJumpMeta({ editor: "workbuddy", session_id: uuid }, fullCaps).tier, "A");
  assert.equal(mod.getSessionJumpMeta({ editor: "workbuddy", session_id: uuid }, fullCaps).showInCard, true);
  assert.equal(mod.getSessionJumpMeta({ editor: "workbuddy", session_id: uuid }, fullCaps).showInDetail, true);
  assert.equal(mod.getSessionJumpMeta({ editor: "qwenworkcn", session_id: "mw2wna6tn75zarps" }, fullCaps).tier, "A");
  assert.equal(mod.getSessionJumpMeta({ editor: "qwenworkcn", session_id: "mw2wna6tn75zarps" }, fullCaps).showInCard, true);
  assert.equal(mod.getSessionJumpMeta({ editor: "qwenworkcn", session_id: "mw2wna6tn75zarps" }, fullCaps).showInDetail, true);
  assert.equal(mod.getSessionJumpMeta({ editor: "qoder", session_id: "qoder-session-demo" }, fullCaps).eligible, false);

  assert.ok(analyticsSrc.includes("canOpenSessionInApp(g)"), "analytics.js 应校验可跳转的豆包会话");
  assert.ok(analyticsSrc.includes("getSessionJumpMeta("), "analytics.js 应提供统一分级元数据 helper");
  assert.ok(analyticsSrc.includes("openSessionInOriginalApp("), "analytics.js 应提供统一原应用跳转入口");
  assert.ok(analyticsSrc.includes("在豆包打开"), "会话详情页应提供「在豆包打开」按钮");

  assert.ok(tauriLibSrc.includes("fn open_session_in_app("), "Tauri lib.rs 应新增 open_session_in_app command");
  assert.ok(tauriLibSrc.includes("fn get_jump_capabilities("), "Tauri lib.rs 应新增 get_jump_capabilities command");
  assert.ok(tauriLibSrc.includes("fn resolve_session_jump_plan("), "Tauri lib.rs 应抽离 resolve_session_jump_plan 纯函数");
  assert.ok(tauriLibSrc.includes("open_session_in_app,"), "Tauri invoke_handler 应注册 open_session_in_app");
  assert.ok(tauriLibSrc.includes("get_jump_capabilities,"), "Tauri invoke_handler 应注册 get_jump_capabilities");
  assert.ok(tauriLibSrc.includes("com.bot.pc.doubao"), "macOS 应定向拉起 Doubao.app 避免 Link Router 抢占");
  assert.ok(tauriLibSrc.includes("com.work.pc.doubao"), "macOS 应定向拉起 DoubaoWork.app");
  assert.ok(tauriLibSrc.includes("com.openai.codex"), "macOS 应支持 Codex 桌面端定向拉起");
  assert.ok(tauriLibSrc.includes("xdg-mime"), "Linux 应通过 xdg-mime 探测协议处理器");
  assert.ok(tauriLibSrc.includes("Software\\Classes"), "Windows 应探测协议注册表项");
}

// 11. v0.5.0 SSOT 别名查表、离线 CSP 基线与 Rule Audit 模块契约
{
  const editorsMod = require(path.resolve(here, "../../web/shared/editors.js"));
  const auditMod = require(path.resolve(here, "../../web/shared/audit.js"));
  const appHtml = fs.readFileSync(path.resolve(here, "../../web/app/app.html"), "utf8");
  const tauriConf = JSON.parse(
    fs.readFileSync(path.resolve(here, "../../src/desktop/tauri/tauri.conf.json"), "utf8")
  );
  const editorsJson = JSON.parse(
    fs.readFileSync(path.resolve(here, "../../data/editors.json"), "utf8")
  );

  for (const e of editorsJson.editors) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(editorsMod.EDITORS_REGISTRY, e.id),
      true,
      `editors.js 主键应包含 ${e.id}`
    );
  }
  assert.equal(editorsMod.findEditorRecord("qoder_cn")?.id, "qoder-cn");
  assert.equal(editorsMod.findEditorRecord("trae_cn")?.id, "trae-cn");
  assert.equal(editorsMod.findEditorRecord("codebuddy_cn")?.id, "codebuddy-cn");
  assert.equal(editorsMod.findEditorRecord("gemini_cli")?.id, "gemini-cli");
  assert.equal(editorsMod.findEditorRecord("kimi_cli")?.id, "kimi-cli");

  assert.equal(appHtml.includes("unpkg.com"), false, "桌面端 app.html 不应保留 unpkg.com 外部脚本回退");
  assert.ok(typeof tauriConf.app?.security?.csp === "string" && tauriConf.app.security.csp.length > 20, "Tauri CSP 应显式配置");
  assert.ok(tauriConf.app.security.csp.includes("script-src-attr 'none'"), "完成内联事件迁移后必须设置 script-src-attr 'none'");
  assert.equal(tauriConf.app.security.csp.includes("script-src-attr 'unsafe-inline'"), false, "不应再保留 script-src-attr 'unsafe-inline'");
  const scriptSrcDirective = tauriConf.app.security.csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src ")) || "";
  assert.ok(scriptSrcDirective.length > 0, "Tauri CSP 应显式声明 script-src 指令");
  assert.equal(scriptSrcDirective.includes("'unsafe-inline'"), false, "Tauri CSP script-src 必须移除 'unsafe-inline'");
  assert.ok(tauriConf.app.security.csp.includes("style-src-attr 'unsafe-inline'"), "Tauri 注入 style-src nonce/hash 后必须保留 style-src-attr 'unsafe-inline' 以保证内联 style 可用");
  assert.ok(appHtml.includes('id="tab-view-audit"'), "app.html 应包含规则体检视图 #tab-view-audit");
  assert.ok(appHtml.includes('src="audit.js"'), "app.html 应加载 audit.js");
  assert.ok(appHtml.includes('src="events.js"'), "app.html 应加载 events.js");

  const norm = auditMod.normalizeAuditResult({
    directory: "/tmp/demo",
    report: { health_score: "b", total_skills: 2, total_tokens: 500, always_apply_tokens: 200, estimated_savings: 180, issues: [] },
    routers: { cursor: "router prompt" }
  });
  assert.equal(norm.report.health_score, "B");
  assert.equal(norm.routers.cursor, "router prompt");
  assert.equal(auditMod.escapeHtml('<script>"&'), "&lt;script&gt;&quot;&amp;");
}

// 12. v0.5.8 真实下载进度、取消下载、两段式手动确认安装与 latest.json 回退
{
  const updaterMod = require(path.resolve(here, "../../web/shared/views/updater.js"));
  const bridgeMod = require(path.resolve(here, "../../web/shared/bridge.js"));
  const updaterSrc = fs.readFileSync(path.resolve(here, "../../web/shared/views/updater.js"), "utf8");

  assert.equal(updaterSrc.includes("widthMap"), false, "updater.js 不应保留硬编码 widthMap 假进度");
  assert.equal(updaterSrc.includes("'38%'"), false, "updater.js 不应硬编码 38% 下载进度");
  assert.equal(updaterSrc.includes("'68%'"), false, "updater.js 不应硬编码 68% 校验进度");
  assert.equal(updaterSrc.includes("'88%'"), false, "updater.js 不应硬编码 88% 安装进度");

  assert.equal(
    bridgeMod.EngineBridge.isSafeReleaseUrl("https://release-assets.githubusercontent.com/gh/OhMySkills_aarch64.app.tar.gz"),
    true,
    "isSafeReleaseUrl 应放行 release-assets.githubusercontent.com"
  );
  assert.equal(
    bridgeMod.EngineBridge.isSafeReleaseUrl("https://evil.example/OhMySkills_aarch64.app.tar.gz"),
    false,
    "isSafeReleaseUrl 应拒绝非可信域名"
  );

  assert.equal(updaterMod.formatUpdateBytes(52 * 1024 * 1024), "52.0 MB");
  assert.equal(updaterMod.formatUpdateEta(9, false), "剩余 9s");
  assert.equal(updaterMod.formatUpdateEta(75, true), "ETA 1m 15s");
  const known = updaterMod.resolveProgressDisplay({
    stage: "downloading",
    downloaded_bytes: 13 * 1024 * 1024,
    total_bytes: 52 * 1024 * 1024,
    percent: 25,
    speed_bps: 4 * 1024 * 1024,
    eta_sec: 10
  }, false);
  assert.equal(known.percent, 25);
  assert.equal(known.indeterminate, false);
  assert.equal(known.percentText, "25.0%");
  assert.equal(known.metaText, "13.0 MB / 52.0 MB · 4.0 MB/s · 剩余 10s");

  const unknown = updaterMod.resolveProgressDisplay({ stage: "downloading", downloaded_bytes: 2048, total_bytes: null, percent: null }, false);
  assert.equal(unknown.indeterminate, true);
  assert.equal(unknown.percentText, "");
  assert.equal(unknown.metaText, "2.0 KB");

  // 12b. VM 仿真：bundled_changelog 不刷新 last_checked_at；两段式手动确认；取消下载；关闭重开保留已验签状态
  const makeClassList = (initial = []) => {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach((c) => set.add(c)),
      remove: (...cls) => cls.forEach((c) => set.delete(c)),
      contains: (c) => set.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (set.has(c)) { set.delete(c); return false; }
          set.add(c); return true;
        }
        if (force) set.add(c); else set.delete(c);
        return !!force;
      }
    };
  };
  const makeEl = (id, classes = []) => ({
    id,
    textContent: "",
    innerHTML: "",
    href: "",
    checked: false,
    disabled: false,
    style: {},
    dataset: {},
    classList: makeClassList(classes),
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    setAttribute() {},
    getAttribute: () => null
  });
  const els = new Map([
    ["updatePromptModal", makeEl("updatePromptModal", ["hidden"])],
    ["updatePromptCurrentVerLabel", makeEl("updatePromptCurrentVerLabel")],
    ["updatePromptCurrentVer", makeEl("updatePromptCurrentVer")],
    ["updatePromptTargetVer", makeEl("updatePromptTargetVer")],
    ["updatePromptDate", makeEl("updatePromptDate")],
    ["updatePromptNotes", makeEl("updatePromptNotes")],
    ["updatePromptManualLink", makeEl("updatePromptManualLink")],
    ["updatePromptArchBadge", makeEl("updatePromptArchBadge")],
    ["updatePromptProgressBox", makeEl("updatePromptProgressBox", ["hidden"])],
    ["updatePromptProgressText", makeEl("updatePromptProgressText")],
    ["updatePromptProgressPercent", makeEl("updatePromptProgressPercent")],
    ["updatePromptProgressMeta", makeEl("updatePromptProgressMeta")],
    ["updatePromptProgressBar", makeEl("updatePromptProgressBar")],
    ["updatePromptVerifiedBox", makeEl("updatePromptVerifiedBox", ["hidden"])],
    ["updatePromptVerifiedTitle", makeEl("updatePromptVerifiedTitle")],
    ["updatePromptVerifiedDetail", makeEl("updatePromptVerifiedDetail")],
    ["updatePromptVerifiedSha", makeEl("updatePromptVerifiedSha")],
    ["updatePromptVerifiedSig", makeEl("updatePromptVerifiedSig")],
    ["updatePromptVerifiedPath", makeEl("updatePromptVerifiedPath")],
    ["updatePromptDownloadBtn", makeEl("updatePromptDownloadBtn")],
    ["updatePromptDownloadBtnText", makeEl("updatePromptDownloadBtnText")],
    ["updatePromptInstallBtn", makeEl("updatePromptInstallBtn", ["hidden"])],
    ["updatePromptAbortBtn", makeEl("updatePromptAbortBtn", ["hidden"])],
    ["updatePromptRevealBtn", makeEl("updatePromptRevealBtn", ["hidden"])],
    ["updatePromptSkipBtn", makeEl("updatePromptSkipBtn")],
    ["updatePromptCancelBtn", makeEl("updatePromptCancelBtn")],
    ["aboutUpdateStatusText", makeEl("aboutUpdateStatusText", ["hidden"])]
  ]);

  let saveCheckCalls = 0;
  let downloadCalls = 0;
  let applyCalls = 0;
  let cancelCalls = 0;
  let progressListener = null;
  let mode = "offline";
  let simulateCancel = false;
  let midFrame = null;

  const releaseV58 = {
    version: "0.5.8",
    tag_name: "v0.5.8",
    body: "- real progress",
    published_at: "2026-12-26T14:00:00Z",
    html_url: "https://github.com/aquarkgn/ohmyskills/releases/tag/v0.5.8",
    assets: [
      { name: "OhMySkills_aarch64.app.tar.gz", size: 52 * 1024 * 1024, download_url: "https://github.com/aquarkgn/ohmyskills/releases/download/v0.5.8/OhMySkills_aarch64.app.tar.gz" },
      { name: "OhMySkills_aarch64.app.tar.gz.sig", size: 256, download_url: "https://github.com/aquarkgn/ohmyskills/releases/download/v0.5.8/OhMySkills_aarch64.app.tar.gz.sig" },
      { name: "SHA256SUMS.txt", size: 1024, download_url: "https://github.com/aquarkgn/ohmyskills/releases/download/v0.5.8/SHA256SUMS.txt" }
    ],
    source: "github_release"
  };
  const preparedRecord = {
    version: "0.5.8",
    asset_name: "OhMySkills_aarch64.app.tar.gz",
    file_path: "/tmp/updates/OhMySkills_aarch64.app.tar.gz",
    byte_size: 52 * 1024 * 1024,
    sha256: "abc",
    sha256_verified: true,
    signature_verified: true,
    target_path: "/Applications/OhMySkills.app",
    install_mode: "replace_app"
  };

  const winMock = {
    OMS_RELEASE_FALLBACK: { version: "0.5.7", releases: [] },
    addEventListener() {}
  };
  winMock.window = winMock;
  const sandbox = {
    window: winMock,
    document: {
      documentElement: makeEl("html"),
      visibilityState: "visible",
      getElementById: (id) => els.get(id) || null,
      addEventListener() {}
    },
    navigator: { userAgent: "Mozilla/5.0 Macintosh arm64" },
    EngineBridge: {
      normalizeVersion: (v) => String(v || "").trim().replace(/^v/, ""),
      compareSemver: (a, b) => {
        const pa = String(a).split(".").map(Number);
        const pb = String(b).split(".").map(Number);
        for (let i = 0; i < 3; i++) {
          if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
        }
        return 0;
      },
      isNative: () => true,
      getUpdateState: async () => ({
        current_version: "0.5.7",
        repo: "aquarkgn/ohmyskills",
        skipped_version: null,
        last_checked_at: null,
        auto_check_enabled: true
      }),
      saveUpdateCheckState: async () => { saveCheckCalls++; return { last_checked_at: 1, auto_check_enabled: true }; },
      fetchLatestRelease: async () => mode === "offline"
        ? { version: "0.5.7", tag_name: "v0.5.7", source: "bundled_changelog", assets: [] }
        : releaseV58,
      getPlatformInfo: async () => ({ os: "macos", arch: "aarch64" }),
      getPreparedUpdate: async () => null,
      onUpdateInstallProgress: async (fn) => { progressListener = fn; return () => { progressListener = null; }; },
      downloadAndVerifyUpdate: async () => {
        downloadCalls++;
        if (progressListener) {
          progressListener({
            stage: "downloading",
            message: "Downloading...",
            downloaded_bytes: 26 * 1024 * 1024,
            total_bytes: 52 * 1024 * 1024,
            percent: 50,
            speed_bps: 4 * 1024 * 1024,
            eta_sec: 7
          });
          midFrame = {
            width: els.get("updatePromptProgressBar").style.width,
            pct: els.get("updatePromptProgressPercent").textContent,
            meta: els.get("updatePromptProgressMeta").textContent,
            abortHidden: els.get("updatePromptAbortBtn").classList.contains("hidden")
          };
        }
        if (simulateCancel) throw "DOWNLOAD_CANCELLED";
        return preparedRecord;
      },
      cancelUpdateDownload: async () => { cancelCalls++; },
      applyPreparedUpdate: async (ver, assetName) => {
        applyCalls++;
        assert.equal(ver, "0.5.8");
        assert.equal(assetName, "OhMySkills_aarch64.app.tar.gz");
        return { action: "restarting", message: "Restarting..." };
      },
      openPreparedUpdateFolder: async () => true
    },
    Toast: { show() {} },
    refreshIcons() {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    console: { log() {}, warn() {}, error() {} }
  };
  sandbox.globalThis = sandbox;
  const preAnalytics = (p) => p === markdownViewPath || path.basename(p).startsWith("analytics-");
  for (const fp of [...analyticsViewPaths.filter(preAnalytics), analyticsPath, ...analyticsViewPaths.filter((p) => !preAnalytics(p))]) {
    vm.runInNewContext(fs.readFileSync(fp, "utf8"), sandbox, { filename: path.basename(fp) });
  }

  // offline bundled_changelog 不写入 last_checked_at
  await winMock.initUpdateChecker();
  assert.equal(saveCheckCalls, 0, "bundled_changelog 离线回退不应更新 last_checked_at");

  // 切到在线检测到 v0.5.8 -> 自动弹出，不自动下载或安装
  mode = "online";
  await winMock.triggerManualUpdateCheck();
  assert.equal(saveCheckCalls, 1);
  assert.equal(downloadCalls, 0);
  assert.equal(applyCalls, 0);
  assert.equal(els.get("updatePromptModal").classList.contains("hidden"), false);

  // 点击下载 -> 接收真实 50.0% 进度并停在 ready_to_install，不自动调用 applyPreparedUpdate
  await winMock.startInAppUpdate();
  assert.deepEqual(midFrame, {
    width: "50.0%",
    pct: "50.0%",
    meta: "26.0 MB / 52.0 MB · 4.0 MB/s · 剩余 7s",
    abortHidden: false
  }, "下载期间应实时渲染真实百分比、字节、速率、剩余时间并显示取消下载按钮");
  assert.equal(downloadCalls, 1);
  assert.equal(applyCalls, 0, "下载并验签后必须等待用户手动确认安装");
  assert.equal(els.get("updatePromptInstallBtn").classList.contains("hidden"), false, "应显示立即安装并重启按钮");
  assert.equal(els.get("updatePromptDownloadBtn").classList.contains("hidden"), true, "就绪后应隐藏下载按钮");
  assert.equal(els.get("updatePromptVerifiedBox").classList.contains("hidden"), false, "应显示已验证就绪卡片");
  assert.equal(els.get("updatePromptProgressBar").style.width, "100.0%");

  // 关闭弹窗再打开 -> 保留 ready_to_install 无需重下
  winMock.closeUpdatePromptModal();
  assert.equal(els.get("updatePromptModal").classList.contains("hidden"), true, "ready_to_install 阶段应允许稍后安装关闭弹窗");
  await winMock.openUpdatePromptModal(releaseV58);
  assert.equal(els.get("updatePromptInstallBtn").classList.contains("hidden"), false, "重新打开应恢复 ready_to_install");

  // 取消下载路径验证（切到 v0.5.9，在下载中途触发 cancelInAppUpdate 并回到可重新下载态）
  simulateCancel = true;
  await winMock.openUpdatePromptModal({ ...releaseV58, version: "0.5.9", tag_name: "v0.5.9" });
  const prevDownloadImpl = sandbox.EngineBridge.downloadAndVerifyUpdate;
  sandbox.EngineBridge.downloadAndVerifyUpdate = async () => {
    downloadCalls++;
    await winMock.cancelInAppUpdate();
    throw "DOWNLOAD_CANCELLED";
  };
  await winMock.startInAppUpdate();
  sandbox.EngineBridge.downloadAndVerifyUpdate = prevDownloadImpl;
  assert.equal(cancelCalls, 1, "cancelInAppUpdate 应调用 cancelUpdateDownload");
  assert.equal(els.get("updatePromptDownloadBtn").classList.contains("hidden"), false, "取消后应回到可重新下载态");
  assert.equal(els.get("updatePromptInstallBtn").classList.contains("hidden"), true);

  // 取消后重新下载 v0.5.8 并手动点击「立即安装并重启」才调用 applyPreparedUpdate
  simulateCancel = false;
  await winMock.openUpdatePromptModal(releaseV58);
  await winMock.startInAppUpdate();
  assert.equal(downloadCalls, 3, "取消后应支持重新下载");
  assert.equal(applyCalls, 0, "重新下载校验完成后仍须等待手动确认");
  await winMock.confirmInstallPreparedUpdate();
  assert.equal(applyCalls, 1);

  // 12c. bridge.js 原生 latest.json 回退测试
  const bridgeSrc = fs.readFileSync(path.resolve(here, "../../web/shared/bridge.js"), "utf8");
  let invokedManifest = 0;
  const bridgeSandbox = {
    window: {
      __TAURI__: {
        core: {
          invoke: async (cmd) => {
            if (cmd === "fetch_latest_release_manifest") {
              invokedManifest++;
              return JSON.stringify({
                version: "0.5.8",
                notes: "OhMySkills v0.5.8",
                pub_date: "2026-12-26T14:00:00Z",
                platforms: {
                  "darwin-aarch64": {
                    signature: "sig",
                    url: "https://github.com/aquarkgn/ohmyskills/releases/download/v0.5.8/OhMySkills_aarch64.app.tar.gz"
                  }
                }
              });
            }
            throw new Error(`unexpected cmd: ${cmd}`);
          }
        }
      }
    },
    fetch: async () => ({ ok: false, status: 403 }),
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    console: { log() {}, warn() {}, error() {} }
  };
  bridgeSandbox.globalThis = bridgeSandbox;
  vm.runInNewContext(bridgeSrc, bridgeSandbox, { filename: "bridge.js" });
  const fallbackRel = await bridgeSandbox.window.EngineBridge.fetchLatestRelease("aquarkgn/ohmyskills", 3000);
  assert.equal(invokedManifest, 1, "GitHub REST API 403 时原生端应回退调用 fetch_latest_release_manifest");
  assert.equal(fallbackRel.source, "latest_manifest");
  assert.equal(fallbackRel.version, "0.5.8");
  assert.equal(fallbackRel.assets[0].name, "OhMySkills_aarch64.app.tar.gz");

  // 12d. fetchLatestRelease 各回退阶段使用独立 AbortController，避免超时信号污染 raw VERSION
  const signalsSeen = [];
  const bridgeTimeoutSandbox = {
    window: {},
    fetch: async (url, opts) => {
      signalsSeen.push({ url, aborted: Boolean(opts && opts.signal && opts.signal.aborted), signal: opts && opts.signal });
      if (String(url).includes("api.github.com/repos/")) {
        if (opts && opts.signal) {
          await new Promise((_, reject) => {
            opts.signal.addEventListener("abort", () => reject(new Error("aborted")));
          });
        }
        throw new Error("timeout");
      }
      if (String(url).includes("/main/VERSION")) {
        return { ok: true, status: 200, text: async () => "0.7.1\n" };
      }
      return { ok: false, status: 404, text: async () => "" };
    },
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    console: { log() {}, warn() {}, error() {} }
  };
  bridgeTimeoutSandbox.globalThis = bridgeTimeoutSandbox;
  vm.runInNewContext(bridgeSrc, bridgeTimeoutSandbox, { filename: "bridge.js" });
  const rawRel = await bridgeTimeoutSandbox.window.EngineBridge.fetchLatestRelease("aquarkgn/ohmyskills", 30);
  assert.equal(rawRel.source, "raw_version", "API 超时后 raw VERSION 应能正常回退而非共享 aborted signal");
  assert.equal(rawRel.version, "0.7.1");
  const apiSig = signalsSeen.find((s) => s.url.includes("api.github.com/repos/"));
  const rawSig = signalsSeen.find((s) => s.url.includes("/main/VERSION"));
  assert.ok(apiSig && rawSig && apiSig.signal !== rawSig.signal, "不同回退阶段必须使用独立的 AbortSignal");
  assert.equal(rawSig.aborted, false, "raw VERSION 请求开始时其 AbortSignal 不应处于 aborted 状态");
}

console.log("web/analytics-helpers: 12/12 checks passed");
