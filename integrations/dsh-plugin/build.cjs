#!/usr/bin/env node
// Bundles the panel source + dataset into an installable DSH plugin directory.
//
//   integrations/dsh-plugin/src/       panel source, session guard, manifest template
//   integrations/dsh-plugin/stage1/    embedded OhMySkills snapshot (data.js)
//   integrations/dsh-plugin/reference/ the pre-refactor prompt-peek plugin (rollback)
//   integrations/dsh-plugin/docs/      rendered preview screenshots
//
// Usage:  node integrations/dsh-plugin/build.cjs
//      -> integrations/dsh-plugin/build/  ({package.json, cordis.patch.yml, lib/*, icon.svg})
//
// Then install with: bash scripts/install-dsh-plugin.sh
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const repo = path.resolve(root, "..", "..");
const out = path.join(root, "build");
const lib = path.join(out, "lib");

// Single source of truth for the version: the repo-root VERSION file.
const version = fs.readFileSync(path.join(repo, "VERSION"), "utf8").trim();

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(lib, { recursive: true });

const data = fs.readFileSync(path.join(root, "stage1", "data.js"), "utf8").trim();
const guard = fs.readFileSync(path.join(root, "src", "session-guard.js"), "utf8");
const client = fs.readFileSync(path.join(root, "src", "client.js"), "utf8");

// Host entry: the feature is browser presentation only, so the Host row is inert.
fs.copyFileSync(path.join(root, "src", "index.js"), path.join(lib, "index.js"));

const bundled = [
  data,
  "// ---- carrier session guard (runs before registration) ----",
  guard,
  "// ---- panel implementation ----",
  client,
  ""
].join("\n");
fs.writeFileSync(path.join(lib, "client.js"), bundled);

fs.copyFileSync(path.join(root, "src", "cordis.patch.yml"), path.join(out, "cordis.patch.yml"));
fs.copyFileSync(path.join(root, "src", "icon.svg"), path.join(out, "icon.svg"));
fs.copyFileSync(path.join(root, "README.md"), path.join(out, "README.md"));

const manifest = JSON.parse(fs.readFileSync(path.join(root, "src", "package.json"), "utf8"));
manifest.version = version;
fs.writeFileSync(path.join(out, "package.json"), JSON.stringify(manifest, null, 2) + "\n");

const kb = (Buffer.byteLength(bundled) / 1024).toFixed(1);
console.log(`built dsh-plugin v${version} -> ${path.relative(repo, out)}/ (lib/client.js ${kb} KB)`);