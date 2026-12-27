// Web UI Rule Audit 辅助函数、契约与 DOM 状态流单测
// 运行方式: node --test tests/web/audit-helpers.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const auditPath = path.resolve(here, "../../web/shared/audit.js");
const appHtmlPath = path.resolve(here, "../../web/app/app.html");
const auditSrc = fs.readFileSync(auditPath, "utf8");
const appHtml = fs.readFileSync(appHtmlPath, "utf8");
const require = createRequire(import.meta.url);
const mod = require(auditPath);

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(...names) {
      for (const n of names) set.add(n);
    },
    remove(...names) {
      for (const n of names) set.delete(n);
    },
    contains(name) {
      return set.has(name);
    }
  };
}

function createElementStub(id, classes = []) {
  return {
    id,
    value: "",
    textContent: "",
    innerHTML: "",
    disabled: false,
    classList: createClassList(classes)
  };
}

function createAuditHarness(options = {}) {
  const elements = new Map([
    ["tab-view-audit", createElementStub("tab-view-audit", options.hidden ? ["hidden"] : [])],
    ["auditDirInput", createElementStub("auditDirInput")],
    ["auditRunBtn", createElementStub("auditRunBtn")],
    ["auditErrorBox", createElementStub("auditErrorBox", ["hidden"])],
    ["auditResultContainer", createElementStub("auditResultContainer")]
  ]);

  const store = new Map();
  if (options.savedDir) {
    store.set("ohmyskills_audit_last_dir", options.savedDir);
  }

  const listeners = new Map();
  const toasts = [];
  let lang = options.lang || "zh";
  let clipboardCalls = [];

  const sandbox = {
    console,
    document: {
      getElementById(id) {
        return elements.get(id) || null;
      }
    },
    localStorage: {
      getItem(key) {
        return store.has(key) ? store.get(key) : null;
      },
      setItem(key, val) {
        store.set(key, String(val));
      }
    },
    navigator: {
      clipboard: {
        async writeText(text) {
          clipboardCalls.push(text);
          if (options.clipboardError) {
            throw options.clipboardError;
          }
        }
      }
    },
    I18n: {
      getLang() {
        return lang;
      }
    },
    showToast(msg, type) {
      toasts.push({ msg, type });
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    }
  };
  sandbox.window = sandbox;

  if (options.engineBridge !== null) {
    sandbox.EngineBridge = options.engineBridge;
  }

  vm.runInNewContext(auditSrc, sandbox, { filename: "web/shared/audit.js" });

  return {
    window: sandbox,
    elements,
    store,
    toasts,
    clipboardCalls,
    setLang(next) {
      lang = next;
    },
    emit(type) {
      for (const fn of listeners.get(type) || []) fn();
    }
  };
}

// 1. 纯函数：normalizeAuditResult
{
  const empty = mod.normalizeAuditResult(null);
  assert.deepEqual(empty, {
    directory: "",
    skills: [],
    routers: {},
    report: {
      health_score: "-",
      total_skills: 0,
      total_tokens: 0,
      always_apply_tokens: 0,
      estimated_savings: 0,
      issues: []
    }
  });

  const norm = mod.normalizeAuditResult({
    directory: "/repo/demo",
    skills: [{ name: "skill-a" }],
    routers: { claude: "claude prompt" },
    report: {
      health_score: "b",
      total_skills: "3",
      total_tokens: "900",
      always_apply_tokens: "300",
      estimated_savings: "210",
      issues: [{ level: "warning", code: "ALWAYS_APPLY_BLOAT" }]
    }
  });
  assert.equal(norm.directory, "/repo/demo");
  assert.equal(norm.skills.length, 1);
  assert.equal(norm.routers.claude, "claude prompt");
  assert.equal(norm.report.health_score, "B");
  assert.equal(norm.report.total_skills, 3);
  assert.equal(norm.report.total_tokens, 900);
  assert.equal(norm.report.always_apply_tokens, 300);
  assert.equal(norm.report.estimated_savings, 210);
  assert.equal(norm.report.issues.length, 1);
}

