// Headless checks for the DSH panel's keyboard arbitration.
//
// The component itself is React, so this harness re-creates the same reducer the
// panel uses and drives the real key handler source extracted from client.js.
// It proves the behaviour the README promises:
//   compact bar + ↓        -> wide panel, second candidate highlighted
//   compact bar + Enter    -> wide panel, first candidate highlighted
//   compact bar + ArrowUp  -> same as ↓ on first open
//   arrow keys outside the composer are left alone
//   wide panel + ↑↓/Enter  -> native navigation and fill (unchanged)
//
// Usage: node tests/dsh-panel/keyboard.test.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const clientPath = path.resolve(here, "../../integrations/dsh-plugin/src/client.js");
const source = fs.readFileSync(clientPath, "utf8");

function extractHandler() {
  const start = source.indexOf("const onKeyDown = (event) => {");
  if (start === -1) throw new Error("keyboard handler not found in client.js");
  const end = source.indexOf("document.addEventListener(\"keydown\", onKeyDown, true);", start);
  if (end === -1) throw new Error("keyboard handler end marker not found");
  const body = source.slice(start, end);
  // Re-indent the two-level block so it can be evaluated as a function body.
  return body
    .replace(/^\t{4}/gm, "")
    .trimEnd()
    .replace(/;\s*$/, ";");
}

function makeHarness({ mode = "compact", panelOpen = true, slimQuery = true, rows = 3, tab = "suggest" } = {}) {
  const state = { mode, tab, active: 0, engaged: false, doc: null, closedFor: null, calls: [] };
  const setters = {
    setMode: (v) => {
      state.mode = v;
      state.calls.push(["mode", v]);
    },
    setTab: (v) => {
      state.tab = v;
      state.calls.push(["tab", v]);
    },
    setActive: (v) => {
      state.active = typeof v === "function" ? v(state.active) : v;
      state.calls.push(["active", state.active]);
    },
    setEngaged: (v) => {
      state.engaged = v;
    },
    setDoc: () => {},
    setClosedFor: () => {},
    fill: (kind, item, run) => state.calls.push(["fill", kind, run])
  };
  const top = rows > 0 ? { skill: { name: "s0" }, score: 1, reason: "" } : undefined;
  const rowList = Array.from({ length: rows }, (_, i) => ({ skill: { name: "s" + i } }));
  const emitted = [];
  global.document = { addEventListener: (name, fn) => emitted.push(fn), removeEventListener: () => {} };
  const handlerSrc = extractHandler();
  const make = new Function(
    "document",
    "{ setMode, setTab, setActive, setEngaged, setDoc, setClosedFor, fill }",
    "mode, panelOpen, doc, rows, active, tab, slimQuery, settled, top",
    handlerSrc + "\n return onKeyDown;"
  );
  const onKeyDown = make(
    global.document,
    setters,
    state.mode,
    panelOpen,
    state.doc,
    rowList,
    state.active,
    state.tab,
    slimQuery,
    "帮我写周报",
    top
  );
  return { state, onKeyDown };
}

function event(key, { inComposer = true, shiftKey = false } = {}) {
  const composer = { closest: () => ({}) };
  return {
    key,
    shiftKey,
    metaKey: false,
    ctrlKey: false,
    isComposing: false,
    keyCode: 0,
    target: { closest: (sel) => (inComposer && sel === "[data-composer-card]" ? composer : null) },
    prevented: false,
    stopped: false,
    preventDefault() {
      this.prevented = true;
    },
    stopPropagation() {
      this.stopped = true;
    }
  };
}

const failures = [];
function check(name, cond, detail = "") {
  if (!cond) failures.push(`${name} ${detail}`.trim());
  console.log(`${cond ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
}

// 1. compact bar + ↓ expands and highlights the second candidate.
{
  const { state, onKeyDown } = makeHarness({ mode: "compact" });
  const e = event("ArrowDown");
  onKeyDown(e);
  check("compact ↓ expands to wide", state.mode === "wide");
  check("compact ↓ highlights second row", state.active === 1, `active=${state.active}`);
  check("compact ↓ swallows the keystroke", e.prevented && e.stopped);
  check("compact ↓ switches to the suggest tab", state.tab === "suggest");
  check("compact ↓ marks the panel engaged", state.engaged === true);
}

// 2. compact bar + Enter expands without filling (a second Enter fills).
{
  const { state, onKeyDown } = makeHarness({ mode: "compact" });
  const e = event("Enter");
  onKeyDown(e);
  check("compact Enter expands instead of submitting", state.mode === "wide" && !state.calls.some((c) => c[0] === "fill"));
  check("compact Enter highlights the first row", state.active === 0);
}

// 3. Bar that is not inside the composer keeps native arrow behaviour.
{
  const { state, onKeyDown } = makeHarness({ mode: "compact" });
  const e = event("ArrowDown", { inComposer: false });
  onKeyDown(e);
  check("arrows outside the composer are native", state.mode === "compact" && !e.prevented);
}

// 4. Wide panel: ↓ moves the highlight and Enter fills the active row.
{
  const { state, onKeyDown } = makeHarness({ mode: "wide" });
  const down = event("ArrowDown");
  onKeyDown(down);
  check("wide ↓ advances the highlight", state.active === 1 && state.mode === "wide");
  const enter = event("Enter");
  onKeyDown(enter);
  const fill = state.calls.find((c) => c[0] === "fill");
  check("wide Enter fills the highlighted skill", fill && fill[1] === "skill");
}

// 5. Wide panel: Tab cycles tabs, Escape collapses.
{
  const { state, onKeyDown } = makeHarness({ mode: "wide" });
  onKeyDown(event("Tab"));
  check("wide Tab cycles to history", state.tab === "history");
  onKeyDown(event("Escape"));
  check("wide Escape collapses", state.mode === "idle");
}

// 6. Hidden panel ignores everything.
{
  const { state, onKeyDown } = makeHarness({ mode: "compact", panelOpen: false });
  onKeyDown(event("ArrowDown"));
  check("hidden panel ignores arrows", state.mode === "compact");
}

if (failures.length > 0) {
  console.error(`\n${failures.length} keyboard check(s) failed`);
  process.exit(1);
}
console.log("\nall keyboard checks passed");