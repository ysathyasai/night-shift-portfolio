import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {runInNewContext} from "node:vm";

const source = readFileSync(new URL("../dist/garage-start.js", import.meta.url), "utf8");
const harnessSource = source.replace(/import\("\.\/world\.mjs[^"]*"\)/, "loadWorld()");
assert.notEqual(harnessSource, source, "capture the real dynamic import boundary");

function fixture({station = "home", reduced = false} = {}) {
  const window = new EventTarget();
  const elements = new Map();
  const marks = [];
  const timers = new Map();
  let timer = 0, loads = 0, observer, resolveWorld, rejectWorld;
  const document = {
    body: {dataset: {station}, classList: new Set()},
    getElementById: id => elements.get(id),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  document.body.classList.contains = document.body.classList.has;
  class Element extends EventTarget {
    dataset = {};
    attributes = new Map();
    hidden = true;
    setAttribute(name, value) { this.attributes.set(name, value); }
    getAttribute(name) { return this.attributes.get(name); }
    focus() { document.activeElement = this; }
    click() { this.dispatchEvent(new Event("click", {cancelable: true})); }
  }
  for (const id of ["start-driving", "garage-load-status", "arrival-film", "garage-signal-text",
    "arrival-skip", "orbit-reset", "tour-next", "race-load", "world-status"]) {
    elements.set(id, new Element());
  }
  const motion = Object.assign(new EventTarget(), {matches: reduced});
  runInNewContext(harnessSource, {
    document, window, Event, matchMedia: () => motion, performance: {mark: name => marks.push(name)},
    setTimeout: callback => { timers.set(++timer, callback); return timer; },
    clearTimeout: id => timers.delete(id),
    MutationObserver: class {
      constructor(callback) { observer = callback; }
      observe() {}
      disconnect() { observer = null; }
    },
    loadWorld: () => {
      loads++;
      return new Promise((resolve, reject) => { resolveWorld = resolve; rejectWorld = reject; });
    },
  });
  return {
    window, marks, motion, element: id => elements.get(id), loads: () => loads,
    go(next) { document.body.dataset.station = next; window.dispatchEvent(new Event("stationchange")); },
    async ready() {
      document.body.classList.add("world-ready");
      observer?.();
      resolveWorld?.();
      await new Promise(resolve => setImmediate(resolve));
    },
    async fail() { rejectWorld?.(Error("no 3D")); await new Promise(resolve => setImmediate(resolve)); },
  };
}

test("visiting home and the workbench does not import Three.js", () => {
  const f = fixture();
  f.go("projects");
  f.go("home");
  assert.equal(f.loads(), 0);
  assert.deepEqual(f.marks, ["nightshift:projects-usable"]);
});

test("a cold start responds immediately and enters driving once the world is ready", async () => {
  const f = fixture();
  const film = f.element("arrival-film");
  f.element("start-driving").click();
  f.element("start-driving").click();
  assert.equal(film.hidden, false);
  assert.equal(film.dataset.phase, "loading");
  assert.equal(f.loads(), 1);
  assert.ok(!f.marks.includes("nightshift:drive-usable"));
  await f.ready();
  assert.equal(film.dataset.phase, "ready");
  assert.equal(f.marks.filter(mark => mark === "nightshift:drive-usable").length, 1);
});

test("leaving during startup cancels driving but preserves the loaded engine", async () => {
  const f = fixture();
  f.element("start-driving").click();
  f.go("projects");
  await f.ready();
  assert.equal(f.element("arrival-film").hidden, true);
  assert.ok(!f.marks.includes("nightshift:drive-usable"));
  f.go("home");
  f.element("start-driving").click();
  await f.ready();
  assert.equal(f.loads(), 1);
  assert.ok(f.marks.includes("nightshift:drive-usable"));
});

test("skip and reduced motion suppress the animation without suppressing driving", async () => {
  for (const reduced of [false, true]) {
    const f = fixture({reduced});
    f.element("start-driving").click();
    if (!reduced) f.element("arrival-skip").click();
    await f.ready();
    assert.equal(f.element("arrival-film").hidden, true);
    assert.ok(f.marks.includes("nightshift:drive-usable"));
  }
});

test("failed launch clears the reveal and leaves directions to Projects", async () => {
  const f = fixture();
  f.element("start-driving").click();
  await f.fail();
  assert.equal(f.element("arrival-film").hidden, true);
  assert.match(f.element("garage-load-status").textContent, /can still view the projects/);
  assert.equal(f.element("start-driving").getAttribute("aria-busy"), "false");
});

test("a cold race page stays static until loading its courses is requested", async () => {
  const f = fixture({station: "lookout"});
  assert.equal(f.loads(), 0);
  f.element("race-load").click();
  assert.equal(f.loads(), 1);
  await f.ready();
  assert.equal(f.element("race-load").hidden, true);
  assert.ok(!f.marks.includes("nightshift:drive-usable"));
});