// 2. 纯函数：getGradeBadgeClasses / getIssueLevelClasses / escapeHtml
{
  assert.match(mod.getGradeBadgeClasses("a"), /emerald/);
  assert.match(mod.getGradeBadgeClasses("B"), /sky/);
  assert.match(mod.getGradeBadgeClasses("c"), /amber/);
  assert.match(mod.getGradeBadgeClasses("D"), /rose/);
  assert.match(mod.getGradeBadgeClasses("f"), /rose/);
  assert.match(mod.getGradeBadgeClasses("?"), /slate/);
  assert.match(mod.getGradeBadgeClasses(undefined), /slate/);

  assert.match(mod.getIssueLevelClasses("ERROR"), /rose/);
  assert.match(mod.getIssueLevelClasses("warning"), /amber/);
  assert.match(mod.getIssueLevelClasses("info"), /sky/);
  assert.match(mod.getIssueLevelClasses(undefined), /sky/);

  assert.equal(mod.escapeHtml(null), "");
  assert.equal(mod.escapeHtml(undefined), "");
  assert.equal(
    mod.escapeHtml(`<script>alert("x&'y')</script>`),
    "&lt;script&gt;alert(&quot;x&amp;&#39;y&#39;)&lt;/script&gt;"
  );
}

// 3. 源码与 app.html 契约检查
{
  for (const id of [
    "tab-view-audit",
    "auditDirInput",
    "auditRunBtn",
    "auditErrorBox",
    "auditResultContainer"
  ]) {
    assert.ok(appHtml.includes(`id="${id}"`), `app.html 应包含 #${id}`);
  }
  assert.ok(appHtml.includes('src="audit.js"'), "app.html 应加载 audit.js");
  assert.ok(auditSrc.includes("EngineBridge.auditDirectory"), "audit.js 应调用 EngineBridge.auditDirectory");
  assert.ok(auditSrc.includes("window.showToast"), "audit.js 应使用 window.showToast 反馈复制结果");
  assert.ok(auditSrc.includes("ohmyskills:langchange"), "audit.js 应监听 ohmyskills:langchange");
}

// 4. DOM 状态流：空路径拦截与缺失 EngineBridge 报错
{
  let bridgeCalls = 0;
  const hEmpty = createAuditHarness({
    engineBridge: {
      async auditDirectory() {
        bridgeCalls += 1;
        return {};
      }
    }
  });
  await hEmpty.window.runProjectAudit();
  assert.equal(bridgeCalls, 0);
  assert.equal(hEmpty.elements.get("auditErrorBox").classList.contains("hidden"), false);
  assert.match(hEmpty.elements.get("auditErrorBox").textContent, /输入项目目录路径/);

  const hNoBridge = createAuditHarness({ engineBridge: null });
  hNoBridge.elements.get("auditDirInput").value = "/tmp/no-bridge";
  await hNoBridge.window.runProjectAudit();
  assert.equal(hNoBridge.elements.get("auditErrorBox").classList.contains("hidden"), false);
  assert.match(hNoBridge.elements.get("auditErrorBox").textContent, /EngineBridge/);
}

