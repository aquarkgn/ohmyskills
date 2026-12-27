// v1 Contract Regression Tests (docs/CONTRACTS.md + schema constants + 8 MCP tools + CLI JSON shapes)
// Run: node --test tests/web/contracts.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");

const EXPECTED_MCP_TOOLS = [
  "audit_project_rules",
  "create_handoff",
  "doctor_summary",
  "export_project_rules",
  "get_skill_doc",
  "list_packs",
  "list_sources",
  "record_skill_usage",
  "route_skills",
  "routines_summary",
  "search_sessions"
];

test("docs/CONTRACTS.md matches frozen schema version constants", () => {
  const doc = fs.readFileSync(path.join(root, "docs/CONTRACTS.md"), "utf8");
  const scannerMod = fs.readFileSync(path.join(root, "src/crates/ohmyskills-core/src/scanner/mod.rs"), "utf8");
  const regMod = fs.readFileSync(path.join(root, "src/crates/ohmyskills-core/src/registry_source/mod.rs"), "utf8");
  const bundleMod = fs.readFileSync(path.join(root, "src/crates/ohmyskills-core/src/registry_source/bundle.rs"), "utf8");
  const teamPackMod = fs.readFileSync(path.join(root, "src/crates/ohmyskills-core/src/team_pack.rs"), "utf8");
  const handoffMod = fs.readFileSync(path.join(root, "src/crates/ohmyskills-core/src/handoff.rs"), "utf8");
  const routinesMod = fs.readFileSync(path.join(root, "src/crates/ohmyskills-core/src/routines.rs"), "utf8");

  assert.match(scannerMod, /pub const SCAN_CACHE_SCHEMA_VERSION: u32 = 4;/);
  assert.match(regMod, /pub const SOURCES_SCHEMA_VERSION: u32 = 1;/);
  assert.match(regMod, /pub const LOCKFILE_SCHEMA_VERSION: u32 = 1;/);
  assert.match(bundleMod, /pub const SKILL_BUNDLE_SCHEMA_VERSION: u32 = 1;/);
  assert.match(teamPackMod, /pub const TEAM_PACK_SCHEMA_VERSION: u32 = 1;/);
  assert.match(handoffMod, /pub const HANDOFF_SCHEMA_VERSION: u32 = 1;/);
  assert.match(routinesMod, /pub const ROUTINES_SCHEMA_VERSION: u32 = 1;/);

  for (const token of [
    "SCAN_CACHE_SCHEMA_VERSION = 4",
    "SOURCES_SCHEMA_VERSION = 1",
    "LOCKFILE_SCHEMA_VERSION = 1",
    "SKILL_BUNDLE_SCHEMA_VERSION = 1",
    "TEAM_PACK_SCHEMA_VERSION = 1",
    "HANDOFF_SCHEMA_VERSION = 1",
    "ROUTINES_SCHEMA_VERSION = 1",
    "2024-11-05",
    ...EXPECTED_MCP_TOOLS
  ]) {
    assert.ok(doc.includes(token), `docs/CONTRACTS.md missing '${token}'`);
  }
});

test("mcp.rs tool definitions match the frozen 8 v1 tools + 3 additive workflow tools", () => {
  const mcpSrc = fs.readFileSync(path.join(root, "src/crates/ohmyskills-cli/src/mcp.rs"), "utf8");
  const start = mcpSrc.indexOf("fn tool_definitions()");
  const end = mcpSrc.indexOf("fn call_tool(");
  assert.ok(start > 0 && end > start);
  const defsBlock = mcpSrc.slice(start, end);
  const names = [...defsBlock.matchAll(/"name":\s*"([^"]+)"/g)]
    .map((m) => m[1])
    .filter((n) => n !== "name" && n !== "dir" && n !== "query" && n !== "target")
    .sort();
  // Filter to top-level tool names declared in EXPECTED_MCP_TOOLS / tool object headers
  const topLevelNames = [...defsBlock.matchAll(/\{\s*"name":\s*"([a-z_]+)",\s*"description":/g)]
    .map((m) => m[1])
    .sort();
  assert.deepEqual(topLevelNames, EXPECTED_MCP_TOOLS);
  assert.ok(names.length >= EXPECTED_MCP_TOOLS.length);
});

test("real CLI JSON outputs satisfy frozen v1 contracts", (t) => {
  const candidates = [
    process.env.OHMYSKILLS_TEST_BIN,
    path.join(root, "target/release/ohmyskills"),
    path.join(root, "target/debug/ohmyskills")
  ].filter(Boolean);
  const existing = candidates.filter((p) => fs.existsSync(p));
  if (existing.length === 0) {
    t.skip("No compiled ohmyskills binary available");
    return;
  }
  existing.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  const bin = existing[0];

  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "oms-contract-"));
  try {
    const env = { ...process.env, HOME: tmpHome, OHMYSKILLS_NO_TELEMETRY: "1" };
    const status = JSON.parse(execFileSync(bin, ["source", "status", "--json"], { env, encoding: "utf8" }));
    for (const k of ["sources", "drift", "conflicts"]) {
      assert.ok(Array.isArray(status[k]), `source status --json missing array field '${k}'`);
    }
    const upgrades = JSON.parse(execFileSync(bin, ["source", "upgrade", "--dry-run", "--json"], { env, encoding: "utf8" }));
    assert.ok(Array.isArray(upgrades), "source upgrade --dry-run --json must return an array");

    const fixtures = path.join(root, "tests/fixtures/rules");
    const audit = JSON.parse(execFileSync(bin, ["audit", fixtures, "--format", "json"], { env, encoding: "utf8" }));
    assert.ok(audit && typeof audit.directory === "string" && audit.report && Array.isArray(audit.report.issues));
    assert.ok(Array.isArray(audit.skills), "audit --format json must include skills array");
    for (const k of ["health_score", "total_skills", "total_tokens", "always_apply_tokens", "estimated_savings"]) {
      assert.ok(k in audit.report, `audit --format json report missing '${k}'`);
    }

    const routines = JSON.parse(execFileSync(bin, ["routines", "--dir", fixtures, "--json"], { env, encoding: "utf8" }));
    assert.equal(routines.schema_version, 1);
    assert.equal(routines.read_only, true);
    assert.ok(Array.isArray(routines.checks));
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});
