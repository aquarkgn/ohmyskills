import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const extRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(extRoot, "../..");

const cli = require(path.join(extRoot, "out/cli.js"));
const diagnostics = require(path.join(extRoot, "out/diagnostics.js"));

test("isRuleFilePath recognizes AI rule files and ignores unrelated sources", () => {
  assert.equal(diagnostics.isRuleFilePath("/repo/SKILL.md"), true);
  assert.equal(diagnostics.isRuleFilePath("/repo/.cursor/rules/api.mdc"), true);
  assert.equal(diagnostics.isRuleFilePath("/repo/AGENTS.md"), true);
  assert.equal(diagnostics.isRuleFilePath("/repo/CLAUDE.md"), true);
  assert.equal(diagnostics.isRuleFilePath("/repo/.cursorrules"), true);
  assert.equal(diagnostics.isRuleFilePath("/repo/src/index.ts"), false);
  assert.equal(diagnostics.isRuleFilePath("/repo/README.md"), false);
});

test("mapAuditToDiagnosticData maps all 8 canonical rule codes and SOURCE_LOCK_DRIFT", () => {
  const expectedCodes = [
    ["DUPLICATE_NAME", "error"],
    ["MISSING_DESCRIPTION", "error"],
    ["ALWAYS_APPLY_BLOAT", "warning"],
    ["FRONTMATTER_INVALID", "error"],
    ["EMPTY_BODY", "warning"],
    ["DEAD_PATH_REF", "warning"],
    ["GLOB_CONFLICT", "warning"],
    ["PROMPT_INJECTION_RISK", "error"],
    ["SOURCE_LOCK_DRIFT", "warning"],
  ];
  const issues = expectedCodes.map(([code], idx) => ({
    level: "",
    code,
    skill_id: `s-${idx}`,
    skill_name: `skill-${idx}`,
    message: `msg-${code}`,
    fix: `fix-${code}`,
    path: `.cursor/rules/r${idx}.mdc`,
    line: idx + 2,
  }));
  const mapped = diagnostics.mapAuditToDiagnosticData({ issues }, "/ws");
  assert.equal(mapped.length, expectedCodes.length);
  for (let i = 0; i < expectedCodes.length; i++) {
    const [code, sev] = expectedCodes[i];
    assert.equal(mapped[i].code, code);
    assert.equal(mapped[i].severity, sev);
    assert.equal(mapped[i].line, i + 1); // 0-based
    assert.equal(mapped[i].filePath, path.join("/ws", `.cursor/rules/r${i}.mdc`));
    assert.ok(mapped[i].message.includes(`fix-${code}`));
  }
});

test("findOhMySkillsBinary resolves configured path and returns null when missing", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "oms-ext-bin-"));
  try {
    assert.equal(cli.findOhMySkillsBinary("", { PATH: tmpDir }, tmpDir), null);
    const fakeExe = path.join(tmpDir, process.platform === "win32" ? "ohmyskills.exe" : "ohmyskills");
    fs.writeFileSync(fakeExe, "#!/bin/sh\necho ok\n", { mode: 0o755 });
    assert.equal(cli.findOhMySkillsBinary(fakeExe, { PATH: "" }, tmpDir), fakeExe);
    assert.equal(cli.findOhMySkillsBinary("", { PATH: tmpDir }, "/nonexistent"), fakeExe);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("sidebar HTML enforces strict CSP with zero inline event handlers", () => {
  const src = fs.readFileSync(path.join(extRoot, "src/extension.ts"), "utf8");
  assert.ok(src.includes("script-src-attr 'none'"), "missing script-src-attr 'none'");
  assert.ok(!/\son[a-z]+=/i.test(src), "inline event handler detected in extension.ts");
});

test("real CLI integration: runAuditJson on tests/fixtures/rules and runSourceListJson", async (t) => {
  const envBin = process.env.OHMYSKILLS_TEST_BIN;
  const candidates = [
    envBin,
    path.join(repoRoot, "target/release/ohmyskills"),
    path.join(repoRoot, "target/debug/ohmyskills"),
  ].filter(Boolean);
  const realBin = candidates.find((p) => fs.existsSync(p));
  if (!realBin) {
    t.skip("No compiled ohmyskills binary available; set OHMYSKILLS_TEST_BIN to enable.");
    return;
  }

  const fixturesDir = path.join(repoRoot, "tests/fixtures/rules");
  const audit = await cli.runAuditJson(fixturesDir, { binaryPath: realBin });
  assert.equal(audit.directory, fixturesDir);
  assert.ok(audit.report && typeof audit.report.health_score === "string");
  assert.ok(Array.isArray(audit.report.issues));
  assert.ok(Array.isArray(audit.skills));

  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "oms-ext-home-"));
  try {
    const sources = await cli.runSourceListJson({
      binaryPath: realBin,
      env: { ...process.env, HOME: tmpHome, USERPROFILE: tmpHome },
    });
    assert.ok(Array.isArray(sources.sources));
    assert.ok(Array.isArray(sources.drift));
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});
