// Browser-like history navigation & shortcut classification tests
// Run: node --test tests/web/navigation-history.test.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const require = createRequire(import.meta.url);
const {
  createHistoryStack,
  classifyNavEvent,
  isEditableTarget,
  hasBlockingModalOpen
} = require(path.join(root, "web/shared/views/navigation.js"));

// 1. Push, dedup, back, forward, scrollTop preservation, forward truncation
{
  const stack = createHistoryStack({ maxEntries: 4 });
  assert.equal(stack.canBack(), false);
  assert.equal(stack.canForward(), false);

  assert.equal(stack.push({ tab: "dashboard" }, 0), true);
  assert.equal(stack.push({ tab: "dashboard" }, 50), false); // dedup
  assert.equal(stack.push({ tab: "skills" }, 120), true);
  assert.equal(stack.push({ tab: "sessions" }, 240), true);
  assert.equal(stack.push({ tab: "sessions", sessionId: "s-1", label: "Chat 1", sessionOptions: { highlightQuery: "v0.6" } }, 360), true);

  assert.equal(stack.canBack(), true);
  assert.equal(stack.canForward(), false);

  const b1 = stack.back(500);
  assert.equal(b1.tab, "sessions");
  assert.equal(b1.sessionId, "");
  assert.equal(b1.scrollTop, 360);
  assert.equal(stack.canForward(), true);

  const b2 = stack.back(300);
  assert.equal(b2.tab, "skills");
  assert.equal(b2.scrollTop, 240);

  const f1 = stack.forward(80);
  assert.equal(f1.tab, "sessions");
  assert.equal(f1.scrollTop, 300);

  // Branching truncates forward stack
  assert.equal(stack.push({ tab: "scans", subTab: "rules" }, 40), true);
  assert.equal(stack.canForward(), false);
  assert.equal(stack.peekBack().tab, "sessions");

  // Max entries cap (4)
  stack.push({ tab: "audit" }, 10);
  stack.push({ tab: "faq" }, 20);
  assert.equal(stack.snapshot().length, 4);
  assert.equal(stack.snapshot().entries[0].tab, "sessions");
}

// 2. Shortcut classification & safety guards
{
  const normalTarget = { tagName: "DIV", isContentEditable: false, getAttribute: () => null, closest: () => null };
  const inputTarget = { tagName: "INPUT", isContentEditable: false, getAttribute: () => null, closest: () => null };
  const textareaTarget = { tagName: "TEXTAREA", isContentEditable: false, getAttribute: () => null, closest: () => null };
  const editableChild = { tagName: "SPAN", isContentEditable: false, getAttribute: () => null, closest: () => ({}) };

  assert.equal(isEditableTarget(normalTarget), false);
  assert.equal(isEditableTarget(inputTarget), true);
  assert.equal(isEditableTarget(textareaTarget), true);
  assert.equal(isEditableTarget(editableChild), true);

  // macOS Cmd+[ / Cmd+] / Cmd+Arrow
  assert.equal(classifyNavEvent({ type: "keydown", key: "[", metaKey: true, target: normalTarget }), "back");
  assert.equal(classifyNavEvent({ type: "keydown", key: "]", metaKey: true, target: normalTarget }), "forward");
  assert.equal(classifyNavEvent({ type: "keydown", key: "ArrowLeft", metaKey: true, target: normalTarget }), "back");
  assert.equal(classifyNavEvent({ type: "keydown", key: "ArrowRight", metaKey: true, target: normalTarget }), "forward");

  // Cross-platform Alt+Arrow / Ctrl+[ ]
  assert.equal(classifyNavEvent({ type: "keydown", key: "ArrowLeft", altKey: true, target: normalTarget }), "back");
  assert.equal(classifyNavEvent({ type: "keydown", key: "ArrowRight", altKey: true, target: normalTarget }), "forward");
  assert.equal(classifyNavEvent({ type: "keydown", key: "[", ctrlKey: true, target: normalTarget }), "back");
  assert.equal(classifyNavEvent({ type: "keydown", key: "]", ctrlKey: true, target: normalTarget }), "forward");

  // Ignored inside editable controls
  assert.equal(classifyNavEvent({ type: "keydown", key: "ArrowLeft", metaKey: true, target: inputTarget }), null);
  assert.equal(classifyNavEvent({ type: "keydown", key: "ArrowLeft", altKey: true, target: textareaTarget }), null);
  assert.equal(classifyNavEvent({ type: "keydown", key: "[", metaKey: true, target: editableChild }), null);

  // Ignored when shiftKey or blocking modal open
  assert.equal(classifyNavEvent({ type: "keydown", key: "ArrowLeft", metaKey: true, shiftKey: true, target: normalTarget }), null);
  assert.equal(classifyNavEvent({ type: "keydown", key: "[", metaKey: true, target: normalTarget }, { modalOpen: true }), null);

  // Mouse side buttons
  assert.equal(classifyNavEvent({ type: "mouseup", button: 3, target: normalTarget }), "back");
  assert.equal(classifyNavEvent({ type: "mouseup", button: 4, target: normalTarget }), "forward");
  assert.equal(classifyNavEvent({ type: "auxclick", button: 3, target: normalTarget }), "back");
  assert.equal(classifyNavEvent({ type: "mouseup", button: 3, target: normalTarget }, { modalOpen: true }), null);
  assert.equal(classifyNavEvent({ type: "mouseup", button: 0, target: normalTarget }), null);

  // Blocking modal detection
  const closedDoc = {
    getElementById: () => ({ classList: { contains: (c) => c === "hidden" } })
  };
  const openSpotlightDoc = {
    getElementById: (id) => id === "spotlightSearchModal"
      ? { classList: { contains: () => false } }
      : { classList: { contains: (c) => c === "hidden" } }
  };
  const openDrawerDoc = {
    getElementById: (id) => id === "skillPopover"
      ? { classList: { contains: (c) => c === "active" } }
      : { classList: { contains: (c) => c === "hidden" } }
  };
  assert.equal(hasBlockingModalOpen(closedDoc), false);
  assert.equal(hasBlockingModalOpen(openSpotlightDoc), true);
  assert.equal(hasBlockingModalOpen(openDrawerDoc), true);
}

console.log("web/navigation-history: history stack, shortcuts, guards, and side buttons passed");
