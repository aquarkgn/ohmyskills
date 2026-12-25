#!/usr/bin/env node
// Validate SSOT data/editors.json and primary-key subset parity with web/shared/editors.js.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const editorsJsonPath = path.join(ROOT, "data", "editors.json");
const editorsJsPath = path.join(ROOT, "web", "shared", "editors.js");

const raw = JSON.parse(fs.readFileSync(editorsJsonPath, "utf8"));
const editorsMod = require(editorsJsPath);

if (!Array.isArray(raw.editors) || raw.editors.length === 0) {
  throw new Error("invalid data/editors.json: editors must be a non-empty array");
}

const ids = new Set();
const aliasOwner = new Map();

for (const e of raw.editors) {
  if (!e || !e.id || !e.vendor || !e.region || !e.sync_mode) {
    throw new Error("invalid editor entry: " + JSON.stringify(e));
  }
  if (ids.has(e.id)) {
    throw new Error("duplicate editor id: " + e.id);
  }
  ids.add(e.id);
  for (const alias of e.aliases || []) {
    if (aliasOwner.has(alias)) {
      throw new Error(`duplicate alias "${alias}" across ${aliasOwner.get(alias)} and ${e.id}`);
    }
    aliasOwner.set(alias, e.id);
  }
}

const registry = editorsMod && editorsMod.EDITORS_REGISTRY;
if (!registry || typeof registry !== "object") {
  throw new Error("invalid web/shared/editors.js: missing EDITORS_REGISTRY");
}

// Keep subset parity: editors.js intentionally includes extra UI/display keys (e.g. relay, vscode, mcp).
const missingInJs = [...ids].filter((id) => !Object.prototype.hasOwnProperty.call(registry, id));
if (missingInJs.length > 0) {
  throw new Error("editors.json IDs missing as primary keys in web/shared/editors.js: " + missingInJs.join(", "));
}

console.log(
  `validated data/editors.json: ${ids.size} editors, ${aliasOwner.size} unique aliases, 100% primary-key parity with editors.js`
);
