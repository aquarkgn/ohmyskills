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
  const src = fs.readFileSync(analyticsPath, "utf8");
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
  const src = fs.readFileSync(analyticsPath, "utf8");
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

console.log("web/analytics-helpers: 5/5 checks passed");