// 5. DOM 状态流：loading 状态、持久化、target 回退、target 切换与 XSS 转义
{
  let resolveAudit;
  const pending = new Promise((resolve) => {
    resolveAudit = resolve;
  });
  const seenDirs = [];
  const h = createAuditHarness({
    engineBridge: {
      auditDirectory(dir) {
        seenDirs.push(dir);
        return pending;
      }
    }
  });

  const maliciousDir = `/tmp/<script>"&'demo`;
  h.elements.get("auditDirInput").value = maliciousDir;
  const runPromise = h.window.runProjectAudit();

  // loading 态断言
  assert.equal(h.elements.get("auditRunBtn").disabled, true);
  assert.equal(h.elements.get("auditRunBtn").textContent, "正在体检...");
  assert.equal(h.store.get("ohmyskills_audit_last_dir"), maliciousDir);
  assert.deepEqual(seenDirs, [maliciousDir]);

  resolveAudit({
    directory: maliciousDir,
    report: {
      health_score: "c",
      total_skills: 2,
      total_tokens: 1200,
      always_apply_tokens: 800,
      estimated_savings: 450,
      issues: [
        {
          level: "warning",
          code: `CODE<1>`,
          skill_name: `rule"a"`,
          message_zh: `中文<script>alert(1)</script>`,
          message: `EN<img src=x>`,
          fix_zh: `修复'建议'`,
          fix: `Fix & clean`
        }
      ]
    },
    // 故意不提供默认 target 'cursor'，验证回退到首个键 'claude'
    routers: {
      claude: `Claude <script>router</script>`,
      antigravity: `Antigravity "prompt" & body`
    }
  });
  await runPromise;

  assert.equal(h.elements.get("auditRunBtn").disabled, false);
  assert.equal(h.elements.get("auditRunBtn").textContent, "开始规则体检");
  assert.equal(h.elements.get("auditErrorBox").classList.contains("hidden"), true);

  const htmlZh = h.elements.get("auditResultContainer").innerHTML;
  assert.equal(htmlZh.includes("<script>"), false, "渲染结果中不得出现未转义 <script>");
  assert.ok(htmlZh.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(htmlZh.includes("CODE&lt;1&gt;"));
  assert.ok(htmlZh.includes("rule&quot;a&quot;"));
  assert.ok(htmlZh.includes("修复&#39;建议&#39;"));
  assert.ok(htmlZh.includes("Claude &lt;script&gt;router&lt;/script&gt;"));

  // 切换目标到 antigravity
  h.window.selectAuditTarget("antigravity");
  const htmlSwitched = h.elements.get("auditResultContainer").innerHTML;
  assert.ok(htmlSwitched.includes("Antigravity &quot;prompt&quot; &amp; body"));

  // 6. copyAuditRouterPrompt 成功分支
  await h.window.copyAuditRouterPrompt();
  assert.deepEqual(h.clipboardCalls, [`Antigravity "prompt" & body`]);
  assert.equal(h.toasts.at(-1)?.type, "success");
  assert.match(h.toasts.at(-1)?.msg || "", /antigravity/);

  // 7. 语言切换：隐藏时不重渲染，可见时重渲染为英文
  const beforeLang = h.elements.get("auditResultContainer").innerHTML;
  h.elements.get("tab-view-audit").classList.add("hidden");
  h.setLang("en");
  h.emit("ohmyskills:langchange");
  assert.equal(h.elements.get("auditResultContainer").innerHTML, beforeLang);

  h.elements.get("tab-view-audit").classList.remove("hidden");
  h.emit("ohmyskills:langchange");
  const htmlEn = h.elements.get("auditResultContainer").innerHTML;
  assert.ok(htmlEn.includes("Health Grade"));
  assert.ok(htmlEn.includes("EN&lt;img src=x&gt;"));
  assert.ok(htmlEn.includes("Fix &amp; clean"));
  assert.equal(h.elements.get("auditRunBtn").textContent, "Run Audit");
}

// 8. DOM 状态流：异常捕获恢复与剪贴板失败 Toast 分支
{
  const hErr = createAuditHarness({
    engineBridge: {
      async auditDirectory() {
        throw new Error("directory missing");
      }
    }
  });
  hErr.elements.get("auditDirInput").value = "/tmp/missing-dir";
  await hErr.window.runProjectAudit();
  assert.equal(hErr.elements.get("auditRunBtn").disabled, false);
  assert.equal(hErr.elements.get("auditErrorBox").classList.contains("hidden"), false);
  assert.equal(hErr.elements.get("auditErrorBox").textContent, "directory missing");

  const hCopyFail = createAuditHarness({
    clipboardError: new Error("clipboard denied"),
    engineBridge: {
      async auditDirectory() {
        return {
          directory: "/tmp/demo",
          report: { health_score: "A", total_skills: 1, total_tokens: 100, always_apply_tokens: 0, estimated_savings: 0, issues: [] },
          routers: { cursor: "cursor prompt" }
        };
      }
    }
  });
  hCopyFail.elements.get("auditDirInput").value = "/tmp/demo";
  await hCopyFail.window.runProjectAudit();
  await hCopyFail.window.copyAuditRouterPrompt();
  assert.equal(hCopyFail.toasts.at(-1)?.type, "error");
  assert.match(hCopyFail.toasts.at(-1)?.msg || "", /复制失败/);
}

// 9. 多目标 Meta-Router 动态按钮与项目级导出 Dry-Run -> 写入状态流
{
  assert.deepEqual(
    mod.getOrderedRouterTargets({ cline: "x", copilot: "y", cursor: "z", custom: "w" }),
    ["cursor", "copilot", "cline", "custom"]
  );
  assert.equal(mod.normalizeExportTargets([{ id: "devin", name: "Devin", sync_mode: "project_export", verified: false }])[0].id, "devin");

  const exportCalls = [];
  const hExp = createAuditHarness({
    engineBridge: {
      async auditDirectory() {
        return {
          directory: "/tmp/proj",
          report: { health_score: "A", total_skills: 1, total_tokens: 100, always_apply_tokens: 0, estimated_savings: 0, issues: [] },
          routers: { cursor: "c", copilot: "p", codex: "x", windsurf: "w", cline: "l" }
        };
      },
      async listExportTargets() {
        return [
          { id: "devin", name: "Devin", sync_mode: "project_export", verified: false, target_template: ".devin/rules.md" },
          { id: "tabnine", name: "Tabnine", sync_mode: "project_export", verified: false, target_template: ".tabnine/rules.md" },
          { id: "replit", name: "Replit", sync_mode: "project_export", verified: false, target_template: "replit.md" },
          { id: "bolt", name: "Bolt", sync_mode: "project_export", verified: false, target_template: ".bolt/prompt" },
          { id: "v0", name: "v0", sync_mode: "project_export", verified: false, target_template: ".v0/rules.md" }
        ];
      },
      async exportProjectRules(targetId, projectDir, dryRun) {
        exportCalls.push({ targetId, projectDir, dryRun });
        return { dir: `${projectDir}/.devin/rules.md`, note: dryRun ? "dry" : "wrote", created: 1, repaired: 0, kept: 0, conflicts: 0 };
      }
    }
  });
  hExp.elements.get("auditDirInput").value = "/tmp/proj";
  await hExp.window.runProjectAudit();
  const htmlAfterAudit = hExp.elements.get("auditResultContainer").innerHTML;
  for (const t of ["copilot", "codex", "windsurf", "cline", "auditExportTargetSelect"]) {
    assert.ok(htmlAfterAudit.includes(t), `missing ${t} in rendered audit HTML`);
  }
  for (const expId of ["devin", "tabnine", "replit", "bolt", "v0"]) {
    assert.ok(htmlAfterAudit.includes(`value="${expId}"`), `missing project_export target ${expId} in selector`);
  }
  await hExp.window.runAuditProjectExport(true);
  await hExp.window.runAuditProjectExport(false);
  assert.deepEqual(exportCalls, [
    { targetId: "devin", projectDir: "/tmp/proj", dryRun: true },
    { targetId: "devin", projectDir: "/tmp/proj", dryRun: false }
  ]);
  assert.equal(hExp.toasts.length, 2);
}

// 10. 安全自动修复（Dry-Run -> 确认写入 -> 自动刷新）状态流
{
  const fixCalls = [];
  let auditCalls = 0;
  const hFix = createAuditHarness({
    engineBridge: {
      async auditDirectory() {
        auditCalls++;
        return {
          directory: "/tmp/fixproj",
          report: {
            health_score: auditCalls === 1 ? "C" : "A",
            total_skills: 1,
            total_tokens: 200,
            always_apply_tokens: 0,
            estimated_savings: 0,
            issues: auditCalls === 1 ? [{ level: "error", code: "MISSING_DESCRIPTION", skill_name: "s1", message_zh: "缺描述", fix_zh: "补描述" }] : []
          },
          routers: { cursor: "c" }
        };
      },
      async fixDirectoryRules(dir, dryRun) {
        fixCalls.push({ dir, dryRun });
        return {
          dry_run: dryRun,
          modified_files: dryRun ? 0 : 1,
          skipped_files: 0,
          actions: [
            {
              path: "/tmp/fixproj/.cursor/rules/s1.mdc",
              rule_code: "MISSING_DESCRIPTION",
              summary: "Insert missing description field.",
              summary_zh: "补齐缺失的 description 字段。",
              before_snippet: "(missing)",
              after_snippet: "description: \"s1\"",
              applied: !dryRun
            }
          ]
        };
      }
    }
  });
  hFix.elements.get("auditDirInput").value = "/tmp/fixproj";
  await hFix.window.runProjectAudit();
  assert.ok(hFix.elements.get("auditResultContainer").innerHTML.includes("auditFixPreviewBtn"));
  await hFix.window.runAuditSafeFixes(true);
  assert.ok(hFix.elements.get("auditResultContainer").innerHTML.includes("MISSING_DESCRIPTION"));
  await hFix.window.runAuditSafeFixes(false);
  assert.deepEqual(fixCalls, [
    { dir: "/tmp/fixproj", dryRun: true },
    { dir: "/tmp/fixproj", dryRun: false }
  ]);
  assert.equal(auditCalls, 2, "applying safe fixes must re-audit the directory");
  assert.ok(hFix.elements.get("auditResultContainer").innerHTML.includes(">A<"));
}

// 11. 新增纯辅助函数：百分比、相对路径、选项构建、问题筛选、最近目录去重
{
  assert.equal(mod.computeSavingsPercent({ always_apply_tokens: 1000, estimated_savings: 850 }), 85);
  assert.equal(mod.computeSavingsPercent({ always_apply_tokens: 0, estimated_savings: 0 }), 0);
  assert.equal(mod.getRouterTargetMeta("copilot").file, ".github/copilot-instructions.md");
  assert.equal(mod.getRelativeIssuePath("/tmp/proj", "/tmp/proj/.cursor/rules/a.mdc"), ".cursor/rules/a.mdc");
  assert.equal(mod.formatFixActionKey({ path: "/a.mdc", rule_code: "missing_description" }), "/a.mdc::MISSING_DESCRIPTION");
  assert.deepEqual(mod.addUniqueDir(["/a", "/b", "/c"], "/b", 3), ["/b", "/a", "/c"]);

  const issues = [
    { level: "error", code: "DUPLICATE_NAME", skill_name: "dup", message_zh: "重复" },
    { level: "warning", code: "EMPTY_BODY", skill_name: "empty", message_zh: "空正文" }
  ];
  assert.equal(mod.filterAuditIssues(issues, { level: "warning" }).length, 1);
  assert.equal(mod.filterAuditIssues(issues, { code: "DUPLICATE_NAME" }).length, 1);
  assert.equal(mod.filterAuditIssues(issues, { query: "空正" }).length, 1);

  const opts = mod.buildAuditOptionsPayload({
    includeAllMd: true,
    excludeDirs: [" vendor ", ""],
    maxDepth: 2,
    bloatThreshold: 500,
    disabledRules: ["empty_body"],
    includeSubprojects: false
  });
  assert.deepEqual(opts, {
    include_all_md: true,
    exclude_dirs: ["vendor"],
    max_depth: 2,
    bloat_token_threshold: 500,
    disabled_rules: ["EMPTY_BODY"],
    include_subprojects: false
  });
}

// 12. P0: 原生目录选择、快捷/最近入口、自动体检与清空
{
  const pickTitles = [];
  const auditCalls = [];
  const opened = [];
  const hPick = createAuditHarness({
    engineBridge: {
      async pickScanDirectory(title) {
        pickTitles.push(title);
        return "/tmp/picked-proj";
      },
      async auditDirectory(dir, opts) {
        auditCalls.push({ dir, opts });
        return {
          directory: dir,
          report: { health_score: "B", total_skills: 2, total_tokens: 400, always_apply_tokens: 200, estimated_savings: 50, issues: [] },
          routers: { cursor: "ok" }
        };
      },
      async openPathInOS(p, reveal) {
        opened.push({ p, reveal });
      }
    }
  });
  hPick.elements.set("auditClearDirBtn", createElementStub("auditClearDirBtn", ["hidden"]));
  hPick.elements.set("auditOpenDirBtn", createElementStub("auditOpenDirBtn"));
  hPick.elements.set("auditQuickDirsRow", createElementStub("auditQuickDirsRow"));
  hPick.elements.set("auditOptionsPanel", createElementStub("auditOptionsPanel"));
  hPick.elements.set("auditNoticeBox", createElementStub("auditNoticeBox", ["hidden"]));
  hPick.elements.set("auditBatchPanel", createElementStub("auditBatchPanel", ["hidden"]));

  await hPick.window.pickAuditDirectory();
  assert.equal(pickTitles.length, 1);
  assert.equal(auditCalls.length, 1);
  assert.equal(auditCalls[0].dir, "/tmp/picked-proj");
  assert.equal(hPick.elements.get("auditDirInput").value, "/tmp/picked-proj");

  await hPick.window.openAuditCurrentDir();
  assert.deepEqual(opened, [{ p: "/tmp/picked-proj", reveal: false }]);

  hPick.window.clearAuditDirectory();
  assert.equal(hPick.elements.get("auditDirInput").value, "");
  assert.equal(hPick.elements.get("auditClearDirBtn").classList.contains("hidden"), true);
}

// 13. P0: 失效持久化路径静默清理 + 体检失败清空旧结果
{
  const hStale = createAuditHarness({
    savedDir: "/tmp/oms-shots.stale/demo-project",
    engineBridge: {
      async checkDirectoryExists(dir) {
        return dir !== "/tmp/oms-shots.stale/demo-project";
      }
    }
  });
  hStale.elements.set("auditNoticeBox", createElementStub("auditNoticeBox", ["hidden"]));
  hStale.window.renderAuditView();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(hStale.store.get("ohmyskills_audit_last_dir"), "");
  assert.equal(hStale.elements.get("auditNoticeBox").classList.contains("hidden"), false);
  assert.equal(hStale.elements.get("auditErrorBox").classList.contains("hidden"), true);

  let shouldFail = false;
  const hClearOnFail = createAuditHarness({
    engineBridge: {
      async auditDirectory(dir) {
        if (shouldFail) throw new Error("not found");
        return {
          directory: dir,
          report: { health_score: "A", total_skills: 1, total_tokens: 100, always_apply_tokens: 0, estimated_savings: 0, issues: [] },
          routers: { cursor: "r" }
        };
      }
    }
  });
  hClearOnFail.elements.get("auditDirInput").value = "/tmp/good";
  await hClearOnFail.window.runProjectAudit();
  assert.ok(hClearOnFail.elements.get("auditResultContainer").innerHTML.includes("/tmp/good"));
  shouldFail = true;
  hClearOnFail.elements.get("auditDirInput").value = "/tmp/bad";
  await hClearOnFail.window.runProjectAudit();
  assert.equal(hClearOnFail.elements.get("auditResultContainer").innerHTML.includes("/tmp/good"), false);
}

// 14. P0: 截图模式禁止污染 localStorage
{
  const hShot = createAuditHarness({
    engineBridge: {
      async auditDirectory(dir) {
        return {
          directory: dir,
          report: { health_score: "A", total_skills: 1, total_tokens: 50, always_apply_tokens: 0, estimated_savings: 0, issues: [] },
          routers: { cursor: "demo" }
        };
      }
    }
  });
  hShot.window.__OMS_SCREENSHOT_MODE__ = true;
  hShot.elements.get("auditDirInput").value = "/tmp/oms-shots.test/demo-project";
  await hShot.window.runProjectAudit();
  assert.equal(hShot.store.has("ohmyskills_audit_last_dir"), false);
  assert.equal(hShot.store.has("ohmyskills_audit_recent_dirs"), false);
}

// 15. P1: Diff 预览与勾选单条修复
{
  let capturedKeys = null;
  const hSelFix = createAuditHarness({
    engineBridge: {
      async auditDirectory(dir) {
        return {
          directory: dir,
          report: { health_score: "C", total_skills: 1, total_tokens: 2000, always_apply_tokens: 2000, estimated_savings: 1850, issues: [] },
          routers: { cursor: "c" }
        };
      },
      async fixDirectoryRules(dir, dryRun, _opts, selectedKeys) {
        if (!dryRun) capturedKeys = selectedKeys;
        return {
          dry_run: dryRun,
          modified_files: dryRun ? 0 : 1,
          skipped_files: 0,
          actions: [
            { path: "/p/a.mdc", rule_code: "MISSING_DESCRIPTION", summary_zh: "补描述", before_snippet: "(missing)", after_snippet: "description: \"ok\"", applied: !dryRun },
            { path: "/p/a.mdc", rule_code: "ALWAYS_APPLY_BLOAT", summary_zh: "降级", before_snippet: "alwaysApply: true", after_snippet: "alwaysApply: false", applied: !dryRun }
          ]
        };
      }
    }
  });
  hSelFix.elements.get("auditDirInput").value = "/p";
  await hSelFix.window.runProjectAudit();
  await hSelFix.window.runAuditSafeFixes(true);
  const diffHtml = hSelFix.elements.get("auditResultContainer").innerHTML;
  assert.ok(diffHtml.includes("alwaysApply: true") && diffHtml.includes("alwaysApply: false"));
  hSelFix.window.toggleAuditFixSelection(1, false);
  await hSelFix.window.runAuditSafeFixes(false);
  assert.deepEqual(Array.from(capturedKeys), ["/p/a.mdc::MISSING_DESCRIPTION"]);
}

// 16. P1/P2: 报告导出、路由写入、批量对比与跨页联动
{
  const calls = { export: [], write: [], batch: [], nav: [] };
  const hAll = createAuditHarness({
    engineBridge: {
      async auditDirectory(dir) {
        return {
          directory: dir,
          report: { health_score: "A", total_skills: 1, total_tokens: 100, always_apply_tokens: 0, estimated_savings: 0, issues: [] },
          routers: { cursor: "router body" }
        };
      },
      async exportAuditReport(dir, format, _opts, saveWithDialog) {
        calls.export.push({ dir, format, saveWithDialog });
        return { format, filename: "out.sarif", content: "{}", saved_path: saveWithDialog ? "/tmp/out.sarif" : null };
      },
      async writeRouterToProject(projectDir, target, content, dryRun) {
        calls.write.push({ projectDir, target, dryRun });
        return { dry_run: dryRun, target, relative_path: ".cursor/rules/ohmyskills-meta-router.mdc", full_path: `${projectDir}/.cursor/rules/ohmyskills-meta-router.mdc`, exists: false, bytes: content.length, written: !dryRun };
      },
      async batchAuditDirectories(dirs) {
        calls.batch.push(dirs);
        return dirs.map((d) => ({ directory: d, exists: true, error: null, health_score: "A", total_skills: 2, total_tokens: 300, always_apply_tokens: 0, estimated_savings: 0, error_count: 0, warning_count: 0 }));
      }
    }
  });
  hAll.elements.set("auditBatchPanel", createElementStub("auditBatchPanel", ["hidden"]));
  hAll.window.selectSidebarNav = (tab) => calls.nav.push(tab);

  await hAll.window.openAuditForDirectory("/tmp/link-proj");
  assert.deepEqual(calls.nav, ["audit"]);
  assert.equal(hAll.elements.get("auditDirInput").value, "/tmp/link-proj");

  await hAll.window.exportAuditReportAction("sarif", true);
  assert.deepEqual(calls.export, [{ dir: "/tmp/link-proj", format: "sarif", saveWithDialog: true }]);

  await hAll.window.runAuditRouterWrite(true);
  await hAll.window.runAuditRouterWrite(false);
  assert.deepEqual(calls.write, [
    { projectDir: "/tmp/link-proj", target: "cursor", dryRun: true },
    { projectDir: "/tmp/link-proj", target: "cursor", dryRun: false }
  ]);

  hAll.window.toggleAuditBatchPanel();
  hAll.window.updateBatchDirsInput("/tmp/p1\n/tmp/p2");
  await hAll.window.runBatchAudit();
  assert.deepEqual(calls.batch.map((arr) => Array.from(arr)), [["/tmp/p1", "/tmp/p2"]]);
  assert.ok(hAll.elements.get("auditBatchPanel").innerHTML.includes("/tmp/p2"));
}

console.log("web/audit-helpers: 16/16 checks passed");
