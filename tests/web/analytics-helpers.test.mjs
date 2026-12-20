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

console.log("web/analytics-helpers: 4/4 checks passed");
