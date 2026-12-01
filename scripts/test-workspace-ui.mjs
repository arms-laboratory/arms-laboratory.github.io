import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
// Run the shipped help handlers against mouse, keyboard and touch events.
class El {
  constructor(id = "") {
    this.id = id;
    this.attrs = {};
    this.handlers = {};
    this.style = {};
    this.hidden = false;
    this.parent = null;
  }
  addEventListener(type, fn) {
    (this.handlers[type] ||= []).push(fn);
  }
  emit(type, event = {}) {
    for (const fn of this.handlers[type] || []) fn(event);
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  closest() {
    return this.row || null;
  }
  contains(el) {
    for (let n = el; n; n = n.parent) if (n === this) return true;
    return false;
  }
  querySelector(selector) {
    return this.select?.[selector] || null;
  }
  getBoundingClientRect() {
    return (
      this.rect || { top: 100, bottom: 126, right: 380, width: 26, height: 26 }
    );
  }
}
function makeHelp(id) {
  const row = new El(),
    host = new El(),
    button = new El(),
    bubble = new El(id),
    input = new El();
  host.parent = row;
  button.parent = host;
  bubble.parent = host;
  input.parent = row;
  host.row = row;
  host.select = { ".help-trigger": button, ".help-bubble": bubble };
  row.select = { "input,select": input };
  bubble.hidden = true;
  bubble.rect = { width: 330, height: 180 };
  input.checked = true;
  return { row, host, button, bubble, input };
}
const a = makeHelp("a"),
  b = makeHelp("b"),
  doc = new El(),
  win = new El();
doc.activeElement = null;
doc.querySelectorAll = () => [a.host, b.host];
const timers = new Map();
let tid = 0,
  now = 0;
function advance(ms) {
  const end = now + ms;
  while (true) {
    const next = [...timers.entries()]
      .filter(([, t]) => t.at <= end)
      .sort((a, b) => a[1].at - b[1].at)[0];
    if (!next) break;
    now = next[1].at;
    timers.delete(next[0]);
    next[1].fn();
  }
  now = end;
}
const context = {
  document: doc,
  window: win,
  innerWidth: 390,
  innerHeight: 700,
  setTimeout(fn, delay) {
    timers.set(++tid, { fn, at: now + delay });
    return tid;
  },
  clearTimeout(id) {
    timers.delete(id);
  },
};
vm.createContext(context);
const helpJs = fs
  .readFileSync(
    new URL("../public/aems/cnc-training/src/workspace-ui.js", import.meta.url),
    "utf8",
  )
  .split("/* Contextual help")[1];
vm.runInContext("/* Contextual help" + helpJs, context);
function assertOpen(item) {
  assert.equal(item.bubble.hidden, false);
  assert.equal(item.button.attrs["aria-expanded"], "true");
  assert.ok(parseFloat(item.bubble.style.left) >= 12);
  assert.ok(parseFloat(item.bubble.style.left) + 330 <= 390 - 12);
  assert.ok(parseFloat(item.bubble.style.top) >= 12);
}
// Hovering a row, its label, or an input must never reveal help.
a.row.emit("pointerenter", { pointerType: "mouse" });
doc.activeElement = a.input;
a.row.emit("focusin");
a.input.emit("focus");
advance(1000);
assert.equal(a.bubble.hidden, true);
assert.equal(a.input.attrs["aria-describedby"], undefined);
doc.activeElement = null;
// The actual icon waits a full 450ms; a quick pass cancels its pending popup.
a.button.emit("pointerenter", { pointerType: "mouse" });
advance(449);
assert.equal(a.bubble.hidden, true);
advance(1);
assertOpen(a);
a.button.emit("pointerleave");
advance(160);
assert.equal(a.bubble.hidden, true);
a.button.emit("pointerenter", { pointerType: "mouse" });
advance(200);
a.button.emit("pointerleave");
advance(1000);
assert.equal(a.bubble.hidden, true);
// Moving from icon to bubble keeps readable help open without a new popup.
a.button.emit("pointerenter", { pointerType: "mouse" });
advance(450);
assertOpen(a);
a.button.emit("pointerleave");
advance(60);
a.bubble.emit("pointerenter");
advance(500);
assertOpen(a);
a.bubble.emit("pointerleave");
advance(160);
assert.equal(a.bubble.hidden, true);
// Escape also cancels a popup that has not appeared yet.
a.button.emit("pointerenter", { pointerType: "mouse" });
advance(200);
doc.emit("keydown", { key: "Escape" });
advance(1000);
assert.equal(a.bubble.hidden, true);
// Keyboard accessibility belongs to the help icon, rather than the checkbox.
doc.activeElement = a.button;
a.button.emit("focus");
assertOpen(a);
doc.emit("keydown", { key: "Escape" });
assert.equal(a.bubble.hidden, true);
doc.activeElement = null;
a.button.emit("blur", { relatedTarget: null });
// Touch never creates a hover popup; an explicit tap opens it immediately.
a.button.emit("pointerenter", { pointerType: "touch" });
advance(1000);
assert.equal(a.bubble.hidden, true);
a.button.emit("click");
assertOpen(a);
assert.equal(a.input.checked, true);
a.button.emit("click");
assert.equal(a.bubble.hidden, true);
assert.equal(a.input.checked, true);
a.button.emit("click");
assertOpen(a);
doc.emit("pointerdown", { target: new El() });
assert.equal(a.bubble.hidden, true);
// Only one explanation remains open, positioned inside the narrow viewport.
a.button.emit("pointerenter", { pointerType: "mouse" });
advance(450);
assertOpen(a);
a.button.emit("pointerleave");
b.button.emit("pointerenter", { pointerType: "mouse" });
advance(450);
assert.equal(a.bubble.hidden, true);
assertOpen(b);
console.log(
  "Passed: icon-only hover; 450ms delay; canceled quick passes; hoverable help; keyboard/tap access; Escape/outside dismissal; unchanged checkboxes.",
);
