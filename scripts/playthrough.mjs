// Browser-level input checks against either a Pages-style subpath or the
// standalone file. The only clock we control is requestAnimationFrame.
// No game state is accessed or changed through a testing API.
import { launchBrowser } from "./browser.mjs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { resolve, sep } from "node:path";
import { access } from "node:fs/promises";
import { isLanguage } from "../src/languages.ts";

const dir = fileURLToPath(new URL("../dist/", import.meta.url));
const touch = process.argv.includes("--touch");
const offline = process.argv.includes("--offline");
const noShock = process.argv.includes("--no-shock");
const language = process.argv.find((s) => s.startsWith("--lang="))?.slice(7);
if (language !== undefined) assert.ok(isLanguage(language), "Unknown --lang code");
const initial = language ?? (touch ? "hi" : "en");
const last = language ?? (touch ? "hi" : "bn");
const local = "https://game.test/Aatmanirbhar/";
const pageFile = new URL("../dist/Aatmanirbhar.html", import.meta.url);
await access(offline ? pageFile : new URL("../dist/index.html", import.meta.url));
const browser = await launchBrowser();
const failures = [];
try {
  if (touch && browser.browserType().name() !== "chromium")
    throw new Error("Use Chromium for --touch. The multi-touch sequence requires CDP.");
  const p = await browser.newPage({
    viewport: touch ? { width: 844, height: 390 } : { width: 1080, height: 660 },
    deviceScaleFactor: 0.4,
    hasTouch: touch,
    isMobile: touch,
  });
  p.setDefaultTimeout(180_000);
  p.on("pageerror", (e) => failures.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text().slice(0, 220));
  });
  await p.route(/^https?:/, async (route) => {
    const url = route.request().url();
    if (!offline && url.startsWith(local)) {
      const file = resolve(dir, decodeURIComponent(url.slice(local.length) || "index.html"));
      if (file.startsWith(resolve(dir) + sep)) return route.fulfill({ path: file });
    }
    failures.push("Unexpected request outside the game");
    await route.abort();
  });
  await p.addInitScript(
    ({ initial, noShock }) => {
      try {
        localStorage.setItem(
          "aatmanirbhar/1",
          JSON.stringify({ quality: "low", introduced: true, language: initial, arrestPlays: noShock ? 1 : 0 }),
        );
      } catch {}
      let id = 0,
        t = 1000;
      const next = new Map();
      window.requestAnimationFrame = (cb) => {
        next.set(++id, cb);
        return id;
      };
      window.cancelAnimationFrame = (id) => next.delete(id);
      window.tick = (ms) => {
        const n = Math.max(1, Math.ceil(ms / 165));
        for (let i = 0; i < n; i++) {
          t += ms / n;
          const pending = [...next.values()];
          next.clear();
          for (const cb of pending) cb(t);
        }
      };
      window.decoded = 0;
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        // Movement is a sprite sheet with an offset and duration. Count
        // only whole dialogue clips, never the earthquake or HVAC beds.
        if (this.buffer?.duration > 0 && this.buffer.duration < 11 && !this.loop && args.length < 2)
          window.decoded++;
        return play.apply(this, args);
      };
    },
    { initial, noShock },
  );
  await p.goto(offline ? pageFile.href : local);
  await p.waitForSelector("#start:enabled");
  assert.equal(await p.locator("html").getAttribute("lang"), initial);
  const tick = (ms) => p.evaluate((ms) => window.tick(ms), ms);
  const click = (sel) => (touch ? p.tap(sel, { force: true }) : p.click(sel, { force: true }));
  const act = (name) => click('[data-do="' + name + '"]');
  const visible = (sel) => p.locator(sel).isVisible();
  const stage = async (id) => {
    assert.equal(await p.locator("#hud").getAttribute("data-stage"), id);
    const unsafe = ["clear", "analyse", "shock"].includes(id);
    assert.equal(await p.locator("#task.clearance svg").isVisible(), unsafe);
    assert.equal(await p.locator("#shock span").isVisible(), id === "shock");
    if (id === "press" || id === "resume") assert(await p.locator("#btn-press span").isVisible());
  };
  const key = async (code, time = 60) => {
    await p.keyboard.press(code);
    await tick(time);
  };
  const hold = async (code, time) => {
    await p.keyboard.down(code);
    await tick(time);
    await p.keyboard.up(code);
    await tick(50);
  };
  const start = async () => {
    await click("#start");
    await tick(1);
    await tick(130);
  };
  const done = async () => {
    for (let n = 0; n < 10 && !(await visible(".result")); n++) await tick(1000);
    assert(await visible(".result .metrics"), "Expected a completed drill");
    await click("summary");
    assert(await visible(".timeline"));
    await act("home");
    await tick(1);
  };
  await tick(30);
  if (touch) {
    const cdp = await p.context().newCDPSession(p);
    const pointer = (type, ...touchPoints) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const centre = async (sel, id) => {
      const b = await p.locator(sel).boundingBox();
      assert(b, "Missing touch control " + sel);
      return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const move = async (ms) => {
      const thumb = await centre("#stick", 1);
      await pointer("touchStart", thumb);
      await pointer("touchMove", { ...thumb, y: thumb.y - 60 });
      await tick(ms);
      await pointer("touchEnd");
      await tick(40);
    };
    await start();
    await tick(3600);
    await stage("shake");
    assert(await visible("#stick"));
    await click("#btn-crouch");
    await tick(320);
    await move(2250);
    const grip = await centre("#btn-use", 2);
    await pointer("touchStart", grip);
    await pointer("touchCancel");
    await tick(120);
    await tick(100);
    assert(!(await visible(".hud.touching")), "Cancelled input started a grip");
    assert(!(await visible(".hud.danger")), "Cancelled input counted as a release");
    await pointer("touchStart", grip);
    await tick(800);
    await pointer("touchCancel");
    assert(await visible(".pause-actions"));
    await act("settings");
    await click("[data-do=view][data-value=third]");
    await act("back");
    await act("resume");
    await tick(600);
    await stage("shake");
    assert(await visible("#task"), "Reacquisition must wait for fresh input");
    await pointer("touchStart", grip);
    await tick(11100);
    await pointer("touchEnd");
    await stage("after");
    await click("#btn-signal");
    await tick(100);
    await done();
    console.log("Touch ·", initial, "· earthquake, cancelled grip, settings, camera and recovery");
    await click("[data-value=pain]");
    await start();
    await click("#btn-signal");
    await tick(150);
    await move(630);
    const reassure = await centre("#btn-use", 3);
    await pointer("touchStart", reassure);
    await tick(850);
    await pointer("touchEnd");
    await tick(8700);
    await stage("handover");
    await done();
    console.log("Touch ·", initial, "· chest pressure and simulated call");
    await click("[data-value=arrest]");
    await start();
    await tick(1820);
    await stage("down");
    // Start the breathing check with the walking thumb still on the stick.
    const stick = await centre("#stick", 1);
    const forward = { ...stick, y: stick.y - 60 };
    await pointer("touchStart", stick);
    await pointer("touchMove", forward);
    await tick(632);
    const check = await centre("#btn-use", 2);
    await pointer("touchStart", forward, check);
    await tick(110);
    await tick(2050);
    await stage("place");
    const target = await centre("#marker", 3);
    assert(Math.abs(target.y - 195) < 8, "Walking moved the chest target");
    await pointer("touchEnd");
    await click("#btn-signal");
    await tick(60);
    await p.touchscreen.tap(422, 195);
    await tick(350);
    await stage("press");
    const compress = async () => {
      await click("#btn-press");
      await tick(545);
    };
    for (let k = 0; k < 28 && (await visible("#btn-press")); k++) await compress();
    await stage("clear");
    await click("#btn-use");
    await tick(95);
    await stage("analyse");
    await tick(650);
    await p.touchscreen.tap(486, 195);
    await tick(125);
    await stage("clear");
    await click("#btn-use");
    await tick(95);
    await stage("analyse");
    await tick(3180);
    if (!noShock) {
      await stage("shock");
      await click("#shock");
      await tick(90);
    }
    await stage("resume");
    for (let k = 0; k < 16 && (await visible("#btn-press")); k++) await compress();
    await stage("handover");
    await done();
    console.log("Touch ·", last, "· placement, rhythm, AED and handover");
  } else {
    await act("settings");
    await click("[data-do=view][data-value=third]");
    await act("back");
    await start();
    await key("v");
    for (let k = 0; k < 23; k++) {
      await p.evaluate(() => window.dispatchEvent(new Event("resize")));
      await tick(155);
    }
    await stage("shake");
    await key("c");
    await hold("w", 2210);
    assert(await visible("#btn-use"));
    await hold("e", 11700);
    await stage("after");
    await key("g");
    await done();
    console.log("Desktop ·", initial, "· earthquake, camera switch and team check");
    await click("[data-value=pain]");
    await start();
    await key("f");
    await hold("w", 645);
    await hold("e", 820);
    await key("g");
    await tick(8780);
    await stage("handover");
    await done();
    console.log("Desktop ·", initial, "· chest pain and handover");
    await p.selectOption("select[data-change=language]", last);
    await click("[data-value=simulation]");
    await click("[data-value=arrest]");
    await start();
    await tick(1760);
    await hold("w", 636);
    await key("e");
    await key("g");
    await tick(2000);
    await stage("place");
    await p.mouse.click(153, 452);
    await tick(100);
    await stage("place");
    await p.mouse.click(540, 330);
    await tick(330);
    await stage("press");
    for (let k = 0; k < 28; k++) {
      if (await visible("#btn-use")) break;
      await key("Space", 545);
    }
    await stage("clear");
    await key("e");
    await stage("analyse");
    await tick(3120);
    if (!noShock) {
      await stage("shock");
      await click("#shock");
      await tick(80);
    }
    await stage("resume");
    for (let k = 0; k < 16 && (await visible("#btn-press")); k++) await key("Space", 545);
    await stage("handover");
    await done();
    console.log("Desktop ·", last, "· failed aim, CPR, AED, restart and handover");
  }
  console.log(noShock ? "No shock advised" : "Shock delivered");
  assert(await p.evaluate(() => window.decoded > 0), "No bundled speech played");
  assert.deepEqual(failures, []);
  console.log(offline ? "Standalone, no network" : "Static build, all requests local");
} finally {
  await browser.close();
}
