// Browser scheduling races are deterministic here. Real touch events and keyboard
// playthroughs use the built game in scripts/playthrough.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { start } from "../src/game/engine.ts";

const classes = new Set();
const root = {
  classList: {
    toggle(name, on) {
      if (on) classes.add(name);
      else classes.delete(name);
    },
    contains: (name) => classes.has(name),
  },
};
globalThis.document = { documentElement: root };
const { display, rotated } = await import("../src/ui/display.ts");
const { controls } = await import("../src/controls.ts");

function screen() {
  classes.clear();
  const orientation = new EventTarget();
  const requests = [];
  const locks = [];
  const unlocked = [];
  let exited = 0;
  globalThis.window = Object.assign(new EventTarget(), { screen: { orientation } });
  globalThis.innerHeight = 844;
  globalThis.innerWidth = 390;
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.document = Object.assign(new EventTarget(), {
    defaultView: window,
    documentElement: root,
    fullscreenEnabled: true,
    fullscreenElement: null,
    async exitFullscreen() {
      exited++;
      this.fullscreenElement = null;
    },
    querySelectorAll: () => [],
  });
  root.requestFullscreen = async (opts) => {
    requests.push(opts);
    document.fullscreenElement = root;
  };
  orientation.lock = async (direction) => {
    locks.push(direction);
  };
  orientation.unlock = () => unlocked.push(true);
  const app = display(() => {});
  return { app, orientation, requests, locks, unlocked, exited: () => exited };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("landscape requests fullscreen on entry and releases both on leaving", async () => {
  const { app, requests, locks, unlocked, exited } = screen();
  app.enter();
  await settle();
  assert.equal(requests.length, 1);
  assert.deepEqual(locks, ["landscape"]);
  assert(app.waiting());
  globalThis.innerWidth = 844;
  globalThis.innerHeight = 390;
  window.dispatchEvent(new Event("resize"));
  assert(!app.waiting());
  assert(!rotated());
  app.leave();
  assert.equal(unlocked.length, 1);
  assert.equal(exited(), 1);
});

test("blocked platform APIs allow sideways controls and restore portrait on exit", async () => {
  const { app, orientation, exited } = screen();
  root.requestFullscreen = async () => {
    throw Error("denied");
  };
  orientation.lock = async () => {
    throw Error("unavailable");
  };
  app.enter();
  await settle();
  assert(app.waiting());
  app.sideways();
  assert(rotated());
  assert(!app.waiting());
  app.leave();
  assert(!rotated());
  assert.equal(exited(), 0);
});

test("a late fullscreen grant cannot strand a player who backed out of the rotation screen", async () => {
  const { app, locks, exited } = screen();
  let grant;
  root.requestFullscreen = () =>
    new Promise((resolve) => {
      grant = () => {
        document.fullscreenElement = root;
        resolve();
      };
    });
  app.enter();
  app.leave();
  grant();
  await settle();
  assert.equal(document.fullscreenElement, null);
  assert.equal(exited(), 1);
  assert.equal(locks.length, 0);
  assert(!app.waiting());
});

test("leaving does not exit fullscreen owned by the host", async () => {
  const { app, requests, exited } = screen();
  const host = {};
  document.fullscreenElement = host;
  app.enter();
  await settle();
  app.leave();
  assert.equal(requests.length, 0);
  assert.equal(exited(), 0);
  assert.equal(document.fullscreenElement, host);
});

test("a late pointer lock releases when paused or examining the patient", () => {
  screen();
  const r = start("arrest", "practice");
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: document,
    style: {},
    hasPointerCapture() {
      return false;
    },
  });
  let active = false,
    pauses = 0,
    releases = 0;
  document.exitPointerLock = () => {
    releases++;
    document.pointerLockElement = null;
  };
  controls(canvas, {
    run: () => r,
    active: () => active,
    settings: { sensitivity: 1 },
    pause: () => {
      pauses++;
    },
  });
  for (const stage of ["down", "check"]) {
    r.stage = stage;
    active = stage === "check";
    document.pointerLockElement = canvas;
    document.dispatchEvent(new Event("pointerlockchange"));
    assert.equal(document.pointerLockElement, null);
    document.dispatchEvent(new Event("pointerlockchange"));
  }
  assert.equal(releases, 2);
  assert.equal(pauses, 0);
});
